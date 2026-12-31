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
  "wolfCub",
  "guest",
  "gravedigger",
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
  "wolfCub",
  "guest",
  "gravedigger",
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
/** Die Hausregeln einer Partie. Ohne Angabe gilt die bisherige Regel. */
export const houseRules = (c: Config) => ({
  omit: c.omitCount ?? (c.omitOneSpecial ? 1 : 0),
  locked: c.lockedRoles ?? [],
  thief: c.thiefMode ?? "reserve",
  piper: c.piperMode ?? "classic",
  knight: c.knightMode ?? "seat",
  cubs: c.specialRoles.includes("wolfCub") ? (c.wolfCubCount ?? 1) : 0,
  openStart: !!c.openStart,
  packHint: !!c.packHint,
});
/** Der Dieb nimmt einer Person die Rolle, statt eine Reservekarte zu wählen. */
export const thiefSteals = (c: Config) =>
  c.specialRoles.includes("thief") && houseRules(c).thief === "steal";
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
/** Neue Runden am Laptop: jede markierte Rolle spielt mit, kein Reservestapel. */
export const laptopConfig = (n = 8): Config => ({
  ...defaultConfig(n),
  omitOneSpecial: false,
  omitCount: 0,
  lockedRoles: [],
  thiefMode: "steal",
  piperMode: "silent",
  wolfCubCount: 1,
  knightMode: "seat",
  openStart: false,
  packHint: false,
});
/** Karten einer Gruppe: Plätze im Dorf und Plätze im Rudel. */
function groupSize(c: Config, r: SpecialRole) {
  if (r === "wolfCub") return { seats: 0, wolves: houseRules(c).cubs };
  return isWolfRole(r)
    ? { seats: 0, wolves: 1 }
    : { seats: cardsFor(r), wolves: 0 };
}
/**
 * Zählt für genau `omit` Auslassungen, wie viele Besetzungen aufgehen. Vorschau,
 * Prüfung und Ziehung benutzen dieselbe Zählung.
 */
export function combinations(
  c: Config,
  omit: number,
  {
    keep = [],
    ignore,
    spare = { seats: 0, wolves: 0 },
    cost = () => [],
    caps = [],
  }: {
    keep?: SpecialRole[];
    ignore?: "seats" | "wolves";
    /** So viele Karten zu viel sind erlaubt, weil später noch welche wegfallen. */
    spare?: { seats: number; wolves: number };
    /** Weitere Größen je Rolle mit Obergrenze, zum Beispiel Nachtaufrufe. */
    cost?: (r: SpecialRole) => number[];
    caps?: number[];
  } = {},
) {
  const { locked } = houseRules(c);
  const fixed = c.specialRoles.filter(
    (r) => locked.includes(r) || keep.includes(r),
  );
  const optional = c.specialRoles.filter((r) => !fixed.includes(r));
  const free = c.names.length - c.wolfCount;
  type Load = { seats: number; wolves: number; cub: boolean; more: number[] };
  const sizes = new Map(
    c.specialRoles.map((r) => [r, { ...groupSize(c, r), more: cost(r) }]),
  );
  const plus = (a: Load, r: SpecialRole): Load => {
    const { more, ...g } = sizes.get(r)!;
    return {
      seats: a.seats + g.seats,
      wolves: a.wolves + g.wolves,
      cub: a.cub || r === "wolfCub",
      more: a.more.map((x, k) => x + (more[k] ?? 0)),
    };
  };
  const start = fixed.reduce<Load>(plus, {
    seats: 0,
    wolves: 0,
    cub: false,
    more: caps.map(() => 0),
  });
  const memo = new Map<string, number>();
  const count = (i: number, left: number, load: Load): number => {
    if (ignore !== "seats" && load.seats > free + spare.seats) return 0;
    // Zum Wolfsjungen gehört immer mindestens ein normaler Werwolf.
    if (
      ignore !== "wolves" &&
      load.wolves > c.wolfCount + spare.wolves - (load.cub ? 1 : 0)
    )
      return 0;
    if (load.more.some((x, k) => x > caps[k])) return 0;
    if (left < 0 || left > optional.length - i) return 0;
    if (i === optional.length) return 1;
    const key = [i, left, load.seats, load.wolves, load.cub, ...load.more].join(
      "/",
    );
    const known = memo.get(key);
    if (known !== undefined) return known;
    const n =
      count(i + 1, left, plus(load, optional[i])) +
      count(i + 1, left - 1, load);
    memo.set(key, n);
    return n;
  };
  return {
    optional,
    total: count(0, omit, start),
    /** Zieht fair: Jede gültige Besetzung ist gleich wahrscheinlich. */
    draw(rng: Random): SpecialRole[] {
      const omitted: SpecialRole[] = [];
      let load = start;
      let left = omit;
      optional.forEach((r, i) => {
        const kept = plus(load, r);
        const stay = count(i + 1, left, kept);
        const go = count(i + 1, left - 1, load);
        if (rng(stay + go) < stay) load = kept;
        else {
          omitted.push(r);
          left--;
        }
      });
      return omitted;
    },
  };
}
/** Was die Runde über den Rollenpool wissen darf, dazu Engpass und Vorschlag. */
export function poolPlan(c: Config) {
  const { omit, locked } = houseRules(c);
  const max = c.specialRoles.filter((r) => !locked.includes(r)).length;
  const valid = Number.isInteger(omit) && omit >= 0 && omit <= max;
  const total = valid ? combinations(c, omit).total : 0;
  const options = Array.from({ length: max + 1 }, (_, k) => k).filter(
    (k) => combinations(c, k).total > 0,
  );
  /** Nächstgelegene Zahl, mit der es aufgeht. Lieber etwas mehr weglassen. */
  const suggestion =
    total || !options.length
      ? null
      : [...options].sort(
          (a, b) => Math.abs(a - omit) - Math.abs(b - omit) || b - a,
        )[0];
  return {
    groups: c.specialRoles.length,
    playing: c.specialRoles.length - omit,
    omit,
    max,
    valid,
    total,
    suggestion,
    /** Diese Rollen könnten nie mitspielen. */
    impossible: total
      ? c.specialRoles.filter(
          (r) =>
            !locked.includes(r) && !combinations(c, omit, { keep: [r] }).total,
        )
      : [],
    tooManyCards: valid && !combinations(c, omit, { ignore: "wolves" }).total,
    tooManyWolves: valid && !combinations(c, omit, { ignore: "seats" }).total,
  };
}
function poolErrors(c: Config) {
  const { locked, cubs } = houseRules(c);
  if (
    new Set(locked).size !== locked.length ||
    locked.some((r) => !c.specialRoles.includes(r))
  )
    return ["Nur ausgewählte Rollen können immer dabei sein."];
  if (c.specialRoles.includes("wolfCub") && cubs !== 1 && cubs !== 2)
    return ["Es gibt ein oder zwei Wolfsjunge."];
  const plan = poolPlan(c);
  if (!plan.valid)
    return [
      `Zufällig weglassen: Erlaubt sind ganze Zahlen von 0 bis ${plan.max}.`,
    ];
  if (plan.total) return [];
  const free = c.names.length - c.wolfCount;
  const why = plan.tooManyCards
    ? `Zu viele Karten: Bei ${c.names.length} Personen und ${c.wolfCount} ${c.wolfCount === 1 ? "Wolf" : "Wölfen"} sind nur ${free} Plätze für andere Rollen frei.`
    : plan.tooManyWolves
      ? `Zu viele Sonderwölfe für ${c.wolfCount} ${c.wolfCount === 1 ? "Wolf" : "Wölfe"}.${c.specialRoles.includes("wolfCub") ? " Zum Wolfsjungen gehört immer mindestens ein normaler Werwolf." : ""}`
      : "So gehen Karten und Wölfe zusammen nicht auf.";
  return [
    `${why} ${
      plan.suggestion !== null
        ? `Stelle „Zufällig weglassen“ auf ${plan.suggestion}.`
        : locked.length
          ? "Löse eine Stecknadel oder wähle eine Rolle ab."
          : "Wähle eine Rolle ab oder ändere die Wolfszahl."
    }`,
  ];
}
export function validateSetup(c: Config) {
  const errors: string[] = [];
  const warnings: string[] = [];
  /** Neue Zählweise am Laptop. Online und Altbestand prüfen wie bisher. */
  const pool = c.omitCount !== undefined;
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
  if (pool && !errors.length) errors.push(...poolErrors(c));
  if (!pool && c.omitOneSpecial && !c.specialRoles.length)
    errors.push(
      "Zum zufälligen Entfernen muss mindestens eine Spezialrolle ausgewählt sein.",
    );
  const variants = c.omitOneSpecial
    ? c.specialRoles.map((om) => c.specialRoles.filter((r) => r !== om))
    : [c.specialRoles];
  if (
    !pool &&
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
  if (
    !pool &&
    variants.some(
      (v) =>
        v.filter(isWolfRole).length + (v.includes("wolfCub") ? 1 : 0) >
        c.wolfCount,
    )
  )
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
  const rules = houseRules(c);
  if (c.specialRoles.includes("piper")) {
    if (n < 8 && rules.piper === "classic")
      warnings.push(
        "Der Flötenspieler verzaubert zwei Personen pro Nacht. In kleinen Runden gewinnt er sehr schnell.",
      );
    if (n > 12 && rules.piper === "silent")
      warnings.push(
        "Ein Zauber pro Nacht reicht in großen Runden selten. Für den Flötenspieler passt hier die klassische Regel besser.",
      );
  }
  if (c.specialRoles.includes("gravedigger") && c.revealRoleOnDeath)
    warnings.push(
      "Rollen werden beim Tod offen gezeigt. Der Totengräber erfährt dann nichts, was nicht alle wissen.",
    );
  if (rules.cubs && n < 9)
    warnings.push(
      "Stirbt das Wolfsjunge, beißt das Rudel zweimal. Kleine Runden sind dann schnell vorbei.",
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
  if (rules.omit && c.specialRoles.length === rules.omit)
    warnings.push(
      rules.omit === 1
        ? "Die einzige ausgewählte Spezialrolle wird sicher entfernt."
        : "Alle ausgewählten Spezialrollen werden sicher entfernt.",
    );
  if (pool && !errors.length)
    poolPlan(c).impossible.forEach((r) =>
      warnings.push(
        `${roleInfo[r].name} passt in keine mögliche Besetzung und spielt nie mit.`,
      ),
    );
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
export interface Deal {
  cards: Role[];
  reserveCards: Role[];
  omittedRole: SpecialRole | null;
  omittedRoles: SpecialRole[];
  actorCards: Role[];
  hintRole: SpecialRole | null;
  luck: number;
}
export function createDeal(c: Config, rng: Random = cryptoRandom): Deal {
  const { errors } = validateSetup(c);
  if (errors.length) throw Error(errors.join(" "));
  if (c.omitCount !== undefined) return dealPool(c, rng);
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
  return {
    cards,
    reserveCards,
    omittedRole,
    omittedRoles: omittedRole ? [omittedRole] : [],
    actorCards,
    hintRole: null,
    luck: 0,
  };
}
/** Rollen, die sicher zum Dorf gehören und sich für einen Bluff eignen. */
const bluffRoles = specials.filter(
  (r) =>
    !isWolfRole(r) &&
    !["jester", "piper", "angel", "wolfHound", "wildChild"].includes(r),
);
function dealPool(c: Config, rng: Random): Deal {
  const { omit, locked, thief, cubs, packHint } = houseRules(c);
  const omittedRoles = combinations(c, omit).draw(rng);
  const playing = c.specialRoles.filter((r) => !omittedRoles.includes(r));
  const special = playing
    .filter(isWolfRole)
    .flatMap((r) => Array<Role>(r === "wolfCub" ? cubs : 1).fill(r));
  const wolves: Role[] = [
    ...special,
    ...Array<Role>(c.wolfCount - special.length).fill("werewolf"),
  ];
  const groups = playing.filter((r) => !isWolfRole(r));
  const cardsOf = (roles: SpecialRole[]) =>
    roles.flatMap((r) => Array<Role>(cardsFor(r)).fill(r));
  const free = c.names.length - wolves.length;
  const villagers = Array<Role>(free - cardsOf(groups).length).fill("villager");
  let hand: Role[] = [...wolves, ...cardsOf(groups), ...villagers];
  let reserveCards: Role[] = [];
  if (thief === "reserve" && playing.includes("thief")) {
    // Wölfe, Dieb, beide Schwestern und Festgestecktes sind immer verteilt.
    const safe = groups.filter(
      (r) => r === "thief" || r === "sister" || locked.includes(r),
    );
    const rest = shuffle<Role>(
      [
        ...cardsOf(groups.filter((r) => !safe.includes(r))),
        ...villagers,
        "villager",
        "villager",
      ],
      rng,
    );
    reserveCards = rest.slice(-2);
    hand = [...wolves, ...cardsOf(safe), ...rest.slice(0, -2)];
  }
  const cards = shuffle(hand, rng);
  const actorCards: Role[] = playing.includes("actor")
    ? shuffle<Role>(freeActorPowers(c), rng).slice(0, 3)
    : [];
  const bluffs = omittedRoles.filter((r) => bluffRoles.includes(r));
  return {
    cards,
    reserveCards,
    omittedRole: omittedRoles.length === 1 ? omittedRoles[0] : null,
    omittedRoles,
    actorCards,
    hintRole: packHint && bluffs.length ? bluffs[rng(bluffs.length)] : null,
    luck: rng(2 ** 31),
  };
}
