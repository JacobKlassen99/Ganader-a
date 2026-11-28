// Netlify Function intermediaria entre el frontend y Google Apps Script.
// Ruta pública configurada en netlify.toml: /api/backend -> /.netlify/functions/backend
// Las variables GAS_URL y API_KEY viven exclusivamente en el entorno de Netlify.

const ALLOWED_GAS_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);
const GET_TIMEOUT_MS = 18000;
const POST_TIMEOUT_MS = 24000;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      Pragma: 'no-cache',
    },
  });
}

function readEnvVar(name) {
  let raw;
  try {
    if (
      typeof globalThis !== 'undefined' &&
      globalThis.Netlify &&
      globalThis.Netlify.env &&
      typeof globalThis.Netlify.env.get === 'function'
    ) {
      raw = globalThis.Netlify.env.get(name);
    }
  } catch {
    // Continuar con process.env
  }

  if (raw === undefined || raw === null || raw === '') {
    raw = typeof process !== 'undefined' && process.env ? process.env[name] : undefined;
  }

  if (typeof raw !== 'string') return '';
  // Limpiar espacios accidentales o comillas envolventes pegadas al configurar variables
  return raw.trim().replace(/^(['"])([\s\S]*)\1$/, '$2').trim();
}

function validateGasUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_GAS_HOSTS.has(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      redirect: 'follow',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function parseGasJson(text, httpStatus) {
  const trimmed = (text || '').trim();
  if (!trimmed) {
    return {
      ok: false,
      error: {
        code: 'SERVER',
        message: `Respuesta vacía del servidor (HTTP ${httpStatus}).`,
        details: null,
      },
    };
  }
  try {
    const parsed = JSON.parse(trimmed);
    if (typeof parsed !== 'object' || parsed === null || typeof parsed.ok !== 'boolean') {
      return {
        ok: false,
        error: {
          code: 'SERVER',
          message: 'Formato de respuesta inesperado desde Google Apps Script.',
          details: null,
        },
      };
    }
    return parsed;
  } catch {
    const looksLikeHtml =
      trimmed.startsWith('<!') ||
      trimmed.toLowerCase().startsWith('<html') ||
      trimmed.includes('accounts.google.com');
    return {
      ok: false,
      error: {
        code: 'SERVER',
        message: looksLikeHtml
          ? `Google Apps Script devolvió HTML en lugar de JSON (HTTP ${httpStatus}). Verifique la URL /exec y el acceso público de la implementación.`
          : `Google Apps Script devolvió contenido no JSON (HTTP ${httpStatus}).`,
        details: null,
      },
    };
  }
}

export default async function handler(request) {
  const method = (request.method || 'GET').toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }

  const rawGasUrl = readEnvVar('GAS_URL');
  const gasUrl = validateGasUrl(rawGasUrl);
  const apiKey = readEnvVar('API_KEY');

  if (!rawGasUrl) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: 'SERVER',
          message: 'Variable de entorno GAS_URL no configurada en Netlify.',
          details: null,
        },
      },
      503
    );
  }

  if (!gasUrl) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: 'SERVER',
          message:
            'Variable GAS_URL inválida en Netlify (debe ser una URL https:// de script.google.com).',
          details: null,
        },
      },
      503
    );
  }

  if (!apiKey) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: 'SERVER',
          message: 'Variable de entorno API_KEY no configurada en Netlify.',
          details: null,
        },
      },
      503
    );
  }

  try {
    if (method === 'GET') {
      const upstream = await fetchWithTimeout(
        gasUrl,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
          },
        },
        GET_TIMEOUT_MS
      );
      const text = await upstream.text();
      const parsed = parseGasJson(text, upstream.status);
      return jsonResponse(parsed, upstream.ok && parsed.ok === true ? 200 : 502);
    }

    if (method === 'POST') {
      let clientBody;
      try {
        const rawText = await request.text();
        clientBody = rawText ? JSON.parse(rawText) : null;
      } catch {
        return jsonResponse(
          {
            ok: false,
            error: {
              code: 'VALIDATION',
              message: 'Cuerpo JSON inválido en la solicitud.',
              details: null,
            },
          },
          400
        );
      }

      if (!clientBody || typeof clientBody !== 'object') {
        return jsonResponse(
          {
            ok: false,
            error: {
              code: 'VALIDATION',
              message: 'Solicitud vacía o inválida.',
              details: null,
            },
          },
          400
        );
      }

      const action = clientBody.action;
      if (action !== 'snapshot' && action !== 'apply') {
        return jsonResponse(
          {
            ok: false,
            error: {
              code: 'VALIDATION',
              message: 'Acción no permitida.',
              details: null,
            },
          },
          400
        );
      }

      // Inyectar apiKey únicamente en servidor, descartando cualquier campo apiKey del cliente
      const outgoingPayload =
        action === 'snapshot'
          ? { action: 'snapshot', apiKey }
          : {
              action: 'apply',
              apiKey,
              operation: clientBody.operation,
            };

      const upstream = await fetchWithTimeout(
        gasUrl,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8',
            Accept: 'application/json',
          },
          body: JSON.stringify(outgoingPayload),
        },
        POST_TIMEOUT_MS
      );

      const text = await upstream.text();
      const parsed = parseGasJson(text, upstream.status);
      return jsonResponse(parsed, 200);
    }

    return jsonResponse(
      {
        ok: false,
        error: {
          code: 'VALIDATION',
          message: 'Método HTTP no permitido.',
          details: null,
        },
      },
      405
    );
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return jsonResponse(
      {
        ok: false,
        error: {
          code: 'SERVER',
          message: isAbort
            ? 'Tiempo de espera agotado al conectar con Google Apps Script.'
            : 'Error de conexión con el backend de Google Apps Script.',
          details: null,
        },
      },
      502
    );
  }
}
