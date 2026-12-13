import http from 'node:http';

const SLOW_RESPONSE_DELAY_MS = 120;
const JSON_HEADERS = { 'Content-Type': 'application/json' };

/**
 * Starts a loopback HTTP server used by probe lifecycle tests. Every request
 * destroys its socket on server shutdown so aborted/timeout probes cannot hang
 * the test teardown.
 */
export async function startProbeTargetServer() {
  const sockets = new Set();

  const server = http.createServer((request, response) => {
    if (request.url === '/down') {
      response.writeHead(503, JSON_HEADERS);
      response.end(JSON.stringify({ state: 'down' }));
      return;
    }

    if (request.url === '/timeout') {
      // Intentionally never respond so the probe deadline has to fire.
      return;
    }

    const delay = request.url === '/slow' ? SLOW_RESPONSE_DELAY_MS : 0;

    setTimeout(() => {
      if (response.destroyed) {
        return;
      }

      response.writeHead(200, JSON_HEADERS);
      response.end(JSON.stringify({ state: 'up' }));
    }, delay).unref();
  });

  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const { port } = server.address();

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close() {
      return new Promise((resolve) => {
        for (const socket of sockets) {
          socket.destroy();
        }

        server.close(() => resolve());
      });
    },
  };
}
