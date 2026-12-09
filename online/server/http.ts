import { z } from "zod";
import process from "node:process";
import { GameError } from "./types";
import { authenticate, rpc } from "./repository";
import { GameService } from "./service";
import { hash } from "./model";

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
export async function GET(request: Request) {
  return handle(request);
}
export async function POST(request: Request) {
  return handle(request);
}
/** Der Handler ist von Datenbank und Anmeldung unabhängig, damit er lokal testbar ist. */
export function createHandler(
  service: GameService,
  authenticateRequest: (request: Request) => Promise<string>,
  config: () => { url: string | null; key: string | null },
) {
  return async function handleRequest(request: Request) {
    try {
      if (
        request.method === "GET" &&
        new URL(request.url).searchParams.get("op") === "config"
      )
        return Response.json(config(), { headers });
      const auth = await authenticateRequest(request);
      if (request.method === "GET")
        return Response.json(
          await service.view(
            auth,
            new URL(request.url).searchParams.get("room") ?? "",
          ),
          { headers },
        );
      if (request.method !== "POST")
        return new Response(null, { status: 405, headers });
      const raw = await request.text();
      if (raw.length > 16384)
        return Response.json(
          { error: "Anfrage zu groß." },
          { status: 413, headers },
        );
      const body = z
        .object({
          op: z.enum(["create", "join", "command", "recovery", "recover"]),
          data: z.record(z.string(), z.unknown()),
        })
        .strict()
        .parse(JSON.parse(raw));
      const data = body.data;
      if (["create", "join", "recover"].includes(body.op)) {
        const ip =
          request.headers.get("x-vercel-forwarded-for") ??
          request.headers.get("x-forwarded-for") ??
          "local";
        await service.limit(
          `ip:${hash(ip)}:${body.op}`,
          body.op === "create" ? 12 : 90,
          3600,
        );
      }
      let result;
      switch (body.op) {
        case "create":
          result = await service.create(
            auth,
            z.string().parse(data.name),
            z.string().parse(data.commandId),
            z.boolean().optional().parse(data.spectator) ?? false,
          );
          break;
        case "join":
          result = await service.join(
            auth,
            z.string().parse(data.code),
            z.string().parse(data.name),
            z.string().parse(data.commandId),
            z.boolean().optional().parse(data.spectator) ?? false,
          );
          break;
        case "command":
          result = await service.command(auth, data);
          break;
        case "recovery":
          result = await service.recovery(
            auth,
            z.string().parse(data.roomId),
            z.string().parse(data.commandId),
          );
          break;
        case "recover":
          result = await service.recover(
            auth,
            z.string().parse(data.code),
            z.string().parse(data.commandId),
          );
          break;
      }
      return Response.json(result, { headers });
    } catch (error) {
      if (error instanceof GameError)
        return Response.json(
          { code: error.code, error: error.message },
          { status: error.status, headers },
        );
      if (error instanceof z.ZodError || error instanceof SyntaxError)
        return Response.json(
          {
            code: "INPUT",
            error: "Die Eingabe ist unvollständig oder ungültig.",
          },
          { status: 400, headers },
        );
      console.error("nachtrat request failed", {
        type: error instanceof Error ? error.name : "unknown",
      });
      return Response.json(
        {
          code: "SERVER",
          error:
            "Verbindung zum Server fehlgeschlagen. Deine Aktion wurde nicht als bestätigt angezeigt.",
        },
        { status: 503, headers },
      );
    }
  };
}
export const handle = createHandler(new GameService(rpc), authenticate, () => ({
  url: process.env.SUPABASE_URL ?? null,
  key: process.env.SUPABASE_PUBLISHABLE_KEY ?? null,
}));
