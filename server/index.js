import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleMeetingsApi } from './api.js';
import { handleInventoryApi } from './inventory-api.js';
import { handleActivitiesApi } from './activities-api.js';
import { handleTodosApi } from './todos-api.js';
import { handleDogsApi } from './dogs-api.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(rootDir, 'public');
const port = Number(process.env.PORT) || 3000;

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendText(res, status, message) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(message);
}

async function serveStatic(pathname, res) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return sendText(res, 400, 'Path tidak valid');
  }

  const requestPath = decoded === '/' || decoded === '' ? '/index.html' : decoded;
  const filePath = path.resolve(publicDir, `.${requestPath}`);
  if (filePath !== publicDir && !filePath.startsWith(publicDir + path.sep)) {
    return sendText(res, 403, 'Akses ditolak');
  }

  try {
    const content = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': mimeTypes[path.extname(filePath)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(content);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') {
      return sendText(res, 404, 'Halaman tidak ditemukan');
    }
    throw error;
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    if (url.pathname.startsWith('/api/meetings')) {
      await handleMeetingsApi(req, res, url);
      return;
    }
    if (url.pathname.startsWith('/api/inventory')) {
      await handleInventoryApi(req, res, url);
      return;
    }
    if (url.pathname.startsWith('/api/activities')) {
      await handleActivitiesApi(req, res, url);
      return;
    }
    if (url.pathname.startsWith('/api/todos')) {
      await handleTodosApi(req, res, url);
      return;
    }
    if (url.pathname.startsWith('/api/dogs')) {
      await handleDogsApi(req, res, url);
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Endpoint tidak ditemukan' }));
      return;
    }
    await serveStatic(url.pathname, res);
  } catch (error) {
    console.error('Server error:', error);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Terjadi kesalahan pada server' }));
    } else {
      res.end();
    }
  }
});

server.listen(port, () => {
  console.log(`My Workspace berjalan di http://localhost:${port}`);
});
