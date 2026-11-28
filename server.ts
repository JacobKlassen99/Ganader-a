import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const ALLOWED_GAS_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);
const REQUEST_TIMEOUT_MS = 25000;

function readEnvVar(name: string): string {
  const raw = process.env[name];
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^(['"])([\s\S]*)\1$/, '$2').trim();
}

function validateGasUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_GAS_HOSTS.has(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url: string, options: RequestInit): Promise<Response> {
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

function parseGasJson(text: string, httpStatus: number): Record<string, unknown> {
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
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.all('/api/backend', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    const method = req.method.toUpperCase();

    const rawGasUrl = readEnvVar('GAS_URL');
    const gasUrl = validateGasUrl(rawGasUrl);
    const apiKey = readEnvVar('API_KEY');

    if (!gasUrl || !apiKey) {
      return res.status(503).json({
        ok: false,
        error: {
          code: 'SERVER',
          message:
            'Intermediario no configurado en este entorno (configure GAS_URL y API_KEY en Netlify o variables de entorno del servidor).',
          details: null,
        },
      });
    }

    try {
      if (method === 'GET') {
        const upstream = await fetchWithTimeout(gasUrl, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        const text = await upstream.text();
        const parsed = parseGasJson(text, upstream.status);
        return res.status(upstream.ok ? 200 : 502).json(parsed);
      }

      if (method === 'POST') {
        const clientBody = req.body as Record<string, unknown> | undefined;
        if (!clientBody || typeof clientBody !== 'object') {
          return res.status(400).json({
            ok: false,
            error: {
              code: 'VALIDATION',
              message: 'Cuerpo JSON inválido en la solicitud.',
              details: null,
            },
          });
        }

        const action = clientBody.action;
        if (action !== 'snapshot' && action !== 'apply') {
          return res.status(400).json({
            ok: false,
            error: {
              code: 'VALIDATION',
              message: 'Acción no permitida.',
              details: null,
            },
          });
        }

        const outgoingPayload =
          action === 'snapshot'
            ? { action: 'snapshot', apiKey }
            : { action: 'apply', apiKey, operation: clientBody.operation };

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
        return res.status(200).json(parsed);
      }

      return res.status(405).json({
        ok: false,
        error: {
          code: 'VALIDATION',
          message: 'Método HTTP no permitido.',
          details: null,
        },
      });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return res.status(502).json({
        ok: false,
        error: {
          code: 'SERVER',
          message: isAbort
            ? 'Tiempo de espera agotado al conectar con Google Apps Script.'
            : 'Error de conexión con el backend de Google Apps Script.',
          details: null,
        },
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ganadería server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
