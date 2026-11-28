// Comunicación centralizada con el intermediario /api/backend (Netlify Functions / servidor local)
// Nunca llama directamente a Google Apps Script ni maneja API_KEY en el navegador.

import type {
  ApplySuccessData,
  BackendError,
  BackendErrorCode,
  BackendResponse,
  HealthResponse,
  OperationPayload,
  SnapshotData,
} from '../types/domain';
import { normalizeSnapshotData } from '../utils/format';

const PRIMARY_BACKEND_ENDPOINT = '/api/backend';
const NETLIFY_FALLBACK_ENDPOINT = '/.netlify/functions/backend';
const HEALTH_TIMEOUT_MS = 20000;
const DEFAULT_TIMEOUT_MS = 30000;

let activeBackendEndpoint: string = PRIMARY_BACKEND_ENDPOINT;

const KNOWN_ERROR_CODES = new Set<BackendErrorCode>([
  'UNAUTHORIZED',
  'VALIDATION',
  'SERVER',
  'CONFLICT',
  'REUSE',
  'DUPLICATE',
  'LINKS',
  'NETWORK',
]);

function normalizeErrorCode(code: unknown): BackendErrorCode {
  if (typeof code === 'string' && KNOWN_ERROR_CODES.has(code as BackendErrorCode)) {
    return code as BackendErrorCode;
  }
  return 'SERVER';
}

function makeError(
  code: BackendErrorCode,
  message: string,
  details: unknown = null
): BackendError {
  return { code, message, details };
}

interface RawFetchResult {
  httpOk: boolean;
  status: number;
  body: Record<string, unknown> | null;
  rawError?: string;
  isHtmlOrNotFound?: boolean;
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<RawFetchResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const mergedHeaders = new Headers(init.headers);
    mergedHeaders.set('Cache-Control', 'no-cache');
    mergedHeaders.set('Pragma', 'no-cache');

    const response = await fetch(url, {
      ...init,
      headers: mergedHeaders,
      cache: 'no-store',
      credentials: 'same-origin',
      signal: controller.signal,
    });

    const text = await response.text();
    const trimmed = text.trim();

    if (!trimmed) {
      return {
        httpOk: response.ok,
        status: response.status,
        body: null,
        rawError: `Respuesta vacía del servidor (HTTP ${response.status}).`,
        isHtmlOrNotFound: response.status === 404,
      };
    }

    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      if (typeof parsed !== 'object' || parsed === null) {
        return {
          httpOk: response.ok,
          status: response.status,
          body: null,
          rawError: 'Respuesta JSON inválida del servidor.',
        };
      }
      return { httpOk: response.ok, status: response.status, body: parsed };
    } catch {
      const isHtml =
        trimmed.startsWith('<!') || trimmed.toLowerCase().startsWith('<html');
      return {
        httpOk: response.ok,
        status: response.status,
        body: null,
        isHtmlOrNotFound: response.status === 404 || isHtml,
        rawError:
          response.status === 404
            ? 'Intermediario /api/backend no disponible en este entorno.'
            : isHtml
              ? `El intermediario devolvió HTML en lugar de JSON (HTTP ${response.status}).`
              : `Respuesta inesperada del servidor (HTTP ${response.status}).`,
      };
    }
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      httpOk: false,
      status: 0,
      body: null,
      rawError: isAbort
        ? 'Tiempo de espera agotado al contactar el servidor.'
        : 'Sin conexión con el servidor.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

// Intenta primero /api/backend y, si recibe 404 o HTML (p. ej. SPA fallback o caché de redirect en Netlify),
// reintenta directamente contra /.netlify/functions/backend.
async function fetchBackendWithFallback(
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<RawFetchResult> {
  const firstUrl = activeBackendEndpoint;
  const firstRes = await fetchJsonWithTimeout(firstUrl, init, timeoutMs);

  if (firstRes.body !== null) {
    return firstRes;
  }

  if (firstRes.isHtmlOrNotFound) {
    const alternateUrl =
      firstUrl === PRIMARY_BACKEND_ENDPOINT
        ? NETLIFY_FALLBACK_ENDPOINT
        : PRIMARY_BACKEND_ENDPOINT;
    const secondRes = await fetchJsonWithTimeout(alternateUrl, init, timeoutMs);
    if (secondRes.body !== null) {
      activeBackendEndpoint = alternateUrl;
      return secondRes;
    }
  }

  return firstRes;
}

function extractBackendError(
  body: Record<string, unknown> | null,
  fallbackMessage: string,
  isNetwork = false
): BackendError {
  if (body && typeof body.error === 'object' && body.error !== null) {
    const errObj = body.error as Record<string, unknown>;
    return makeError(
      normalizeErrorCode(errObj.code),
      typeof errObj.message === 'string' && errObj.message.trim()
        ? errObj.message.trim()
        : fallbackMessage,
      errObj.details ?? null
    );
  }
  return makeError(isNetwork ? 'NETWORK' : 'SERVER', fallbackMessage, null);
}

export async function checkHealth(options?: {
  bypassNavigatorOffline?: boolean;
}): Promise<HealthResponse> {
  if (
    !options?.bypassNavigatorOffline &&
    typeof navigator !== 'undefined' &&
    !navigator.onLine
  ) {
    return {
      ok: false,
      error: makeError('NETWORK', 'Dispositivo sin conexión a Internet.'),
    };
  }

  const res = await fetchBackendWithFallback(
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
    },
    HEALTH_TIMEOUT_MS
  );

  if (!res.body) {
    return {
      ok: false,
      error: makeError(
        res.status === 0 ? 'NETWORK' : 'SERVER',
        res.rawError || 'No se pudo comprobar disponibilidad del backend.'
      ),
    };
  }

  if (res.body.ok === true) {
    return {
      ok: true,
      service: typeof res.body.service === 'string' ? res.body.service : 'Ganaderia',
    };
  }

  return {
    ok: false,
    error: extractBackendError(
      res.body,
      'El servicio de backend no respondió favorablemente.',
      res.status === 0
    ),
  };
}

export async function fetchSnapshot(options?: {
  bypassNavigatorOffline?: boolean;
}): Promise<BackendResponse<SnapshotData>> {
  if (
    !options?.bypassNavigatorOffline &&
    typeof navigator !== 'undefined' &&
    !navigator.onLine
  ) {
    return {
      ok: false,
      error: makeError('NETWORK', 'Sin conexión a Internet.'),
    };
  }

  const res = await fetchBackendWithFallback(
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ action: 'snapshot' }),
    },
    DEFAULT_TIMEOUT_MS
  );

  if (!res.body) {
    return {
      ok: false,
      error: makeError(
        res.status === 0 ? 'NETWORK' : 'SERVER',
        res.rawError || 'No se pudo descargar la copia desde Google Sheets.'
      ),
    };
  }

  // Nunca considerar exitosa una operación solo por HTTP 200; verificar siempre ok === true
  if (res.body.ok === true && res.body.data && typeof res.body.data === 'object') {
    const normalized = normalizeSnapshotData(res.body.data as Record<string, unknown>);
    return { ok: true, data: normalized };
  }

  return {
    ok: false,
    error: extractBackendError(
      res.body,
      'El backend rechazó la consulta de datos.',
      res.status === 0
    ),
  };
}

export async function applyOperation(
  operation: OperationPayload,
  options?: { bypassNavigatorOffline?: boolean }
): Promise<BackendResponse<ApplySuccessData>> {
  if (
    !options?.bypassNavigatorOffline &&
    typeof navigator !== 'undefined' &&
    !navigator.onLine
  ) {
    return {
      ok: false,
      error: makeError('NETWORK', 'Sin conexión a Internet.'),
    };
  }

  const res = await fetchBackendWithFallback(
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        action: 'apply',
        operation,
      }),
    },
    DEFAULT_TIMEOUT_MS
  );

  if (!res.body) {
    return {
      ok: false,
      error: makeError(
        res.status === 0 ? 'NETWORK' : 'SERVER',
        res.rawError || 'No se pudo completar la operación en el backend.'
      ),
    };
  }

  if (res.body.ok === true && res.body.data && typeof res.body.data === 'object') {
    const dataObj = res.body.data as Record<string, unknown>;
    const changes = Array.isArray(dataObj.changes) ? dataObj.changes : [];
    return {
      ok: true,
      data: {
        record: (dataObj.record as Record<string, unknown>) || {},
        changes: changes as ApplySuccessData['changes'],
      },
    };
  }

  return {
    ok: false,
    error: extractBackendError(
      res.body,
      'El backend devolvió un error al aplicar la operación.',
      res.status === 0
    ),
  };
}
