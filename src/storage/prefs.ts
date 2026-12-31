// Was auf diesem Gerät über eine Partie hinaus bleibt. Nie dabei: PIN, verteilte
// Karten, Liebespaar, Todesfälle und Verlauf.
import { z } from "zod";
import { laptopConfig, specials } from "../game/setup";
import type { Config, SpecialRole } from "../game/types";
import { config } from "./store";

export const GROUP_KEY = "nachtrat.group.v1";
const QUICK_KEY = "nachtrat.quick.v1";
const DRAW_KEY = "nachtrat.draw.v1";
const role = z.enum(specials as [SpecialRole, ...SpecialRole[]]);
const draw = z.object({
  from: z.array(role).nullable(),
  size: z.number().int().min(1).max(specials.length),
  limit: z.number().int().min(1).max(20).nullable(),
});
/** Favoriten und Einstellungen von „Aus Favoriten auslosen“. */
export type DrawPrefs = z.infer<typeof draw>;

function read<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? schema.parse(JSON.parse(raw)) : fallback;
  } catch {
    // Unlesbar oder gesperrt: so tun, als wäre nichts gespeichert.
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
/** Schnellwahl: Ein Tipp auf den Namen genügt. */
export const readQuick = () => read(QUICK_KEY, z.boolean(), false);
export const saveQuick = (on: boolean) => write(QUICK_KEY, on);
export const readDraw = () =>
  read<DrawPrefs>(DRAW_KEY, draw, { from: null, size: 5, limit: null });
export const saveDraw = (d: DrawPrefs) => write(DRAW_KEY, d);
/** Namen in Sitzfolge, Rollenauswahl und Hausregeln. */
export const readGroup = (): Config | null =>
  read<Config | null>(
    GROUP_KEY,
    config.transform((c): Config => ({
      ...laptopConfig(),
      ...c,
      moderatorPin: "",
    })),
    null,
  );
export const saveGroup = (c: Config) =>
  write(GROUP_KEY, { ...c, moderatorPin: "" });
export function removePrefs() {
  for (const key of [GROUP_KEY, QUICK_KEY, DRAW_KEY])
    localStorage.removeItem(key);
}
export const removeGroup = () => localStorage.removeItem(GROUP_KEY);
