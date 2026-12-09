// Nur für die lokale Entwicklung: Server, Datenbank (PGlite) und Gast-Anmeldung
// laufen vollständig auf diesem Rechner. Wird weder gebündelt noch veröffentlicht.
import { createServer as createViteServer } from "vite";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import process from "node:process";
import { database } from "../tests/database";
import { GameService } from "./service";
import { createHandler } from "./http";
import { fail } from "./types";

process.env.SUPABASE_SECRET_KEY ??= "local-development-only";
const port = Number(process.env.PORT ?? 5175);
const origin = `http://127.0.0.1:${port}`;
const { rpc } = await database();
const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
function user(id: string) {
  const at = new Date().toISOString();
  return {
    id,
    aud: "authenticated",
    role: "authenticated",
    is_anonymous: true,
    app_metadata: { provider: "anonymous", providers: ["anonymous"] },
    user_metadata: {},
    identities: [],
    created_at: at,
    updated_at: at,
  };
}
function session(id: string) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    sub: id,
    role: "authenticated",
    aud: "authenticated",
    iat: now,
    exp: now + 86400,
    is_anonymous: true,
  };
  return {
    access_token: `${encode({ alg: "none", typ: "JWT" })}.${encode(claims)}.local`,
    token_type: "bearer",
    expires_in: 86400,
    expires_at: now + 86400,
    refresh_token: `local.${id}`,
    user: user(id),
  };
}
function subject(token: string | undefined) {
  try {
    const sub = JSON.parse(
      Buffer.from(token!.split(".")[1], "base64url").toString(),
    ).sub;
    return typeof sub === "string" && sub ? sub : null;
  } catch {
    return null;
  }
}
const handle = createHandler(
  new GameService(rpc),
  async (request) => {
    const bearer = request.headers
      .get("authorization")
      ?.match(/^Bearer (.+)$/)?.[1];
    return subject(bearer) ?? fail("AUTH", "Bitte erneut verbinden.", 401);
  },
  () => ({ url: `${origin}/local-supabase`, key: "local" }),
);
const vite = await createViteServer({
  server: { middlewareMode: true, hmr: { port: port + 100 } },
  appType: "spa",
});
const json = (
  res: import("node:http").ServerResponse,
  status: number,
  body: unknown,
) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
};
createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", origin);
  const chunks: Buffer[] = [];
  if (req.method === "POST")
    for await (const c of req) chunks.push(c as Buffer);
  const body = Buffer.concat(chunks).toString();
  if (url.pathname.startsWith("/local-supabase/auth/v1/")) {
    const route = url.pathname.slice("/local-supabase/auth/v1/".length);
    if (route === "signup") return json(res, 200, session(randomUUID()));
    if (route === "token") {
      const id = String(JSON.parse(body || "{}").refresh_token ?? "").slice(6);
      return id
        ? json(res, 200, session(id))
        : json(res, 400, { error: "invalid_grant" });
    }
    if (route === "user") {
      const id = subject(req.headers.authorization?.slice(7));
      return id ? json(res, 200, user(id)) : json(res, 401, {});
    }
    if (route === "logout") {
      res.writeHead(204);
      return res.end();
    }
    return json(res, 404, {});
  }
  if (url.pathname.startsWith("/local-supabase/")) return json(res, 404, {});
  if (!url.pathname.startsWith("/api/game")) return vite.middlewares(req, res);
  const response = await handle(
    new Request(origin + req.url, {
      method: req.method,
      headers: {
        authorization: req.headers.authorization ?? "",
        // Jede Anfrage gilt als eigene Adresse, damit Tests keine IP-Grenze treffen.
        "x-forwarded-for": randomUUID(),
      },
      ...(req.method === "POST" ? { body } : {}),
    }),
  );
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, "127.0.0.1", () =>
  console.log(`Nachtrat Online lokal: ${origin}`),
);
