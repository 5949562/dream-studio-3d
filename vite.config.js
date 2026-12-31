import { defineConfig, loadEnv } from 'vite';
import { GoogleGenAI } from '@google/genai';

const MAX_BODY_BYTES = 15 * 1024 * 1024; // 15 MB

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;
    req.on('data', chunk => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        const err = new Error('Request payload exceeds 15 MB limit.');
        err.status = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', err => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function geminiDevProxyPlugin(apiKey) {
  let cachedClient = null;
  const getClient = () => {
    if (!cachedClient) {
      cachedClient = new GoogleGenAI({ apiKey });
    }
    return cachedClient;
  };

  return {
    name: 'gemini-dev-proxy',
    configureServer(server) {
      server.middlewares.use('/api/gemini/status', (req, res, next) => {
        if (req.method !== 'GET') return next();
        sendJson(res, 200, {
          serverKeyConfigured: Boolean(apiKey),
          model: 'gemini-helium',
        });
      });

      server.middlewares.use('/api/gemini/interact', async (req, res, next) => {
        if (req.method !== 'POST') return next();
        if (!apiKey) {
          sendJson(res, 503, {
            error: 'Server GEMINI_API_KEY is not configured. Add it to .env.local or enter a key in the AI tab.',
          });
          return;
        }
        try {
          const rawBody = await readRequestBody(req);
          let body;
          try {
            body = rawBody ? JSON.parse(rawBody) : null;
          } catch {
            sendJson(res, 400, { error: 'Invalid JSON request body.' });
            return;
          }
          if (!body || body.input === undefined) {
            sendJson(res, 400, { error: 'Missing required field: input.' });
            return;
          }

          const reqParams = {
            model: typeof body.model === 'string' && body.model.trim() ? body.model.trim() : 'gemini-helium',
            input: body.input,
          };
          if (body.system_instruction !== undefined) reqParams.system_instruction = body.system_instruction;
          if (body.tools !== undefined) reqParams.tools = body.tools;
          if (body.previous_interaction_id !== undefined) reqParams.previous_interaction_id = body.previous_interaction_id;
          if (body.generation_config !== undefined) reqParams.generation_config = body.generation_config;

          const ai = getClient();
          const interaction = await ai.interactions.create(reqParams);
          sendJson(res, 200, interaction);
        } catch (err) {
          const status = Number(err?.status) || 500;
          sendJson(res, status >= 400 && status < 600 ? status : 500, {
            error: err?.message || String(err),
          });
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const geminiApiKey = env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '';

  return {
    base: './',
    plugins: [geminiDevProxyPlugin(geminiApiKey)],
    server: {
      host: true,
      port: 5173,
    },
    build: {
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks: {
            three: ['three'],
          },
        },
      },
    },
  };
});
