import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { probeConnection } from './network-check/probe.mjs';
import { createProbeServer } from './network-check/server.mjs';

async function tcpFixture(onConnection = () => {}) {
  const sockets = new Set();
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on('error', () => {});
    socket.on('close', () => sockets.delete(socket));
    onConnection(socket);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    port: server.address().port,
    close: () => new Promise((resolve) => {
      for (const socket of sockets) socket.destroy();
      server.close(resolve);
    }),
  };
}

test('database probe opens TCP without sending credentials or SQL', async (t) => {
  let received = '';
  const target = await tcpFixture((socket) => socket.on('data', (data) => { received += data; }));
  t.after(target.close);
  const result = await probeConnection({ host: '127.0.0.1', port: target.port });
  assert.equal(result.reachable, true);
  assert.equal(result.tcpConnected, true);
  assert.equal(result.source, 'frontend-container');
  assert.equal(received, '');
});

test('SMTP probe accepts a complete 220 greeting', async (t) => {
  const target = await tcpFixture((socket) => socket.write('220-test mail server\r\n220 ready\r\n'));
  t.after(target.close);
  const result = await probeConnection({ host: '127.0.0.1', port: target.port, protocol: 'smtp' });
  assert.equal(result.reachable, true);
  assert.equal(result.code, 'SMTP_READY');
});

test('SMTP reports TCP connectivity separately from readiness', async (t) => {
  const target = await tcpFixture((socket) => socket.write('421 not ready\r\n'));
  t.after(target.close);
  const result = await probeConnection({ host: '127.0.0.1', port: target.port, protocol: 'smtp' });
  assert.equal(result.tcpConnected, true);
  assert.equal(result.reachable, false);
  assert.equal(result.code, 'SMTP_NOT_READY');
});

test('silent SMTP is bounded by a deadline', async (t) => {
  const target = await tcpFixture();
  t.after(target.close);
  const result = await probeConnection({ host: '127.0.0.1', port: target.port, protocol: 'smtp', timeoutMs: 60 });
  assert.equal(result.tcpConnected, true);
  assert.equal(result.reachable, false);
  assert.equal(result.code, 'TIMEOUT');
});

test('a closed port is reported as a connection failure', async () => {
  const target = await tcpFixture();
  await target.close();
  const result = await probeConnection({ host: '127.0.0.1', port: target.port, timeoutMs: 500 });
  assert.equal(result.tcpConnected, false);
  assert.equal(result.reachable, false);
  assert.equal(result.code, 'ECONNREFUSED');
});

test('HTTP checker only accepts fixed local targets and distinguishes a failed check', async (t) => {
  const calls = [];
  const server = createProbeServer({ probe: async (target) => {
    calls.push(target);
    return { reachable: false, tcpConnected: false, code: 'ENOTFOUND' };
  } });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  const base = `http://127.0.0.1:${server.address().port}`;
  const response = await fetch(`${base}/db`);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).code, 'ENOTFOUND');
  assert.equal(calls[0].host, 'db');
  assert.equal(calls[0].port, 1433);
  assert.equal((await fetch(`${base}/smtp`)).status, 200);
  assert.equal(calls[1].host, 'smtp');
  assert.equal((await fetch(`${base}/db?host=example.com`)).status, 404);
  assert.equal((await fetch(`${base}/arbitrary-host`)).status, 404);
  assert.equal((await fetch(`${base}/db`, { method: 'POST' })).status, 405);
  assert.equal(calls.length, 2);
});
