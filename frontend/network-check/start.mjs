import { spawn } from 'node:child_process';
import { createProbeServer } from './server.mjs';

const server = createProbeServer();
let nginx;
let stopping = false;

function shutdown(code) {
  if (stopping) return;
  stopping = true;
  server.close();
  server.closeAllConnections();
  if (nginx && nginx.exitCode === null) nginx.kill('SIGTERM');
  const deadline = setTimeout(() => {
    if (nginx && nginx.exitCode === null) nginx.kill('SIGKILL');
    process.exit(code);
  }, 4000);
  if (!nginx || nginx.exitCode !== null) {
    clearTimeout(deadline);
    process.exit(code);
  } else {
    nginx.once('exit', () => {
      clearTimeout(deadline);
      process.exit(code);
    });
  }
}

process.on('SIGTERM', () => shutdown(0));
process.on('SIGINT', () => shutdown(0));
server.on('error', (error) => {
  console.error('Pemeriksa network tidak dapat dimulai:', error.message);
  shutdown(1);
});

// The checker is only reachable through Nginx in this same container.
server.listen(9080, '127.0.0.1', () => {
  nginx = spawn('nginx', ['-g', 'daemon off;'], { stdio: 'inherit' });
  nginx.on('error', (error) => {
    console.error('Nginx tidak dapat dimulai:', error.message);
    shutdown(1);
  });
  nginx.on('exit', (code) => {
    if (!stopping) shutdown(code ?? 1);
  });
  console.log('Pemeriksa network frontend siap pada port lokal 9080.');
});
