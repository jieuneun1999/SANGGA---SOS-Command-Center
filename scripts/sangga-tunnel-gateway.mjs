// Public-facing gateway for the SANGGA demo tunnel.
//
// ngrok's free plan gives one domain, so both apps share it and this gateway is the
// only thing ngrok points at. It forwards a fixed set of paths to the local services,
// so the API port, Oracle and n8n are never reachable from the internet directly.
//
//   /                 -> Command Center (4401)
//   /sos              -> SOS app page (4402), with its /_expo and /assets files
//   /api/*            -> API (4400), except /api/integration/* (n8n service calls) and backups
//   /socket.io/*      -> API realtime socket
//   /oracle, *.map    -> refused
//
// Usage: node scripts/sangga-tunnel-gateway.mjs [--listen 4411] [--api 4400] [--dashboard 4401] [--sos 4402]

import http from "node:http";
import net from "node:net";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 2) args.set(process.argv[index], process.argv[index + 1]);
const port = (name, fallback) => Number(args.get(`--${name}`) ?? fallback);

const LOOPBACK = "127.0.0.1";
const API_PORT = port("api", 4400);

const LISTEN_PORT = port("listen", 4411);
const DASHBOARD_PORT = port("dashboard", 4401);
const SOS_PORT = port("sos", 4402);

const apiAllowed = (path) =>
  path.startsWith("/api/") &&
  !path.startsWith("/api/integration/") &&
  !path.startsWith("/api/admin/backup");

const SECURITY_HEADERS = {
  "x-robots-tag": "noindex, nofollow",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
};

// Normalize once and forward the normalized path, so `..`, encoded dots and
// backslashes cannot walk from an allowed prefix into a blocked one.
function parseTarget(rawUrl) {
  if (/%2e|%5c|\\/i.test(rawUrl)) return null;
  try {
    const url = new URL(rawUrl, "http://gateway.local");
    return { path: url.pathname, search: url.search };
  } catch {
    return null;
  }
}

function forwardedHeaders(headers, targetPort) {
  const next = { ...headers, host: `${LOOPBACK}:${targetPort}` };
  // The local API trusts only local origins; same-origin traffic arrives here with
  // the tunnel's origin, so present it as the local dashboard it stands in for.
  if (next.origin) next.origin = `http://${LOOPBACK}:${DASHBOARD_PORT}`;
  delete next["x-forwarded-host"];
  return next;
}

function deny(res, status, message) {
  res.writeHead(status, { "content-type": "application/json", ...SECURITY_HEADERS });
  res.end(JSON.stringify({ statusCode: status, message }));
}

function log(method, path, status) {
  console.log(`${new Date().toISOString()} ${method} ${path} -> ${status}`);
}

/** Returns the local port and path a public path maps to, or null when it is refused. */
function route(path, search) {
  if (path === "/socket.io/" || path.startsWith("/socket.io/")) return { port: API_PORT, path: path + search };
  if (path === "/api" || path.startsWith("/api/")) return apiAllowed(path) ? { port: API_PORT, path: path + search } : null;
  if (path.startsWith("/oracle") || path.endsWith(".map")) return null;
  if (path === "/sos" || path.startsWith("/sos/")) return { port: SOS_PORT, path: "/" };
  if (path.startsWith("/_expo/") || path.startsWith("/assets/")) return { port: SOS_PORT, path: path + search };
  return { port: DASHBOARD_PORT, path: path + search };
}

function handleRequest(req, res) {
  const target = parseTarget(req.url ?? "/");
  if (!target) return deny(res, 400, "Bad request path.");
  const destination = route(target.path, target.search);
  if (destination === null) {
    log(req.method, target.path, 404);
    return deny(res, 404, "Not available on this site.");
  }

  const upstream = http.request(
    { host: LOOPBACK, port: destination.port, method: req.method, path: destination.path, headers: forwardedHeaders(req.headers, destination.port) },
    (upstreamRes) => {
      res.writeHead(upstreamRes.statusCode ?? 502, { ...upstreamRes.headers, ...SECURITY_HEADERS });
      upstreamRes.pipe(res);
      log(req.method, target.path, upstreamRes.statusCode);
    },
  );
  upstream.on("error", () => {
    if (!res.headersSent) deny(res, 502, "The local service is not running.");
    else res.destroy();
  });
  req.pipe(upstream);
}

function handleUpgrade(req, socket, head) {
  const target = parseTarget(req.url ?? "/");
  if (!target || !target.path.startsWith("/socket.io/")) {
    socket.destroy();
    return;
  }
  const upstream = net.connect(API_PORT, LOOPBACK, () => {
    const headers = forwardedHeaders(req.headers, API_PORT);
    const lines = [`${req.method} ${target.path}${target.search} HTTP/1.1`];
    for (const [key, value] of Object.entries(headers)) {
      for (const item of Array.isArray(value) ? value : [value]) lines.push(`${key}: ${item}`);
    }
    upstream.write(`${lines.join("\r\n")}\r\n\r\n`);
    if (head?.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
    log("UPGRADE", target.path, 101);
  });
  const close = () => { upstream.destroy(); socket.destroy(); };
  upstream.on("error", close);
  socket.on("error", close);
}

const server = http.createServer(handleRequest);
server.on("upgrade", handleUpgrade);
server.listen(LISTEN_PORT, LOOPBACK, () => {
  console.log(`demo gateway on http://${LOOPBACK}:${LISTEN_PORT} -> dashboard ${DASHBOARD_PORT}, SOS app ${SOS_PORT} at /sos, API ${API_PORT}`);
});
