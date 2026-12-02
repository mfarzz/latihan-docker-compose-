import { createServer } from 'node:http';
import { probeConnection, targets } from './probe.mjs';

// Only these two local exercise services can be tested. The browser cannot
// supply an arbitrary destination, port, or database credentials.
export function createProbeServer({ probe = probeConnection } = {}) {
  return createServer(async (request, response) => {
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('Cache-Control', 'no-store');
    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET' });
      response.end(JSON.stringify({ message: 'Gunakan GET untuk pemeriksaan koneksi.' }));
      return;
    }

    const target = request.url === '/db' ? targets.db
      : request.url === '/smtp' ? targets.smtp : null;
    if (!target) {
      response.writeHead(404);
      response.end(JSON.stringify({ message: 'Pilih tes db atau smtp.' }));
      return;
    }

    try {
      const result = await probe(target);
      // A completed check can report an unreachable target; this is an
      // expected experiment result rather than a failure of the checker.
      response.end(JSON.stringify(result));
    } catch {
      response.writeHead(500);
      response.end(JSON.stringify({ message: 'Pemeriksa koneksi frontend mengalami masalah.' }));
    }
  });
}
