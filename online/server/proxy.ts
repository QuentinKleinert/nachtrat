const url =
  process.env.NACHTRAT_SUPABASE_URL ||
  "https://jknxtniwqvfclgamxcxn.supabase.co";
const key =
  process.env.NACHTRAT_PUBLISHABLE_KEY ||
  "sb_publishable_SADYejfws7W38NrFPSULyg_OPI_7RGb";
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
export async function handle(request: Request) {
  const incoming = new URL(request.url);
  if (request.method === "GET" && incoming.searchParams.get("op") === "config")
    return Response.json({ url, key }, { headers });
  try {
    const body = request.method === "POST" ? await request.text() : undefined;
    if (body && body.length > 16384)
      return Response.json(
        { error: "Anfrage zu groß." },
        { status: 413, headers },
      );
    const result = await fetch(
      url + "/functions/v1/nachtrat-game" + incoming.search,
      {
        method: request.method,
        headers: {
          Authorization: request.headers.get("authorization") ?? "",
          apikey: key,
          "Content-Type": "application/json",
        },
        body,
        signal: AbortSignal.timeout(20000),
      },
    );
    return new Response(await result.text(), {
      status: result.status,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch {
    return Response.json(
      {
        error:
          "Der Spielserver ist gerade nicht erreichbar. Bitte versuche dieselbe Aktion erneut.",
      },
      { status: 503, headers },
    );
  }
}
