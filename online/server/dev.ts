import { createServer as createViteServer, loadEnv } from "vite";
import { createServer } from "node:http";
const env = loadEnv("development", process.cwd(), "");
Object.assign(process.env, env);
const vite = await createViteServer({
  server: { middlewareMode: true },
  appType: "spa",
});
const { handle } = await import("./proxy");
const server = createServer(async (req, res) => {
  if (!req.url?.startsWith("/api/game")) {
    vite.middlewares(req, res);
    return;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  const request = new Request(`http://localhost:5174${req.url}`, {
    method: req.method,
    headers: req.headers as Record<string, string>,
    ...(req.method === "POST" ? { body: Buffer.concat(chunks) } : {}),
  });
  const response = await handle(request);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
});
server.listen(5174, "127.0.0.1", () =>
  console.log("Nachtrat Online: http://127.0.0.1:5174"),
);
