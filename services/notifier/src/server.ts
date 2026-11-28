/** Node HTTP entry point for Render. */
import { createServer, type IncomingMessage } from "node:http";
import { loadConfig } from "./config.js";
import { createApp } from "./app.js";
import { resendSender, supabaseRpc } from "./clients.js";

const config = loadConfig();
const app = createApp({ config, rpc: supabaseRpc(config), sendEmail: resendSender(config) });

const MAX_BODY = 16 * 1024;

async function toRequest(req: IncomingMessage): Promise<Request> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new Error("Body too large");
    chunks.push(chunk as Buffer);
  }
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(", "));
  }
  const method = req.method ?? "GET";
  return new Request(`http://localhost${req.url ?? "/"}`, {
    method,
    headers,
    body: method === "GET" || method === "HEAD" || chunks.length === 0 ? undefined : Buffer.concat(chunks),
  });
}

const server = createServer(async (req, res) => {
  try {
    const response = await app.handle(await toRequest(req));
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error("request failed:", error instanceof Error ? error.message : error);
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Internal error" }));
  }
});

server.listen(config.port, () => {
  console.log(`ginie-notifier listening on ${config.port}`);
  // Render's free tier sleeps when idle; the database's ping wakes it, so
  // drain whatever is due as soon as we start.
  void app.drain().catch((error) => console.error("startup drain failed:", error instanceof Error ? error.message : error));
});

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
