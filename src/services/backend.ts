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

const BACKEND_ENDPOINT = '/api/backend';
const DEFAULT_TIMEOUT_MS = 25000;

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

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<{ httpOk: boolean; status: number; body: Record<string, unknown> | null; rawError?: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...init,
      cache: 'no-store',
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
      return {
        httpOk: response.ok,
        status: response.status,
        body: null,
        rawError:
          response.status === 404
            ? 'Intermediario /api/backend no disponible en este entorno.'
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

export async function checkHealth(): Promise<HealthResponse> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      error: makeError('NETWORK', 'Dispositivo sin conexión a Internet.'),
    };
  }

  const res = await fetchJsonWithTimeout(
    BACKEND_ENDPOINT,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
    },
    10000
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

export async function fetchSnapshot(): Promise<BackendResponse<SnapshotData>> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      error: makeError('NETWORK', 'Sin conexión a Internet.'),
    };
  }

  const res = await fetchJsonWithTimeout(BACKEND_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ action: 'snapshot' }),
  });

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
  operation: OperationPayload
): Promise<BackendResponse<ApplySuccessData>> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      error: makeError('NETWORK', 'Sin conexión a Internet.'),
    };
  }

  const res = await fetchJsonWithTimeout(BACKEND_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      action: 'apply',
      operation,
    }),
  });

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
