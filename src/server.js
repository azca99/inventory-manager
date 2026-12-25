import { openDatabase } from './db/database.js';
import { createApp } from './app.js';

const ALLOWED_LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 3000;

function resolveLocalHost(rawHost) {
  const host = (rawHost || DEFAULT_HOST).trim();
  if (!ALLOWED_LOCAL_HOSTS.has(host)) {
    throw new Error(
      `Acceso restringido a localhost: el host '${host}' no está permitido. Usa 127.0.0.1, localhost o ::1.`
    );
  }
  return host;
}

function resolvePort(rawPort) {
  if (rawPort === undefined || rawPort === '') {
    return DEFAULT_PORT;
  }
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Puerto inválido: '${rawPort}'.`);
  }
  return port;
}

const host = resolveLocalHost(process.env.HOST);
const port = resolvePort(process.env.PORT);
const db = openDatabase();
const app = createApp(db);

const server = app.listen(port, host, () => {
  const address = server.address();
  const listeningPort = typeof address === 'object' && address ? address.port : port;
  console.log(`Inventory Manager escuchando en http://${host}:${listeningPort}`);
});

function shutdown(signal) {
  console.log(`\nSeñal ${signal} recibida. Cerrando servidor...`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
