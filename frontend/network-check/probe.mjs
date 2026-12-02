import { createConnection } from 'node:net';
import { hostname } from 'node:os';

export const targets = Object.freeze({
  db: Object.freeze({ host: 'db', port: 1433, protocol: 'tcp' }),
  smtp: Object.freeze({ host: 'smtp', port: 1025, protocol: 'smtp' }),
});

export function probeConnection({ host, port, protocol = 'tcp', timeoutMs = 3000 }) {
  return new Promise((resolve) => {
    const started = Date.now();
    let connected = false;
    let settled = false;
    let banner = '';
    const socket = createConnection({ host, port });
    const deadline = setTimeout(() => finish({
      reachable: false,
      stage: connected ? 'smtp' : 'connect',
      code: 'TIMEOUT',
      message: connected
        ? 'TCP tersambung, tetapi SMTP belum memberi respons awal.'
        : 'Koneksi melewati batas waktu. Periksa network dan kesiapan service.',
    }), timeoutMs);

    function finish(result) {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      socket.destroy();
      resolve({
        host,
        port,
        source: 'frontend-container',
        sourceHostname: hostname(),
        tcpConnected: connected,
        elapsedMs: Date.now() - started,
        checkedAt: new Date().toISOString(),
        ...result,
      });
    }

    socket.on('connect', () => {
      connected = true;
      if (protocol === 'tcp') {
        finish({
          reachable: true,
          stage: 'tcp',
          code: 'CONNECTED',
          message: 'Port database dapat dihubungi langsung dari container frontend. Tes ini tidak melakukan login atau query SQL.',
        });
      }
    });

    socket.on('data', (chunk) => {
      if (protocol !== 'smtp') return;
      banner += chunk.toString('utf8');
      if (banner.length > 8192) {
        finish({ reachable: false, stage: 'smtp', code: 'INVALID_BANNER', message: 'TCP tersambung, tetapi respons SMTP tidak dikenali.' });
        return;
      }
      // Wait for the final line of a possibly multiline SMTP greeting.
      const line = banner.split('\r\n').slice(0, -1).find((item) => /^\d{3} /.test(item));
      if (!line) return;
      const ready = line.startsWith('220 ');
      finish({
        reachable: ready,
        stage: 'smtp',
        code: ready ? 'SMTP_READY' : 'SMTP_NOT_READY',
        message: ready
          ? 'SMTP dapat dihubungi langsung dari container frontend dan memberi respons 220. Tes ini tidak mengirim email.'
          : 'TCP tersambung, tetapi SMTP belum memberi respons siap 220.',
      });
    });

    socket.on('error', (error) => {
      const dnsError = error.code === 'ENOTFOUND' || error.code === 'EAI_AGAIN';
      finish({
        reachable: false,
        stage: dnsError ? 'dns' : (connected ? 'smtp' : 'connect'),
        code: error.code || 'CONNECTION_ERROR',
        message: dnsError
          ? 'Nama service tidak ditemukan dari frontend. Service mungkin belum berjalan atau tidak berbagi network.'
          : error.code === 'ECONNREFUSED'
            ? 'Alamat ditemukan, tetapi koneksi ditolak. Service mungkin belum siap atau port tidak dilayani.'
            : 'Koneksi langsung gagal. Periksa network, port, dan kesiapan service.',
      });
    });

    socket.on('close', () => finish({
      reachable: false,
      stage: connected ? 'smtp' : 'connect',
      code: 'CONNECTION_CLOSED',
      message: 'Koneksi ditutup sebelum pemeriksaan selesai.',
    }));
  });
}
