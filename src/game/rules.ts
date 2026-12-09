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
import { roleInfo, calls } from "../content/roles";
export const alive = (s: GameCore) => s.players.filter((p) => p.alive);
export const baseTeam = (p: Player): Team =>
  p.role === "werewolf" ? "wolves" : p.role === "jester" ? "jester" : "village";
export function pairTeam(s: GameCore): boolean {
  return (
    !!s.lovers &&
    s.config.cupidMode === "mixed" &&
    baseTeam(s.players.find((p) => p.id === s.lovers![0])!) !==
      baseTeam(s.players.find((p) => p.id === s.lovers![1])!)
  );
}
export function teamOf(s: GameCore, p: Player): Team {
  return pairTeam(s) && s.lovers?.includes(p.id) ? "lovers" : baseTeam(p);
}
export function partner(s: GameCore, id: string) {
  return s.lovers?.includes(id)
    ? (s.lovers.find((x) => x !== id) ?? null)
    : null;
}
export function actor(s: GameCore, role: string) {
  return s.players.find((p) => p.alive && p.role === role);
}
export type TargetAction =
  | "seer"
  | "bodyguard"
  | "werewolf"
  | "witch"
  | "hunter"
  | "day"
  | "mayor"
  | "cupid"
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
    if (action === "werewolf")
      return (
        p.role !== "werewolf" &&
        !alive(s).some(
          (w) => w.role === "werewolf" && partner(s, w.id) === p.id,
        )
      );
    if (action === "seer") return p.id !== a;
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
  "seer",
  "bodyguard",
  "werewolf",
  "witch",
];
export function getNightSchedule(s: GameCore) {
  return order
    .filter((step) => {
      if (s.round !== 1 && ["thief", "cupid", "lovers"].includes(step))
        return false;
      if (step === "werewolf") return true;
      if (step === "lovers")
        return (
          !!s.lovers ||
          s.config.specialRoles.includes("cupid")
        );
      return (
        !!actor(s, step) ||
        s.config.specialRoles.includes(step)
      );
    })
    .map((step) => ({
      step,
      actorId: step === "lovers" ? null : (actor(s, step)?.id ?? null),
      phantom: step === "lovers" ? !s.lovers : !actor(s, step),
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
  return s.config.seerMode === "binary"
    ? p.role === "werewolf"
      ? "Werwolf"
      : "kein Werwolf"
    : roleInfo[p.role].name;
}
export function witchInformation(s: GameCore) {
  return {
    healAvailable: s.potions.heal,
    poisonAvailable: s.potions.poison,
    wolfTarget: s.potions.heal ? s.nightDraft.wolfTarget : null,
  };
}
export function resolveNight(d: NightDraft, s: GameCore) {
  const deaths: Record<string, Cause[]> = {};
  const add = (id: string, cause: Cause) => {
    deaths[id] = [...(deaths[id] ?? []), cause];
  };
  if (d.wolfTarget && d.guardTarget !== d.wolfTarget && !d.heal)
    add(d.wolfTarget, "wolf_attack");
  if (d.poisonTarget) add(d.poisonTarget, "witch_poison");
  return {
    deaths,
    potions: {
      heal: s.potions.heal && !d.heal,
      poison: s.potions.poison && !d.poisonTarget,
    },
    guardPreviousTarget: d.guardTarget,
  };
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
    !living.some((p) => p.role === "werewolf") &&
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
  return null;
}
export function resolveVote(
  ballots: Record<string, string | null>,
  s: GameCore,
) {
  const v = s.vote;
  if (!v) throw Error("Keine offene Abstimmung.");
  if (
    Object.keys(ballots).length !== alive(s).length ||
    alive(s).some((p) => !Object.hasOwn(ballots, p.id))
  )
    throw Error("Erfasse für jede lebende Person eine Stimme oder Enthaltung.");
  const counts: Record<string, number> = {};
  for (const [voter, target] of Object.entries(ballots)) {
    if (!alive(s).some((p) => p.id === voter))
      throw Error("Nur lebende Personen dürfen abstimmen.");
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
  const max = Math.max(0, ...Object.values(counts));
  const leaders = Object.keys(counts).filter((id) => counts[id] === max);
  return { counts, leaders };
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
    timer: { ...s.timer },
    lastVote: s.lastVote.map((x) => ({ ...x })),
  };
}
export type PublicView = ReturnType<typeof toPublicView>;
