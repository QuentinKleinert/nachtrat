import { authOptions } from "./seats";
import { createClient } from "@supabase/supabase-js";
import type { Snapshot } from "../server/views";
export type View = Snapshot & { serverNow: number };
async function initialize() {
  const config = await fetch("/api/game?op=config", { cache: "no-store" }).then(
    (r) => r.json(),
  );
  if (!config.url || !config.key)
    throw Error("Die Online-Verbindung wird noch eingerichtet.");
  const client = createClient(config.url, config.key, {
    auth: { persistSession: true, autoRefreshToken: true, ...authOptions() },
  });
  const login = async () => {
    const { data } = await client.auth.getSession();
    if (data.session) return;
    const { error } = await client.auth.signInAnonymously();
    if (error?.status === 429)
      throw Error(
        "Zu viele neue Gastzugänge in kurzer Zeit. Versuche es später erneut oder öffne deinen bisherigen Browser.",
      );
    if (error)
      throw Error(
        "Dein Gastzugang konnte nicht verbunden werden. Bitte versuche es erneut.",
      );
  };
  if (navigator.locks)
    await navigator.locks.request("nachtrat-online-login", login);
  else await login();
  return client;
}
let connection: ReturnType<typeof initialize> | undefined;
export function connect() {
  connection ??= initialize().catch((error) => {
    connection = undefined;
    throw error;
  });
  return connection;
}
export async function request<T>(path: string, body?: unknown): Promise<T> {
  const client = await connect();
  const { data } = await client.auth.getSession();
  const response = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${data.session?.access_token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const json = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(json.error ?? "Verbindung fehlgeschlagen."), {
      code: json.code,
      status: response.status,
    });
  return json;
}
export const post = <T>(op: string, data: Record<string, unknown>) =>
  request<T>("/api/game", { op, data });
export const view = (room: string) =>
  request<View>(`/api/game?room=${encodeURIComponent(room)}`);
export async function subscribe(room: string, refresh: () => void) {
  const c = await connect();
  const { data } = await c.auth.getUser();
  if (!data.user) return () => {};
  const channel = c
    .channel(`nachtrat:${room}:${data.user.id}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "nachtrat_notifications",
        filter: `auth_id=eq.${data.user.id}`,
      },
      refresh,
    )
    .subscribe();
  return () => {
    void c.removeChannel(channel);
  };
}
