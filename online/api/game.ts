import type { IncomingMessage, ServerResponse } from "node:http";
import { handle } from "../server/proxy.js";
export default async function game(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
) {
  let body: string | undefined;
  if (req.method === "POST") {
    if (req.body !== undefined)
      body = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
    else {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      body = Buffer.concat(chunks).toString();
    }
  }
  const response = await handle(
    new Request("https://nachtrat.invalid" + (req.url ?? "/api/game"), {
      method: req.method,
      headers: { authorization: req.headers.authorization ?? "" },
      body,
    }),
  );
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(await response.text());
}
