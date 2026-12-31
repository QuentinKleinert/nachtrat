// Aus einem großen Vorrat an Favoriten eine kleine Runde auslosen. Die gezogenen
// Rollen sagt der Moderator an, geheim bleibt nur „Zufällig weglassen“.
import { nightCalls } from "../game/rules";
import {
  combinations,
  cryptoRandom,
  houseRules,
  poolPlan,
  validateSetup,
} from "../game/setup";
import type { Config, Random, SpecialRole } from "../game/types";

/** Aufrufe, die eine einzelne Rolle auslöst: Nacht 1, gerade, ungerade Nächte. */
export function roleCalls(c: Config, r: SpecialRole) {
  const base = nightCalls({ ...c, specialRoles: [] });
  const own = nightCalls({ ...c, specialRoles: [r] });
  return {
    first: own.first + own.prelude - base.first,
    even: own.even - base.even,
    odd: own.odd - base.odd,
  };
}
/** So viele Aufrufe kommen ab Nacht 2 höchstens. */
export const regularCalls = (c: Config) => {
  const { even, odd } = nightCalls(c);
  return Math.max(even, odd);
};
/** Alle Auswahlen dieser Größe, die aufgehen könnten. */
function selections(c: Config, size: number, limit: number | null) {
  const pack = nightCalls({ ...c, specialRoles: [] });
  return combinations(c, c.specialRoles.length - size, {
    // Was später geheim wegfällt, braucht weder Platz noch Wolf.
    spare: 2 * houseRules(c).omit,
    cost: (r) => {
      const { even, odd } = roleCalls(c, r);
      return [even, odd];
    },
    caps: limit === null ? [] : [limit - pack.even, limit - pack.odd],
  });
}
const next = (c: Config, roles: SpecialRole[]): Config => {
  const { omit, locked } = houseRules(c);
  return {
    ...c,
    specialRoles: roles,
    omitCount: Math.min(omit, roles.length - locked.length),
  };
};
function attempt(c: Config, size: number, limit: number | null, rng: Random) {
  if (size < Math.max(1, houseRules(c).locked.length)) return null;
  if (size > c.specialRoles.length) return null;
  const pool = selections(c, size, limit);
  if (!pool.total) return null;
  // Freie Gauklerkarten und das spätere Weglassen lassen sich nicht je Rolle
  // zählen. Deshalb neu ziehen, was daran scheitert: So bleibt es fair.
  for (let i = 0; i < 400; i++) {
    const gone = pool.draw(rng);
    const roles = c.specialRoles.filter((r) => !gone.includes(r));
    const config = next(c, roles);
    if (!poolPlan(config).total) continue;
    if (!validateSetup(config).errors.some((e) => !e.includes("Name")))
      return roles;
  }
  return null;
}
export type Draw =
  | { roles: SpecialRole[]; omitCount: number }
  /** Geht nicht: warum, und welche Änderung hilft. */
  | {
      roles: null;
      reason: string;
      fix: { size: number } | { limit: number } | null;
    };
/**
 * Zieht `size` verträgliche Rollen aus den markierten Favoriten. Festgesteckte
 * sind immer dabei. Jede passende Auswahl ist gleich wahrscheinlich.
 */
export function drawFavorites(
  c: Config,
  size: number,
  limit: number | null,
  rng: Random = cryptoRandom,
): Draw {
  const roles = attempt(c, size, limit, rng);
  if (roles) return { roles, omitCount: next(c, roles).omitCount! };
  const marked = c.specialRoles.length;
  const locked = houseRules(c).locked.length;
  if (limit !== null && attempt(c, size, null, rng)) {
    let more = limit + 1;
    while (!attempt(c, size, more, rng)) more++;
    return {
      roles: null,
      reason: `${size} dieser Rollen brauchen mindestens ${more} Aufrufe pro Nacht.`,
      fix: { limit: more },
    };
  }
  const best = Array.from({ length: marked }, (_, i) => i + 1)
    .filter((n) => n !== size)
    .sort((a, b) => Math.abs(a - size) - Math.abs(b - size) || a - b)
    .find((n) => attempt(c, n, limit, rng));
  return {
    roles: null,
    reason:
      size > marked
        ? `Es ${marked === 1 ? "ist nur eine Rolle" : `sind nur ${marked} Rollen`} markiert.`
        : size < locked
          ? `${locked} Rollen sind mit der Stecknadel festgesetzt.`
          : `Für ${size} Rollen reichen Plätze oder Wölfe nicht.`,
    fix: best ? { size: best } : null,
  };
}
