import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import type { Rpc } from "../server/repository";
export async function database() {
  const db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;`,
  );
  await db.exec(
    readFileSync(
      new URL(
        "../supabase/migrations/20261114174747_online_rooms.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const rpc: Rpc = async (name, args) => {
    const vals = Object.values(args);
    const keys = Object.keys(args);
    if (
      !/^nachtrat_[a-z_]+$/.test(name) ||
      keys.some((x) => !/^p_[a-z_]+$/.test(x))
    )
      throw Error("invalid RPC");
    const { rows } = await db.query<{ result: unknown }>(
      `select public.${name}(${keys.map((key, i) => `${key} => $${i + 1}`).join(",")}) as result`,
      vals.map((v) =>
        v !== null && typeof v === "object" ? JSON.stringify(v) : v,
      ),
    );
    return rows[0].result;
  };
  return { db, rpc };
}
