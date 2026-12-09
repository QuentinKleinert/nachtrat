import type {
  GameCore,
  Player,
  Team,
  NightStep,
  NightDraft,
  Cause,
  Result,
  Resolution,
} from "./types";
import { WOLF_ROLES } from "./types";
import { roleInfo, calls } from "../content/roles";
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
        : "village";
export function pairTeam(s: GameCore): boolean {
  return (
    !!s.lovers &&
    s.config.cupidMode === "mixed" &&
    baseTeam(
      s,
      s.players.find((p) => p.id === s.lovers![0])!,
    ) !==
      baseTeam(
        s,
        s.players.find((p) => p.id === s.lovers![1])!,
      )
  );
}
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
    if (action === "werewolf" || action === "bigBadWolf")
      return !isWolf(s, p) && !pack(s).some((w) => partner(s, w.id) === p.id);
    if (action === "whiteWolf") return isWolf(s, p) && p.id !== a;
    if (
      action === "seer" ||
      action === "raven" ||
      action === "fox" ||
      action === "wildChild"
    )
      return p.id !== a;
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
  "cupid",
  "lovers",
  "wildChild",
  "sisters",
  "seer",
  "fox",
  "bodyguard",
  "werewolf",
  "urwolf",
  "bigBadWolf",
  "whiteWolf",
  "witch",
  "raven",
];
const FIRST_NIGHT: NightStep[] = [
  "thief",
  "cupid",
  "lovers",
  "wildChild",
  "sisters",
];
/** Ist ein Mitglied des Rudels bereits gestorben? Dann verliert der Große böse Wolf seine Kraft. */
export const wolfHasDied = (s: GameCore) =>
  s.players.some((p) => !p.alive && isWolf(s, p));
function stepActor(s: GameCore, step: NightStep) {
  if (step === "werewolf") return pack(s)[0];
  if (step === "lovers" || step === "sisters") return undefined;
  return actor(s, step);
}
function stepPhantom(s: GameCore, step: NightStep) {
  if (step === "lovers") return !s.lovers;
  if (step === "sisters") return !actor(s, "sister");
  const a = stepActor(s, step);
  if (!a) return true;
  if (step === "urwolf") return s.infectUsed;
  if (step === "bigBadWolf") return wolfHasDied(s);
  if (step === "fox") return !s.foxPower;
  return false;
}
export function getNightSchedule(s: GameCore) {
  return order
    .filter((step) => {
      if (s.round !== 1 && FIRST_NIGHT.includes(step)) return false;
      if (step === "whiteWolf" && s.round % 2 !== 0) return false;
      if (step === "werewolf") return true;
      if (step === "lovers")
        return !!s.lovers || s.config.specialRoles.includes("cupid");
      if (step === "sisters")
        return !!actor(s, "sister") || s.config.specialRoles.includes("sister");
      return !!actor(s, step) || s.config.specialRoles.includes(step);
    })
    .map((step) => ({
      step,
      actorId: stepActor(s, step)?.id ?? null,
      phantom: stepPhantom(s, step),
      call: calls[step],
    }));
}
export function nextNightStep(s: GameCore, after?: NightStep) {
  const schedule = getNightSchedule(s);
  return (
    schedule.find((x) => !after || order.indexOf(x.step) > order.indexOf(after))
      ?.step ?? null
  );
}
export function seerInformation(s: GameCore, target: string) {
  const p = s.players.find((p) => p.id === target);
  if (!p) throw Error("Ungültiges Ziel.");
  if (s.config.seerMode === "binary")
    return isWolf(s, p) ? "Werwolf" : "kein Werwolf";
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
    else add(id, "wolf_attack");
  };
  let converted: string | null = null;
  if (d.wolfTarget && d.infect) {
    if (d.guardTarget !== d.wolfTarget) converted = d.wolfTarget;
  } else if (!d.heal) attack(d.wolfTarget);
  if (d.bigWolfTarget !== d.wolfTarget) attack(d.bigWolfTarget);
  attack(d.whiteTarget);
  if (d.poisonTarget) add(d.poisonTarget, "witch_poison");
  return {
    deaths,
    potions: {
      heal: s.potions.heal && !d.heal,
      poison: s.potions.poison && !d.poisonTarget,
    },
    guardPreviousTarget: d.guardTarget,
    elderHit,
    ravenMark: d.ravenTarget ?? null,
    converted,
    infectUsed: s.infectUsed || !!d.infect,
  };
}
/** Brummt der Bär? Er brummt, wenn ein direkter lebender Sitznachbar ein Werwolf ist. */
export function bearGrowl(s: GameCore): boolean | null {
  const tamer = s.players.find((p) => p.alive && p.role === "bearTamer");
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
  res.hunters = s.players
    .filter(
      (p) =>
        res.deaths.includes(p.id) &&
        p.role === "hunter" &&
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
      winners: winners("village"),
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
    !pairTeam(s)
  )
    return {
      kind: "draw",
      winners: [],
      reason:
        "Nur noch das verbundene Liebespaar lebt. Keiner darf den anderen ausschalten, also endet die Partie unentschieden.",
    };
  if (s.config.wolfWin === "early" && wolvesUnstoppable(s))
    return {
      kind: "wolves",
      winners: winners("wolves"),
      reason:
        "Die Wölfe sind mindestens so viele wie der Rest des Dorfes, und keine lebende Rolle kann das noch drehen. Auch verstorbene Wölfe gewinnen mit.",
    };
  return null;
}
/**
 * Hausregel „Wölfe gewinnen vorzeitig“: Das Dorf kann keinen Wolf mehr
 * entfernen. Weder per Abstimmung noch durch Gift, Jägerschuss oder Raben.
 */
export function wolvesUnstoppable(s: GameCore): boolean {
  const living = alive(s);
  const wolves = living.filter((p) => teamOf(s, p) === "wolves");
  const others = living.filter((p) => teamOf(s, p) !== "wolves");
  if (!wolves.length || !others.length) return false;
  const pair = s.lovers?.map((id) => s.players.find((p) => p.id === id)!);
  if (
    pair?.every((p) => p.alive) &&
    baseTeam(s, pair[0]) !== baseTeam(s, pair[1])
  )
    return false;
  if (others.some((p) => p.role === "witch" && s.potions.poison)) return false;
  if (others.some((p) => p.role === "hunter" && !s.hunterUsed.includes(p.id)))
    return false;
  if (others.some((p) => p.role === "raven")) return false;
  // Der Weiße Werwolf jagt auch das Rudel; mit ihm ist nichts entschieden.
  if (others.some((p) => p.role === "whiteWolf")) return false;
  const double = s.config.mayorEnabled && s.config.mayorVote === "double";
  const power = (group: Player[]) =>
    group.filter((p) => p.id !== s.idiotRevealed).length +
    (double && group.some((p) => p.id === s.mayorId) ? 1 : 0);
  const village = power(others),
    pack = power(wolves);
  if (village > pack) return false;
  if (village === pack && !double && others.some((p) => p.id === s.mayorId))
    return false;
  return true;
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
export function toPublicView(s: GameCore) {
  return {
    phase: s.phase,
    round: s.round,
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
