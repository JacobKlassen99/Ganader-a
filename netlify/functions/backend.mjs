// Netlify Function intermediaria entre el frontend y Google Apps Script.
// Ruta pública configurada en netlify.toml: /api/backend -> /.netlify/functions/backend
// Las variables GAS_URL y API_KEY viven exclusivamente en el entorno de Netlify.

const ALLOWED_GAS_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);
const REQUEST_TIMEOUT_MS = 25000;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}

function validateGasUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_GAS_HOSTS.has(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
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
    return {
      ok: false,
      error: {
        code: 'SERVER',
        message: `Google Apps Script devolvió contenido no JSON (HTTP ${httpStatus}).`,
        details: null,
      },
    };
  }
}

export default async function handler(request) {
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  const gasUrl = validateGasUrl(process.env.GAS_URL);
  const apiKey = process.env.API_KEY;

  if (!gasUrl || !apiKey) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: 'SERVER',
          message: 'Variables de entorno GAS_URL y API_KEY no configuradas en Netlify.',
          details: null,
        },
      },
      503
    );
  }

  try {
    if (method === 'GET') {
      const upstream = await fetchWithTimeout(gasUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
      });
      const text = await upstream.text();
      const parsed = parseGasJson(text, upstream.status);
      return jsonResponse(parsed, upstream.ok ? 200 : 502);
    }

    if (method === 'POST') {
      let clientBody;
      try {
        clientBody = await request.json();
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

      const upstream = await fetchWithTimeout(gasUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
          Accept: 'application/json',
        },
        body: JSON.stringify(outgoingPayload),
      });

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
