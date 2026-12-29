import type { Config, Random, Role, SpecialRole } from "./types";
import { WOLF_ROLES } from "./types";
import { roleInfo } from "../content/roles";
export const isWolfRole = (r: Role) =>
  (WOLF_ROLES as readonly Role[]).includes(r);
/** Wie viele Karten eine Spezialrolle belegt, die keine Wolfskarte ist. */
export const cardsFor = (r: Role) => (r === "sister" ? 2 : 1);
export const specials: SpecialRole[] = [
  "seer",
  "witch",
  "hunter",
  "cupid",
  "thief",
  "bodyguard",
  "jester",
  "elder",
  "idiot",
  "bearTamer",
  "raven",
  "urwolf",
  "bigBadWolf",
  "whiteWolf",
  "wildChild",
  "sister",
  "fox",
  "scapegoat",
  "piper",
  "knight",
  "wolfHound",
  "actor",
  "judge",
  "girl",
  "angel",
];
/** Diese Rollen führt bisher nur die Laptop-Version. */
export const laptopOnly: SpecialRole[] = [
  "piper",
  "knight",
  "wolfHound",
  "actor",
  "judge",
  "girl",
  "angel",
];
/** Alle Rollen, die beide Versionen können. */
export const onlineSpecials = specials.filter((r) => !laptopOnly.includes(r));
/**
 * Fähigkeiten, die der Gaukler übernehmen kann. Er bekommt nur Karten, die
 * sonst nicht im Spiel sind: So gibt es keine Fähigkeit doppelt.
 */
export const actorPowers: SpecialRole[] = [
  "seer",
  "fox",
  "bodyguard",
  "raven",
  "hunter",
  "elder",
  "bearTamer",
  "knight",
];
export const freeActorPowers = (c: Config) =>
  actorPowers.filter((r) => !c.specialRoles.includes(r));
/** Mit dem Engel beginnt die Partie mit einem Tag. Der Pool ist öffentlich. */
export const startsWithDay = (c: Config) => c.specialRoles.includes("angel");
export function defaultConfig(n = 8): Config {
  return {
    names: Array.from({ length: n }, () => ""),
    moderator: "",
    wolfCount: n <= 6 ? 1 : 2,
    specialRoles:
      n <= 6 ? ["seer"] : n <= 10 ? ["seer", "witch", "hunter"] : [],
    omitOneSpecial: n >= 7 && n <= 10,
    seerMode: "exact",
    cupidMode: "mixed",
    revealRoleOnDeath: true,
    mayorEnabled: true,
    mayorVote: "tiebreak",
    wolfWin: "last",
    cupidSelf: true,
    discussionSeconds: 240,
    moderatorPin: "",
  };
}
export function validateSetup(c: Config) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const n = c.names.length;
  if (n < 5 || n > 18)
    errors.push("Es müssen 5 bis 18 aktive Personen mitspielen.");
  const names = c.names.map((x) => x.trim());
  if (names.some((x) => !x || x.length > 24))
    errors.push("Jeder Name braucht 1 bis 24 Zeichen.");
  if (
    new Set(names.map((x) => x.toLocaleLowerCase("de"))).size !== names.length
  )
    errors.push("Gleiche Namen brauchen einen eindeutigen Zusatz.");
  if (
    !Number.isInteger(c.wolfCount) ||
    c.wolfCount < 1 ||
    c.wolfCount > Math.floor((n - 1) / 2)
  )
    errors.push(`Wähle 1 bis ${Math.floor((n - 1) / 2)} Wölfe.`);
  if (
    new Set(c.specialRoles).size !== c.specialRoles.length ||
    c.specialRoles.some((x) => !specials.includes(x))
  )
    errors.push("Jede Spezialrolle darf nur einmal vorkommen.");
  if (c.omitOneSpecial && !c.specialRoles.length)
    errors.push(
      "Zum zufälligen Entfernen muss mindestens eine Spezialrolle ausgewählt sein.",
    );
  const variants = c.omitOneSpecial
    ? c.specialRoles.map((om) => c.specialRoles.filter((r) => r !== om))
    : [c.specialRoles];
  if (
    variants.some(
      (v) =>
        c.wolfCount +
          v.filter((r) => !isWolfRole(r)).reduce((a, r) => a + cardsFor(r), 0) >
        n,
    )
  )
    errors.push(
      "Zu viele Rollenkarten: Reduziere Wölfe oder Spezialrollen. Jede mögliche Auslassung muss passen.",
    );
  if (variants.some((v) => v.filter(isWolfRole).length > c.wolfCount))
    errors.push(
      "Urwolf, Großer böser Wolf und Weißer Werwolf zählen als Wölfe. Erhöhe die Wolfszahl oder wähle weniger Sonderwölfe.",
    );
  if (
    !Number.isInteger(c.discussionSeconds) ||
    (c.discussionSeconds !== 0 &&
      (c.discussionSeconds < 60 || c.discussionSeconds > 600))
  )
    errors.push("Die Diskussion dauert 1 bis 10 Minuten oder ohne Timer.");
  if (c.specialRoles.includes("actor") && freeActorPowers(c).length < 3)
    errors.push(
      `Der Gaukler braucht 3 Karten, die sonst nicht im Spiel sind. Nimm ihn heraus oder wähle höchstens 5 von: ${actorPowers.map((r) => roleInfo[r].name).join(", ")}.`,
    );
  if (!["exact", "alignment", "binary"].includes(c.seerMode))
    errors.push("Unbekannte Regel für die Seherin.");
  if (!["tiebreak", "double"].includes(c.mayorVote))
    errors.push("Unbekannte Regel für den Bürgermeister.");
  if (!["last", "early"].includes(c.wolfWin))
    errors.push("Unbekannte Siegregel für die Wölfe.");
  if (c.moderatorPin && !/^\d{4,8}$/.test(c.moderatorPin))
    errors.push("Der optionale PIN besteht aus 4 bis 8 Ziffern.");
  if (n <= 6)
    warnings.push(
      "Kleine Runde: Das Spiel kann sehr kurz und empfindlich sein.",
    );
  if (c.specialRoles.length >= 4)
    warnings.push(
      "Viele Spezialrollen stärken das Dorf und machen die Runde komplexer.",
    );
  if (
    n < 9 &&
    (c.specialRoles.includes("jester") || c.specialRoles.includes("cupid"))
  )
    warnings.push("Amor und Jester können kleine Runden stark verändern.");
  if (n < 8 && c.specialRoles.includes("piper"))
    warnings.push(
      "Der Flötenspieler verzaubert zwei Personen pro Nacht. In kleinen Runden gewinnt er sehr schnell.",
    );
  if (c.specialRoles.includes("wolfHound"))
    warnings.push(
      "Der Wolfshund kann ein zusätzlicher Wolf werden. Plane im Zweifel einen Wolf weniger ein.",
    );
  if (
    c.specialRoles.filter((r) =>
      ["jester", "piper", "angel", "whiteWolf"].includes(r),
    ).length >= 3
  )
    warnings.push(
      "Viele Einzelgänger: Dorf und Wölfe gewinnen dann nur noch selten.",
    );
  if (c.omitOneSpecial && c.specialRoles.length === 1)
    warnings.push("Die einzige ausgewählte Spezialrolle wird sicher entfernt.");
  return { errors, warnings };
}
export const cryptoRandom: Random = (max) => {
  if (!Number.isSafeInteger(max) || max < 1)
    throw Error("Ungültiger Zufallsbereich");
  const bound = Math.floor(0x100000000 / max) * max;
  const b = new Uint32Array(1);
  do {
    crypto.getRandomValues(b);
  } while (b[0] >= bound);
  return b[0] % max;
};
export function seededRandom(seed: number): Random {
  return (max) => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * max);
  };
}
export function shuffle<T>(values: T[], rng: Random): T[] {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function createDeal(c: Config, rng: Random = cryptoRandom) {
  const { errors } = validateSetup(c);
  if (errors.length) throw Error(errors.join(" "));
  const omittedRole = c.omitOneSpecial
    ? c.specialRoles[rng(c.specialRoles.length)]
    : null;
  const remaining = c.specialRoles.filter((r) => r !== omittedRole);
  const n = c.names.length;
  // Sonderwölfe ersetzen normale Wolfskarten, die Wolfszahl bleibt exakt.
  const special = remaining.filter(isWolfRole);
  const wolves: Role[] = [
    ...special,
    ...Array<Role>(c.wolfCount - special.length).fill("werewolf"),
  ];
  const others: Role[] = remaining
    .filter((r) => !isWolfRole(r))
    .flatMap((r) => Array<Role>(cardsFor(r)).fill(r));
  const villagers = n - wolves.length - others.length;
  let cards: Role[] = [
    ...wolves,
    ...others,
    ...Array<Role>(villagers).fill("villager"),
  ];
  let reserveCards: Role[] = [];
  if (remaining.includes("thief")) {
    const positions = shuffle(
      Array.from({ length: n }, (_, i) => i),
      rng,
    );
    const assigned: Role[] = Array<Role>(n).fill("villager");
    const pack = shuffle(wolves, rng);
    positions.slice(0, c.wolfCount).forEach((i, k) => (assigned[i] = pack[k]));
    assigned[positions[c.wolfCount]] = "thief";
    const rest = shuffle(
      [
        ...others.filter((r) => r !== "thief"),
        ...Array<Role>(villagers).fill("villager"),
        "villager",
        "villager",
      ] as Role[],
      rng,
    );
    positions
      .slice(c.wolfCount + 1)
      .forEach((pos, i) => (assigned[pos] = rest[i]));
    reserveCards = rest.slice(n - c.wolfCount - 1);
    cards = assigned;
  } else cards = shuffle(cards, rng);
  const actorCards: Role[] = remaining.includes("actor")
    ? shuffle<Role>(freeActorPowers(c), rng).slice(0, 3)
    : [];
  return { cards, reserveCards, omittedRole, actorCards };
}
