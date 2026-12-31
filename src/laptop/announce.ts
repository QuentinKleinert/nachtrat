import { roleInfo } from "../content/roles";
import { houseRules, poolPlan } from "../game/setup";
import type { Config, Player, Role, SpecialRole } from "../game/types";

const words = [
  "null",
  "eine",
  "zwei",
  "drei",
  "vier",
  "fünf",
  "sechs",
  "sieben",
  "acht",
  "neun",
  "zehn",
  "elf",
  "zwölf",
];
const amount = (n: number) => words[n] ?? String(n);
const list = (xs: string[]) =>
  new Intl.ListFormat("de", { type: "conjunction" }).format(xs);
/** Name einer Gruppe im Pool, zum Beispiel „zwei Schwestern“. */
export const groupName = (r: SpecialRole, c: Config) =>
  r === "sister"
    ? "Zwei Schwestern"
    : r === "wolfCub" && houseRules(c).cubs === 2
      ? "Zwei Wolfsjunge"
      : roleInfo[r].name;

/** Was die Runde vor dem Start erfährt. Die Ziehung selbst bleibt geheim. */
export function announcement(c: Config): string[] {
  const { locked, omit, thief, openStart } = houseRules(c);
  const plan = poolPlan(c);
  const playing = plan.max - omit;
  const lines = [
    c.wolfCount === 1
      ? "Bei uns spielt ein Wolf mit."
      : `Bei uns spielen ${amount(c.wolfCount)} Wölfe mit.`,
  ];
  if (!c.specialRoles.length) lines.push("Alle anderen sind Dorfbewohner.");
  else if (!omit)
    lines.push(
      `Dazu im Spiel: ${list(c.specialRoles.map((r) => groupName(r, c)))}.`,
    );
  else {
    if (locked.length)
      lines.push(
        `Sicher dabei: ${list(c.specialRoles.filter((r) => locked.includes(r)).map((r) => groupName(r, c)))}.`,
      );
    lines.push(
      playing
        ? `Aus ${amount(plan.max)} ${locked.length ? "weiteren " : ""}Rollen ${playing === 1 ? "kommt" : "kommen"} ${amount(playing)} ins Spiel. Welche ${omit === 1 ? "fehlt" : `${amount(omit)} fehlen`}, ${openStart ? "zeige ich euch gleich" : "bleibt geheim"}.`
        : "Alle übrigen Rollen auf der Liste bleiben heute draußen.",
    );
  }
  if (c.specialRoles.includes("thief") && thief === "reserve")
    lines.push(
      "Mit dem Dieb bleiben zwei Karten übrig. Auch dort kann eine Rolle liegen.",
    );
  return lines;
}
/** Offene Startliste: wie oft jede Karte ausgeteilt wurde, ohne Namen. */
export function startList(players: Player[]) {
  const counts = new Map<Role, number>();
  for (const p of players)
    counts.set(p.initialRole, (counts.get(p.initialRole) ?? 0) + 1);
  return [...counts]
    .map(([role, count]) => ({ role, name: roleInfo[role].name, count }))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}
