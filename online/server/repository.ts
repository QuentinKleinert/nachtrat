import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fail } from "./types";
import process from "node:process";
export type Rpc = (
  name: string,
  args: Record<string, unknown>,
) => Promise<unknown>;
type DynamicDatabase = {
  public: {
    Tables: Record<string, never>;
    Views: Record<string, never>;
    Functions: Record<
      string,
      { Args: Record<string, unknown>; Returns: unknown }
    >;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
let client: SupabaseClient<DynamicDatabase> | undefined;
export function backend() {
  const url = process.env.SUPABASE_URL,
    key =
      process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    fail("CONFIG", "Die Online-Datenbank ist noch nicht verbunden.", 503);
  return (client ??= createClient<DynamicDatabase>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }));
}
export const rpc: Rpc = async (name, args) => {
  const { data, error } = await backend().rpc(name, args);
  if (error) {
    console.error("nachtrat database operation failed", {
      operation: name,
      code: error.code,
    });
    fail(
      "DATABASE",
      "Der Server konnte die Aktion gerade nicht speichern. Bitte erneut versuchen.",
      503,
    );
  }
  return data;
};
export async function authenticate(request: Request) {
  const bearer = request.headers
    .get("authorization")
    ?.match(/^Bearer (.+)$/)?.[1];
  if (!bearer) fail("AUTH", "Bitte melde dein Gerät erneut an.", 401);
  const { data, error } = await backend().auth.getUser(bearer);
  if (error || !data.user)
    fail("AUTH", "Dein Zugang ist abgelaufen. Bitte erneut verbinden.", 401);
  return data.user.id;
}
