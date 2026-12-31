import type {
  Config,
  GameCore,
  Player,
  Team,
  NightStep,
  NightDraft,
  Cause,
  Result,
  Resolution,
  Role,
  SpecialRole,
  VoteState,
} from "./types";
import { WOLF_ROLES } from "./types";
import { roleInfo, calls } from "../content/roles";
import { houseRules, startsWithDay, thiefSteals } from "./setup";
export const alive = (s: GameCore) => s.players.filter((p) => p.alive);
/** Gehört zum Rudel: Wolfskarte, vom Urwolf infiziert oder verwandeltes Wildes Kind. */
export const isWolf = (s: GameCore, p: Player) =>
  (WOLF_ROLES as readonly string[]).includes(p.role) ||
  (s.converted ?? []).includes(p.id);
export const baseTeam = (s: GameCore, p: Player): Team =>
  p.role === "whiteWolf"
    ? "white"
    : isWolf(s, p)
      ? "wolves"
      : p.role === "jester"
        ? "jester"
        : p.role === "piper"
          ? "piper"
          : p.role === "angel" && s.angelActive
            ? "angel"
            : "village";
/** Eigene Rolle oder die Karte, die der Gaukler gerade spielt. */
export const hasPower = (s: GameCore, p: Player, role: Role) =>
  p.role === role || (p.role === "actor" && s.actorRole === role);
/** Einzelgänger und alle Wölfe sind böse, wer mit dem Dorf gewinnt, ist gut. */
export const isEvil = (s: GameCore, p: Player) =>
  isWolf(s, p) || p.role === "jester" || p.role === "piper";
/** Wer noch verzaubert werden kann. */
export const uncharmed = (s: GameCore) =>
  alive(s).filter((p) => p.role !== "piper" && !s.charmed.includes(p.id));
/** Gehören die Verliebten zu verschiedenen Seiten? Der Engel zählt dabei zum Dorf. */
export function mixedPair(s: GameCore): boolean {
  if (!s.lovers) return false;
  const [a, b] = s.lovers.map((id) => {
    const team = baseTeam(
      s,
      s.players.find((p) => p.id === id)!,
    );
    return team === "angel" ? "village" : team;
  });
  return a !== b;
}
export const pairTeam = (s: GameCore): boolean =>
  s.config.cupidMode === "mixed" && mixedPair(s);
export function teamOf(s: GameCore, p: Player): Team {
  return pairTeam(s) && s.lovers?.includes(p.id) ? "lovers" : baseTeam(s, p);
}
export function partner(s: GameCore, id: string) {
  return s.lovers?.includes(id)
    ? (s.lovers.find((x) => x !== id) ?? null)
    : null;
}
export function actor(s: GameCore, role: string) {
  return s.players.find((p) => p.alive && p.role === role);
}
/** Lebende Mitglieder des Rudels, in Sitzreihenfolge. */
export const pack = (s: GameCore) => alive(s).filter((p) => isWolf(s, p));
/** Lebende Personen mit Stimmrecht. Ein enthüllter Dorfdepp stimmt nicht mehr ab. */
export function voters(s: GameCore) {
  return alive(s).filter((p) => p.id !== s.idiotRevealed);
}
export type TargetAction =
  | "seer"
  | "bodyguard"
  | "werewolf"
  | "bigBadWolf"
  | "whiteWolf"
  | "fox"
  | "wildChild"
  | "thief"
  | "guest"
  | "piper"
  | "witch"
  | "hunter"
  | "day"
  | "mayor"
  | "cupid"
  | "raven"
  | "successor"
  | "mayorDecision";
export function getLegalTargets(
  s: GameCore,
  action: TargetAction,
  actorId?: string,
  candidates?: string[],
): Player[] {
  const a = actorId ?? actor(s, action)?.id;
  return alive(s).filter((p) => {
    if (candidates && !candidates.includes(p.id)) return false;
    if (action === "werewolf" || action === "bigBadWolf") {
      if (isWolf(s, p)) return false;
      // Verliebte dürfen ihrem Partner nicht schaden. Der Rest des Rudels schon:
      // Gesperrt ist der Partner nur, wenn niemand anderes entscheidet.
      const deciding =
        action === "werewolf" && !actorId ? pack(s).map((w) => w.id) : [a];
      return (
        !deciding.length || deciding.some((id) => partner(s, id ?? "") !== p.id)
      );
    }
    if (action === "whiteWolf") return isWolf(s, p) && p.id !== a;
    if (action === "piper") return p.id !== a && !s.charmed.includes(p.id);
    if (
      action === "seer" ||
      action === "raven" ||
      action === "fox" ||
      action === "wildChild" ||
      action === "thief"
    )
      return p.id !== a;
    if (action === "guest") return p.id !== a && p.id !== s.lastHost;
    if (action === "cupid") return s.config.cupidSelf !== false || p.id !== a;
    if (action === "successor" || action === "mayor")
      return p.id !== s.idiotRevealed;
    if (action === "bodyguard") return p.id !== s.guardPreviousTarget;
    if (action === "hunter" || action === "day")
      return p.id !== a && p.id !== partner(s, a ?? "");
    if (action === "mayorDecision") return p.id !== partner(s, a ?? "");
    if (action === "witch") return p.id !== partner(s, a ?? "");
    return true;
  });
}
const order: NightStep[] = [
  "thief",
  "stolen",
  // Vor Amor: So steht fest, ob die Verliebten zu verschiedenen Seiten gehören.
  "wolfHound",
  "cupid",
  "lovers",
  "wildChild",
  "sisters",
  "judge",
  "gravedigger",
  "seer",
  "fox",
  "actor",
  "bodyguard",
  "guest",
  "werewolf",
  "urwolf",
  "bigBadWolf",
  "whiteWolf",
  "witch",
  "raven",
  "piper",
  "charmed",
];
/** Der stille Flötenspieler kommt vor der Jagd, der klassische ganz zuletzt. */
const orderFor = (s: GameCore): NightStep[] =>
  houseRules(s.config).piper === "classic"
    ? order
    : order
        .filter((x) => x !== "piper" && x !== "charmed")
        .flatMap((x): NightStep[] => (x === "werewolf" ? ["piper", x] : [x]));
const FIRST_NIGHT: NightStep[] = [
  "thief",
  "stolen",
  "cupid",
  "lovers",
  "wildChild",
  "wolfHound",
  "sisters",
  "judge",
];
/** Ist ein Mitglied des Rudels bereits gestorben? Dann verliert der Große böse Wolf seine Kraft. */
export const wolfHasDied = (s: GameCore) =>
  s.players.some((p) => !p.alive && isWolf(s, p));
function stepActor(s: GameCore, step: NightStep) {
  if (step === "werewolf") return pack(s)[0];
  if (
    step === "stolen" ||
    step === "lovers" ||
    step === "sisters" ||
    step === "charmed"
  )
    return undefined;
  return actor(s, step);
}
function stepPhantom(s: GameCore, step: NightStep) {
  if (step === "stolen") return !s.theft;
  if (step === "lovers") return !s.lovers;
  if (step === "sisters") return !actor(s, "sister");
  if (step === "charmed")
    return (
      !actor(s, "piper") || !alive(s).some((p) => s.charmed.includes(p.id))
    );
  const a = stepActor(s, step);
  if (!a) return true;
  if (step === "urwolf") return s.infectUsed;
  if (step === "bigBadWolf") return wolfHasDied(s);
  if (step === "fox") return !s.foxPower;
  if (step === "actor") return !s.actorCards.length;
  // Wer zum Rudel oder zu einem eigenen Paar gehört, gewinnt nicht mehr allein.
  if (step === "piper") return teamOf(s, a) !== "piper" || !uncharmed(s).length;
  return false;
}
export function getNightSchedule(s: GameCore) {
  const steals = thiefSteals(s.config);
  return orderFor(s)
    .filter((step) => {
      if (step === "stolen" && !steals) return false;
      const theft = step === "thief" || step === "stolen";
      // Mit dem Engel kommt der Diebstahl vor dem ersten Tag, nie zweimal.
      if (s.prelude) return theft && steals;
      if (theft && steals && startsWithDay(s.config)) return false;
      if (s.round !== 1 && FIRST_NIGHT.includes(step)) return false;
      if (step === "whiteWolf" && s.round % 2 !== 0) return false;
      // Vor Nacht 1 ist nur nach dem Eröffnungstag mit dem Engel jemand tot.
      if (step === "gravedigger" && s.round < 2 && !startsWithDay(s.config))
        return false;
      if (step === "werewolf") return true;
      if (step === "lovers")
        return !!s.lovers || s.config.specialRoles.includes("cupid");
      if (step === "sisters")
        return !!actor(s, "sister") || s.config.specialRoles.includes("sister");
      const role: Role =
        step === "charmed"
          ? "piper"
          : step === "stolen"
            ? "thief"
            : (step as Role);
      return (
        !!actor(s, role) || s.config.specialRoles.includes(role as SpecialRole)
      );
    })
    .map((step) => ({
      step,
      actorId: stepActor(s, step)?.id ?? null,
      phantom: stepPhantom(s, step),
      call: calls[step],
    }));
}
/**
 * Aufrufe je Nacht, bevor die Karten verteilt sind. Fehlende und tote Rollen
 * zählen mit, denn sie werden zum Schein aufgerufen: Die Zahl steht also fest.
 */
export function nightCalls(config: Config) {
  const calls = (round: number, prelude = false) =>
    getNightSchedule({
      config,
      round,
      prelude,
      players: [],
      converted: [],
      charmed: [],
      actorCards: [],
      lovers: null,
      theft: null,
      idiotRevealed: null,
      foxPower: true,
    } as unknown as GameCore).length;
  return {
    /** Diebstahl vor dem Eröffnungstag mit dem Engel. */
    prelude: thiefSteals(config) && startsWithDay(config) ? calls(0, true) : 0,
    first: calls(1),
    even: calls(2),
    odd: calls(3),
  };
}
/** Tote, von denen der Totengräber noch nichts weiß. */
export const newlyDead = (s: GameCore) =>
  s.players.filter((p) => !p.alive && !s.buried.includes(p.id));
export function nextNightStep(s: GameCore, after?: NightStep) {
  const schedule = getNightSchedule(s);
  const sequence = orderFor(s);
  return (
    schedule.find(
      (x) => !after || sequence.indexOf(x.step) > sequence.indexOf(after),
    )?.step ?? null
  );
}
export function seerInformation(s: GameCore, target: string) {
  const p = s.players.find((p) => p.id === target);
  if (!p) throw Error("Ungültiges Ziel.");
  if (s.config.seerMode === "binary")
    return isWolf(s, p) ? "Werwolf" : "kein Werwolf";
  if (s.config.seerMode === "alignment") return isEvil(s, p) ? "Böse" : "Gut";
  return (s.converted ?? []).includes(p.id)
    ? `${roleInfo[p.role].name}, inzwischen ein Werwolf`
    : roleInfo[p.role].name;
}
/** Die beiden nächsten lebenden Sitznachbarn einer Person. */
export function neighbours(s: GameCore, id: string): Player[] {
  const ring = [...alive(s)].sort((a, b) => a.seat - b.seat);
  const i = ring.findIndex((p) => p.id === id);
  if (i < 0 || ring.length < 2) return [];
  const left = ring[(i - 1 + ring.length) % ring.length];
  const right = ring[(i + 1) % ring.length];
  return left.id === right.id ? [left] : [left, right];
}
/** Der Fuchs erfährt, ob unter der Person und ihren beiden Nachbarn ein Wolf ist. */
export function foxInformation(s: GameCore, target: string) {
  const p = s.players.find((x) => x.id === target);
  if (!p) throw Error("Ungültiges Ziel.");
  return [p, ...neighbours(s, target)].some((x) => isWolf(s, x));
}
export function witchInformation(s: GameCore) {
  return {
    healAvailable: s.potions.heal,
    poisonAvailable: s.potions.poison,
    // Infiziert der Urwolf, stirbt niemand durch das Rudel.
    wolfTarget:
      s.potions.heal && !s.nightDraft.infect ? s.nightDraft.wolfTarget : null,
  };
}
/** Rächt das Rudel heute ein Wolfsjunges? Dafür muss ein normaler Wolf leben. */
export const hasBonusBite = (s: GameCore) =>
  !!actor(s, "werewolf") && (s.revenge ?? []).some((r) => r.night <= s.round);
/** Wer heute Nacht in diesem Haus schläft. Der Nachtgast ist bei sich nie da. */
export function occupants(s: GameCore, d: NightDraft, house: string) {
  const guest = d.visitTarget ? actor(s, "guest")?.id : undefined;
  return [
    ...(house === guest ? [] : [house]),
    ...(guest && d.visitTarget === house ? [guest] : []),
  ];
}
export function resolveNight(d: NightDraft, s: GameCore) {
  const deaths: Record<string, Cause[]> = {};
  const add = (id: string, cause: Cause) => {
    deaths[id] = [...(deaths[id] ?? []), cause];
  };
  let elderHit = s.elderHit;
  // Der Leibwächter schützt vor jedem Wolfsangriff. Der Dorfälteste übersteht
  // den ersten Angriff, der ihn wirklich trifft.
  const attack = (id: string | null | undefined) => {
    if (!id || d.guardTarget === id || deaths[id]) return;
    const victim = s.players.find((p) => p.id === id);
    if (victim?.role === "elder" && !elderHit) elderHit = true;
    // Als Dorfältester übersteht der Gaukler jeden Angriff dieser Nacht.
    else if (victim?.role === "actor" && s.actorRole === "elder") return;
    else add(id, "wolf_attack");
  };
  // Bisse und Gift treffen alle, die gerade in dem Haus schlafen. Schutz und
  // Zähigkeit gelten trotzdem nur für die einzelne Person.
  const strike = (house: string | null | undefined) =>
    house && occupants(s, d, house).forEach(attack);
  let converted: string | null = null;
  if (d.wolfTarget && d.infect) {
    // Angesteckt wird nur, wer dort wohnt und auch zu Hause ist.
    if (
      d.guardTarget !== d.wolfTarget &&
      occupants(s, d, d.wolfTarget).includes(d.wolfTarget)
    )
      converted = d.wolfTarget;
  } else if (!d.heal) strike(d.wolfTarget);
  strike(d.bonusTarget);
  if (d.bigWolfTarget !== d.wolfTarget) strike(d.bigWolfTarget);
  strike(d.whiteTarget);
  if (d.poisonTarget)
    occupants(s, d, d.poisonTarget).forEach((id) => add(id, "witch_poison"));
  // Gegen den Rost der letzten Nacht hilft weder Schutz noch Heiltrank.
  if (alive(s).some((p) => p.id === s.rustTarget)) add(s.rustTarget!, "rust");
  return {
    deaths,
    potions: {
      heal: s.potions.heal && !d.heal,
      poison: s.potions.poison && !d.poisonTarget,
    },
    guardPreviousTarget: d.guardTarget,
    lastHost: d.visitTarget,
    elderHit,
    ravenMark: d.ravenTarget ?? null,
    converted,
    infectUsed: s.infectUsed || !!d.infect,
  };
}
/** Brummt der Bär? Er brummt, wenn ein direkter lebender Sitznachbar ein Werwolf ist. */
export function bearGrowl(s: GameCore): boolean | null {
  const tamer = alive(s).find((p) => hasPower(s, p, "bearTamer"));
  if (!tamer) return null;
  return neighbours(s, tamer.id).some((p) => isWolf(s, p));
}
export function applyDeaths(
  s: GameCore,
  deaths: Record<string, Cause[]>,
): void {
  if (!s.resolution) throw Error("Keine offene Auflösung.");
  const res = s.resolution;
  const kill = (id: string, causes: Cause[]) => {
    const p = s.players.find((p) => p.id === id);
    if (!p) return;
    if (!p.alive) {
      if (res.deaths.includes(id) && p.deathRecord)
        p.deathRecord.causes = [
          ...new Set([...p.deathRecord.causes, ...causes]),
        ];
      return;
    }
    p.alive = false;
    p.deathRecord = { causes, phaseId: `${s.round}-${res.source}` };
    res.deaths.push(id);
    if (
      p.role === "jester" &&
      causes.includes("day_vote") &&
      teamOf(s, p) === "jester"
    )
      res.jesterWinner = id;
    // Ein getötetes Wolfsjunges rächt das Rudel in der nächsten Nacht. Ein
    // Rollentausch oder eine Korrektur des Moderators zählt nicht.
    if (p.role === "wolfCub" && res.source !== "correction")
      s.revenge = [...(s.revenge ?? []), { cub: id, night: s.round + 1 }];
    // Der Engel gewinnt nur am ersten Tag oder in der ersten Nacht.
    if (teamOf(s, p) === "angel" && res.source !== "correction")
      res.angelWinner = id;
    if (s.mayorId === id) {
      s.deadMayorId = id;
      s.mayorId = null;
    }
  };
  Object.entries(deaths).forEach(([id, causes]) => kill(id, causes));
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of [...res.deaths]) {
      const other = partner(s, id);
      if (other && s.players.find((p) => p.id === other)?.alive) {
        kill(other, ["heartbreak"]);
        changed = true;
      }
    }
  }
  // Stirbt das Vorbild des Wilden Kindes, wird es heimlich zum Werwolf.
  const child = s.players.find((p) => p.alive && p.role === "wildChild");
  if (
    child &&
    s.wildModel &&
    !s.players.find((p) => p.id === s.wildModel)?.alive &&
    !(s.converted ?? []).includes(child.id)
  ) {
    s.converted = [...(s.converted ?? []), child.id];
    s.newlyConverted = [...(s.newlyConverted ?? []), child.id];
  }
  // Reißen die Wölfe den Ritter, trifft der Rost den nächsten Wolf im Uhrzeigersinn.
  const knight = s.players.find(
    (p) =>
      deaths[p.id]?.includes("wolf_attack") &&
      !p.alive &&
      hasPower(s, p, "knight"),
  );
  if (knight) {
    const ring = pack(s).sort((a, b) => a.seat - b.seat);
    s.rustTarget =
      (houseRules(s.config).knight === "random"
        ? ring[s.luck % (ring.length || 1)]
        : (ring.find((p) => p.seat > knight.seat) ?? ring[0])
      )?.id ?? null;
  }
  res.hunters = s.players
    .filter(
      (p) =>
        res.deaths.includes(p.id) &&
        hasPower(s, p, "hunter") &&
        !s.hunterUsed.includes(p.id),
    )
    .sort((a, b) => a.seat - b.seat)
    .map((p) => p.id);
  while (
    res.hunters.length &&
    !getLegalTargets(s, "hunter", res.hunters[0]).length
  ) {
    s.hunterUsed.push(res.hunters.shift()!);
  }
}
export function startResolution(
  s: GameCore,
  source: Resolution["source"],
  deaths: Record<string, Cause[]>,
  returnPhase: Resolution["returnPhase"],
) {
  s.resolution = {
    source,
    deaths: [],
    hunters: [],
    announced: false,
    jesterWinner: null,
    angelWinner: null,
    spared: null,
    returnPhase,
  };
  s.phase = "resolution";
  applyDeaths(s, deaths);
}
export function advanceResolution(s: GameCore, choice: string | null) {
  const res = s.resolution;
  if (!res || !res.announced || !res.hunters.length)
    throw Error("Kein offener Jägerschuss.");
  const hunter = res.hunters[0];
  if (
    choice &&
    !getLegalTargets(s, "hunter", hunter).some((p) => p.id === choice)
  )
    throw Error("Dieses Ziel ist nicht zulässig.");
  s.hunterUsed.push(hunter);
  res.hunters.shift();
  if (choice) applyDeaths(s, { [choice]: ["hunter_shot"] });
}
export function evaluateVictory(
  s: GameCore,
  jesterWinner: string | null = null,
  angelWinner: string | null = null,
  /** Was als Nächstes kommt. Vor der Nacht hilft keine Abstimmung mehr. */
  next: VoteState["returnPhase"] = s.phase === "nightIntro"
    ? "nightIntro"
    : "dayDiscussion",
): Result | null {
  if (s.resolution)
    throw Error("Siegprüfung erst nach vollständiger Todesauflösung.");
  const living = alive(s);
  const winners = (team: Team) =>
    s.players.filter((p) => teamOf(s, p) === team).map((p) => p.id);
  if (jesterWinner)
    return {
      kind: "jester",
      winners: [jesterWinner],
      reason:
        "Der Jester wurde direkt durch die Tagesabstimmung gewählt. Sein Solosieg hat nach allen Todesfolgen Vorrang.",
    };
  if (angelWinner)
    return {
      kind: "angel",
      winners: [angelWinner],
      reason:
        "Der Engel ist gleich zu Beginn gestorben, genau wie er es wollte. Er gewinnt allein.",
    };
  if (!living.length)
    return {
      kind: "draw",
      winners: [],
      reason: "Nach allen Todesfolgen lebt niemand mehr.",
    };
  if (living.length === 1 && teamOf(s, living[0]) === "white")
    return {
      kind: "white",
      winners: [living[0].id],
      reason:
        "Der Weiße Werwolf hat alle überlebt, auch sein eigenes Rudel. Er gewinnt allein.",
    };
  const piper = living.find((p) => teamOf(s, p) === "piper");
  if (piper && !uncharmed(s).length)
    return {
      kind: "piper",
      winners: [piper.id],
      reason:
        "Alle anderen Überlebenden sind verzaubert. Der Flötenspieler gewinnt allein.",
    };
  if (
    pairTeam(s) &&
    s.lovers?.every((id) => living.some((p) => p.id === id)) &&
    living.length === 2
  )
    return {
      kind: "lovers",
      winners: [...s.lovers],
      reason:
        "Das eigenständige Paar-Team sind die einzigen beiden Überlebenden.",
    };
  if (
    !living.some((p) => isWolf(s, p)) &&
    !living.some((p) => teamOf(s, p) === "lovers") &&
    living.some((p) => teamOf(s, p) === "village")
  )
    return {
      kind: "village",
      // Endet die Partie schon am ersten Tag, gewinnt ein lebender Engel mit.
      winners: s.players
        .filter(
          (p) =>
            teamOf(s, p) === "village" || (p.alive && teamOf(s, p) === "angel"),
        )
        .map((p) => p.id),
      reason:
        "Keine Wölfe und kein eigenständiges Paar-Team leben mehr. Das Dorf gewinnt, einschließlich seiner verstorbenen Mitglieder.",
    };
  if (living.every((p) => teamOf(s, p) === "wolves"))
    return {
      kind: "wolves",
      winners: winners("wolves"),
      reason:
        "Alle Überlebenden gehören dem normalen Wolfteam an. Auch seine verstorbenen Mitglieder gewinnen.",
    };
  if (living.length === 1 && teamOf(s, living[0]) === "jester")
    return {
      kind: "draw",
      winners: [],
      reason:
        "Nur der neutrale Jester lebt. Überleben allein erfüllt sein Siegziel nicht.",
    };
  if (
    living.length === 2 &&
    s.lovers?.every((id) => living.some((p) => p.id === id)) &&
    !pairTeam(s) &&
    !piper
  )
    return {
      kind: "draw",
      winners: [],
      reason:
        "Nur noch das verbundene Liebespaar lebt. Keiner darf den anderen ausschalten, also endet die Partie unentschieden.",
    };
  if (s.config.wolfWin === "early" && wolvesUnstoppable(s, next))
    return {
      kind: "wolves",
      winners: winners("wolves"),
      reason:
        "Die Wölfe sind mindestens so viele wie alle anderen, und niemand kann sie noch aufhalten. Auch verstorbene Wölfe gewinnen mit.",
    };
  return null;
}
/** Nähme diese Person einen Wolf mit, wenn sie jetzt stirbt? */
const shootsNow = (s: GameCore, p: Player) =>
  hasPower(s, p, "hunter") && !s.hunterUsed.includes(p.id);
/** Oder später, sobald der Gaukler in einer Nacht die Jägerkarte spielt? */
const canShoot = (s: GameCore, p: Player, day: boolean) =>
  p.role === "actor"
    ? s.actorCards.includes("hunter") || (day && shootsNow(s, p))
    : shootsNow(s, p);
const canPoison = (s: GameCore, p: Player) =>
  p.role === "witch" && s.potions.poison;
/** Könnte ein Angriff der nächsten Nacht dank dieser Person ins Leere gehen? */
const canDefend = (s: GameCore, p: Player) =>
  p.role === "bodyguard" ||
  (p.role === "elder" && !s.elderHit) ||
  (p.role === "witch" && s.potions.heal) ||
  (p.role === "guest" && getLegalTargets(s, "guest").length > 0) ||
  (p.role === "actor" &&
    (s.actorCards.includes("bodyguard") || s.actorCards.includes("elder")));
const holdsOffice = (s: GameCore, group: Player[]) =>
  group.some((p) => p.id === s.mayorId);
const countsDouble = (s: GameCore) =>
  s.config.mayorEnabled && s.config.mayorVote === "double";
/** Stimmen einer Gruppe, mit doppelter Bürgermeisterstimme. */
const votesOf = (s: GameCore, group: Player[]) =>
  group.filter((p) => p.id !== s.idiotRevealed).length +
  (countsDouble(s) && holdsOffice(s, group) ? 1 : 0);
/** Eine einzige Person steht noch gegen das Rudel. */
function lastStandLost(
  s: GameCore,
  last: Player,
  wolves: Player[],
  day: boolean,
) {
  const own = votesOf(s, [last]);
  const pack = votesOf(s, wolves);
  // Am Tag wählen die Wölfe sie einfach ab, notfalls mit ihrem Stichentscheid.
  if (day && (pack > own || (pack === own && holdsOffice(s, wolves))))
    return wolves.length > 1 || !shootsNow(s, last);
  const mayor = last.id === s.mayorId;
  const defends =
    canDefend(s, last) &&
    !(last.role === "bodyguard" && s.guardPreviousTarget === last.id);
  if (wolves.length > 1) return !(mayor && defends && canPoison(s, last));
  if (canShoot(s, last, day) || canPoison(s, last)) return false;
  // Bei Gleichstand stirbt der Sündenbock, bevor jemand entscheidet.
  if (last.role === "scapegoat" && !countsDouble(s)) return true;
  // Das Amt dreht nur eine Wahl. Vor der Nacht kommt sie meist nicht mehr dazu.
  return !(mayor && (day || defends));
}
/**
 * Hausregel „Wölfe gewinnen vorzeitig“: Niemand kann sie noch aufhalten.
 * `tests/endgame.ts` rechnet mit allen erlaubten Zügen dagegen.
 */
export function wolvesUnstoppable(
  s: GameCore,
  next: VoteState["returnPhase"],
): boolean {
  const day = next === "dayDiscussion";
  const living = alive(s);
  const wolves = living.filter((p) => teamOf(s, p) === "wolves");
  const others = living.filter((p) => teamOf(s, p) !== "wolves");
  if (!wolves.length || !others.length) return false;
  if (s.lovers?.every((id) => living.some((p) => p.id === id)) && mixedPair(s))
    return false;
  // Der Weiße Werwolf jagt auch das Rudel, der Engel will sterben.
  if (others.some((p) => ["white", "angel"].includes(teamOf(s, p))))
    return false;
  // Ein Wolf ist vom Raben markiert oder stirbt in der nächsten Nacht am Rost.
  if (
    wolves.some((p) => (day && p.id === s.ravenMark) || p.id === s.rustTarget)
  )
    return false;
  if (others.length === 1) return lastStandLost(s, others[0], wolves, day);
  // Zu mehreren kann jede dieser Rollen noch alles drehen.
  if (
    others.some(
      (p) =>
        canShoot(s, p, day) ||
        canPoison(s, p) ||
        p.role === "raven" ||
        p.role === "knight" ||
        p.role === "piper" ||
        (p.role === "actor" && (s.actorCards.length || s.actorRole)),
    )
  )
    return false;
  const pack = votesOf(s, wolves);
  const heads = others.filter((p) => p.id !== s.idiotRevealed).length;
  if (heads > pack) return false;
  // Kommt erst die Nacht, fehlt dem Dorf danach eine Stimme, außer der Angriff
  // geht ins Leere. Dann hilft auch der Bürgermeister nicht mehr.
  if (!holdsOffice(s, others) || !(day || others.some((p) => canDefend(s, p))))
    return true;
  if (countsDouble(s)) return votesOf(s, others) <= pack;
  return heads < pack || others.some((p) => p.role === "scapegoat");
}
/** Zusätzliche Stimmen durch Raben und doppelte Bürgermeisterstimme. */
function addExtras(
  s: GameCore,
  counts: Record<string, number>,
  mayorChoice: string | null,
) {
  const v = s.vote!;
  if (
    v.kind === "day" &&
    s.config.mayorEnabled &&
    s.config.mayorVote === "double" &&
    s.mayorId &&
    mayorChoice
  )
    counts[mayorChoice] = (counts[mayorChoice] ?? 0) + 1;
  if (
    v.kind === "day" &&
    !v.runoff &&
    s.ravenMark &&
    v.candidates.includes(s.ravenMark) &&
    alive(s).some((p) => p.id === s.ravenMark)
  )
    counts[s.ravenMark] = (counts[s.ravenMark] ?? 0) + 2;
  const max = Math.max(0, ...Object.values(counts));
  const leaders = Object.keys(counts).filter((id) => counts[id] === max);
  return { counts, leaders };
}
export function resolveVote(
  ballots: Record<string, string | null>,
  s: GameCore,
) {
  const v = s.vote;
  if (!v) throw Error("Keine offene Abstimmung.");
  const allowed = voters(s);
  if (
    Object.keys(ballots).length !== allowed.length ||
    allowed.some((p) => !Object.hasOwn(ballots, p.id))
  )
    throw Error(
      "Erfasse für jede stimmberechtigte Person eine Stimme oder Enthaltung.",
    );
  const counts: Record<string, number> = {};
  for (const [voter, target] of Object.entries(ballots)) {
    if (!allowed.some((p) => p.id === voter))
      throw Error("Nur stimmberechtigte lebende Personen dürfen abstimmen.");
    if (target === null) continue;
    if (
      !getLegalTargets(
        s,
        v.kind === "mayor" ? "mayor" : "day",
        voter,
        v.candidates,
      ).some((p) => p.id === target)
    )
      throw Error("Eine Stimme ist nicht zulässig. Bitte privat korrigieren.");
    counts[target] = (counts[target] ?? 0) + 1;
  }
  return addExtras(s, counts, s.mayorId ? (ballots[s.mayorId] ?? null) : null);
}
/** Schnellzählung am Laptop: Stimmen je Kandidat statt je Person. */
export function resolveCounts(
  raw: Record<string, number>,
  mayorChoice: string | null | undefined,
  s: GameCore,
) {
  const v = s.vote;
  if (!v) throw Error("Keine offene Abstimmung.");
  const counts: Record<string, number> = {};
  let total = 0;
  for (const [id, n] of Object.entries(raw)) {
    if (!Number.isInteger(n) || n < 0) throw Error("Ungültige Stimmenzahl.");
    if (!n) continue;
    if (!v.candidates.includes(id) || !alive(s).some((p) => p.id === id))
      throw Error("Eine Stimme gilt einer Person, die nicht wählbar ist.");
    counts[id] = n;
    total += n;
  }
  if (total > voters(s).length)
    throw Error(
      `Es gibt nur ${voters(s).length} Stimmen. Bitte die Zählung prüfen.`,
    );
  if (
    mayorChoice &&
    (v.kind !== "day" ||
      !s.mayorId ||
      !getLegalTargets(s, "day", s.mayorId, v.candidates).some(
        (p) => p.id === mayorChoice,
      ))
  )
    throw Error("Die Bürgermeisterstimme ist nicht zulässig.");
  return addExtras(s, counts, mayorChoice ?? null);
}
/** Nummer des laufenden Tages. */
export const dayNumber = (s: GameCore) =>
  Math.max(1, s.round + (startsWithDay(s.config) ? 1 : 0));
export function toPublicView(s: GameCore) {
  return {
    phase: s.phase,
    round: s.round,
    // Mit dem Engel gibt es vor der ersten Nacht schon einen Tag.
    day: dayNumber(s),
    nightCall: s.nightStep ? calls[s.nightStep] : null,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      alive: p.alive,
      mayor: p.id === s.mayorId,
      ...(p.id === s.idiotRevealed
        ? { silenced: true, revealedRole: roleInfo[p.role].name }
        : {}),
      ...(!p.alive && s.config.revealRoleOnDeath
        ? { revealedRole: roleInfo[p.role].name }
        : {}),
    })),
    deaths:
      s.resolution?.deaths.map((id) => {
        const p = s.players.find((p) => p.id === id)!;
        return {
          name: p.name,
          ...(s.config.revealRoleOnDeath
            ? { revealedRole: roleInfo[p.role].name }
            : {}),
        };
      }) ?? [],
    timer: { ...s.timer, enabled: s.config.discussionSeconds > 0 },
    lastVote: s.lastVote.map((x) => ({ ...x })),
    morning: {
      bearGrowl: s.bearGrowl === true,
      ravenMark: s.ravenMark
        ? (s.players.find((p) => p.id === s.ravenMark && p.alive)?.name ?? null)
        : null,
      spared: s.resolution?.spared
        ? s.players.find((p) => p.id === s.resolution!.spared)!.name
        : null,
    },
  };
}
export type PublicView = ReturnType<typeof toPublicView>;
