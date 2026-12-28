import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, 'dist');
const PORT = Number.parseInt(process.env.PORT ?? '8080', 10) || 8080;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE_EXTS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.json',
  '.webmanifest',
  '.svg',
  '.txt',
]);

function cacheControlFor(urlPath) {
  if (urlPath.startsWith('/assets/')) {
    return 'public, max-age=31536000, immutable';
  }
  if (urlPath === '/index.html' || urlPath === '/manifest.webmanifest' || urlPath === '/') {
    return 'no-cache';
  }
  return 'public, max-age=3600';
}

function sendFile(req, res, filePath, urlPath, statusCode = 200) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
  const acceptEncoding = String(req.headers['accept-encoding'] ?? '');
  const canGzip = COMPRESSIBLE_EXTS.has(ext) && acceptEncoding.includes('gzip');

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    const headers = {
      'Content-Type': contentType,
      'Cache-Control': cacheControlFor(urlPath),
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    };

    if (canGzip && data.length >= 256) {
      zlib.gzip(data, { level: 5 }, (gzErr, gzData) => {
        if (gzErr) {
          res.writeHead(statusCode, { ...headers, 'Content-Length': data.length });
          res.end(req.method === 'HEAD' ? undefined : data);
          return;
        }
        res.writeHead(statusCode, {
          ...headers,
          'Content-Encoding': 'gzip',
          Vary: 'Accept-Encoding',
          'Content-Length': gzData.length,
        });
        res.end(req.method === 'HEAD' ? undefined : gzData);
      });
      return;
    }

    res.writeHead(statusCode, { ...headers, 'Content-Length': data.length });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const server = http.createServer((req, res) => {
  const method = req.method ?? 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method not allowed');
    return;
  }

  let pathname = '/';
  try {
    const parsed = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    pathname = decodeURIComponent(parsed.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad request');
    return;
  }

  if (pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(method === 'HEAD' ? undefined : 'ok\n');
    return;
  }

  const normalized = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  const relative = normalized === '/' ? 'index.html' : normalized.replace(/^[/\\]+/, '');
  const candidate = path.resolve(DIST_DIR, relative);

  if (!candidate.startsWith(DIST_DIR + path.sep) && candidate !== DIST_DIR) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(candidate, (err, stat) => {
    if (!err && stat.isFile()) {
      sendFile(req, res, candidate, pathname, 200);
      return;
    }
    const indexPath = path.join(DIST_DIR, 'index.html');
    sendFile(req, res, indexPath, '/index.html', 200);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`monopoly-mega-3d serving dist/ on http://0.0.0.0:${PORT}`);
});
