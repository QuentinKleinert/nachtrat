import { randomUUID, randomInt, createHash } from "node:crypto";
import { z } from "zod";
import { createGame, reduceCommand } from "../src/game/reducer";
import {
  defaultConfig,
  onlineSpecials,
  validateSetup,
} from "../src/game/setup";
import {
  alive,
  getNightSchedule,
  getLegalTargets,
  partner,
  pairTeam,
  seerInformation,
  voters,
  witchInformation,
  isWolf,
  foxInformation,
} from "../src/game/rules";
import type { Action, NightStep, Phase } from "../src/game/types";
import { ENGINE_VERSION, RULESET_VERSION, fail } from "./types";
import type {
  Room,
  Settings,
  Member,
  PlayState,
  WindowState,
  Task,
  Choice,
  Envelope,
} from "./types";

export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const code = () =>
  Array.from(
    { length: 6 },
    () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[randomInt(30)],
  ).join("");
export const normalizeCode = (s: string) => s.replace(/\s/g, "").toUpperCase();
export const nameSchema = z.string().trim().min(1).max(24);
/** Mindestdauer eines Nachtschritts ohne Zeitlimit, zufällig je Schritt. */
export const RELAXED_STEP_MS: [number, number] = [8000, 15000];
/** Bedenkzeit, nachdem alle abgestimmt haben. Änderungen starten sie neu. */
export const VOTE_GRACE_MS = 5000;
/** Ab dann darf die Organisation ohne Fehlende weitermachen. */
export const SKIP_AFTER_MS = 10000;
/** Nachts ohne Zeitlimit: Die Organisation sieht nicht, wer fehlt. */
export const NIGHT_SKIP_AFTER_MS = 30000;
export const settingsSchema = z
  .object({
    mode: z.enum(["auto", "moderated"]),
    // Ältere Räume kennen die folgenden Einstellungen noch nicht.
    pace: z.enum(["relaxed", "timed"]).default("relaxed"),
    nightSeconds: z.number().int().min(15).max(90),
    voteSeconds: z.number().int().min(30).max(180),
    wolfCount: z.number().int().min(1).max(8),
    specialRoles: z
      .array(
        z.enum(
          onlineSpecials as [
            (typeof onlineSpecials)[number],
            ...(typeof onlineSpecials)[number][],
          ],
        ),
      )
      .max(onlineSpecials.length),
    omitOneSpecial: z.boolean(),
    seerMode: z.enum(["exact", "binary"]),
    cupidMode: z.enum(["mixed", "linked"]),
    revealRoleOnDeath: z.boolean(),
    mayorEnabled: z.boolean(),
    mayorVote: z.enum(["tiebreak", "double"]).default("tiebreak"),
    wolfWin: z.enum(["last", "early"]).default("last"),
    cupidSelf: z.boolean().default(true),
    discussionSeconds: z
      .number()
      .int()
      .min(0)
      .max(600)
      .refine((x) => x === 0 || x >= 60, "Mindestens eine Minute."),
  })
  .strict();
/** Bringt Räume aus älteren Versionen auf den aktuellen Stand. */
export function normalizeRoom(r: Room): Room {
  r.settings = settingsSchema.parse({ ...defaultSettings(), ...r.settings });
  const w = r.play?.window;
  if (w) {
    w.limit ??= w.deadlineAt !== null || w.remainingMs > 0;
    w.earliestAt ??= null;
    w.closingAt ??= null;
  }
  return r;
}
const choiceSchema = z
  .object({
    target: z.string().uuid().nullable().optional(),
    secondTarget: z.string().uuid().nullable().optional(),
    reserveIndex: z.number().int().min(0).max(1).nullable().optional(),
    heal: z.boolean().optional(),
    poisonTarget: z.string().uuid().nullable().optional(),
    infect: z.boolean().optional(),
  })
  .strict();
export const defaultSettings = (): Settings => {
  const c = defaultConfig();
  return settingsSchema.parse({
    ...Object.fromEntries(
      Object.entries(c).filter(
        ([key]) => !["names", "moderator", "moderatorPin"].includes(key),
      ),
    ),
    mode: "auto",
    pace: "relaxed",
    nightSeconds: 45,
    voteSeconds: 90,
  });
};
export function member(
  authId: string,
  name: string,
  now: number,
  spectator = false,
): Member {
  return {
    id: randomUUID(),
    authId,
    name: nameSchema.parse(name),
    // Ein Tischgerät spielt nicht mit und muss nicht bereit melden.
    ready: spectator,
    ...(spectator ? { spectator: true } : {}),
    seat: 0,
    lastSeen: now,
    sessionVersion: 1,
    recoveryHash: null,
    playerId: null,
  };
}
export function createRoom(
  authId: string,
  name: string,
  now: number,
  spectator = false,
): Room {
  const m = member(authId, name, now, spectator);
  return {
    id: randomUUID(),
    code: code(),
    hostId: m.id,
    moderatorId: null,
    deputyId: null,
    settings: defaultSettings(),
    members: [m],
    play: null,
    createdAt: now,
    activityAt: now,
  };
}
export function identify(r: Room, authId: string): Member {
  return (
    r.members.find((m) => m.authId === authId) ??
    fail("FORBIDDEN", "Dieser Zugang gehört nicht zu diesem Raum.", 403)
  );
}
export function organizer(r: Room, m: Member) {
  return [r.hostId, r.deputyId].includes(m.id);
}
export function moderator(r: Room, m: Member) {
  return r.settings.mode === "moderated" && r.moderatorId === m.id;
}
const mustOrganize = (r: Room, m: Member) => {
  if (!organizer(r, m))
    fail("FORBIDDEN", "Nur die Organisation kann das ausführen.", 403);
};
const mustModerate = (r: Room, m: Member) => {
  if (!moderator(r, m))
    fail(
      "FORBIDDEN",
      "Diese Funktion ist nur für die Spielleitung verfügbar.",
      403,
    );
};
export function joinRoom(
  r: Room,
  authId: string,
  name: string,
  now: number,
  spectator = false,
) {
  const existing = r.members.find((m) => m.authId === authId);
  if (existing) return existing;
  if (r.play)
    fail(
      "STARTED",
      "Diese Partie läuft bereits. Nutze deinen bestehenden Zugang oder Wiederherstellungscode.",
    );
  if (r.members.length >= 20) fail("FULL", "Dieser Raum ist voll.");
  const m = member(authId, name, now, spectator);
  if (
    r.members.some(
      (x) => x.name.toLocaleLowerCase("de") === m.name.toLocaleLowerCase("de"),
    )
  )
    fail(
      "NAME",
      "Dieser Name ist schon vergeben. Ergänze einen eindeutigen Zusatz.",
    );
  m.seat = r.members.length;
  r.members.push(m);
  r.activityAt = now;
  return m;
}
export function schedule(r: Room): NightStep[] {
  return getNightSchedule(r.play!.game).map((item) => item.step);
}
function engine(p: PlayState, a: Action) {
  p.game = reduceCommand(p.game, {
    ...a,
    actionId: randomUUID(),
    revision: p.game.revision,
  });
  p.game.undoHistory = [];
  p.game.processedActionIds = p.game.processedActionIds.slice(-100);
}
function windowFor(
  r: Room,
  now: number,
  phase: Phase,
  step: NightStep | null = null,
): WindowState {
  // Rollenkarte, Jägerschuss, Stichentscheid und Nachfolge haben nie ein
  // Zeitlimit. Nacht und Abstimmung nur im Modus „Mit Zeitlimit“.
  const timed = r.settings.pace === "timed";
  const seconds =
    phase === "night"
      ? timed
        ? r.settings.nightSeconds
        : 0
      : phase === "dayDiscussion"
        ? r.settings.discussionSeconds
        : ["dayVote", "mayorElection"].includes(phase)
          ? timed
            ? r.settings.voteSeconds
            : 0
          : 0;
  const [lo, hi] = RELAXED_STEP_MS;
  return {
    id: randomUUID(),
    phase,
    step,
    startedAt: now,
    deadlineAt: seconds ? now + seconds * 1000 : null,
    remainingMs: seconds * 1000,
    limit: seconds > 0,
    earliestAt:
      phase === "night" && !seconds ? now + lo + randomInt(hi - lo + 1) : null,
    closingAt: null,
    paused: null,
    ready: [],
    actions: {},
  };
}
function checkpoint(p: PlayState) {
  const { history, ...rest } = p;
  p.history = [...history, structuredClone(rest)].slice(-60);
}
function setWindow(
  r: Room,
  now: number,
  phase: Phase,
  step: NightStep | null = null,
) {
  r.play!.window = windowFor(r, now, phase, step);
}
function sync(r: Room, now: number) {
  notifyConversions(r);
  const p = r.play!,
    g = p.game;
  if (g.phase === "resolution") {
    if (!g.resolution!.announced) engine(p, { type: "ANNOUNCE" });
    if (!p.game.resolution!.hunters.length)
      engine(p, { type: "FINISH_RESOLUTION" });
  }
  if (p.game.phase === "nightIntro" && r.settings.mode === "auto") {
    startNight(r, now);
    return;
  }
  setWindow(r, now, p.game.phase, p.game.nightStep);
}
function startNight(r: Room, now: number) {
  const p = r.play!;
  engine(p, { type: "BEGIN_NIGHT" });
  const step = schedule(r)[0];
  p.game.phase = "night";
  p.game.nightStep = step;
  setWindow(r, now, "night", step);
}
export function taskFor(r: Room, m: Member): Task | null {
  const p = r.play;
  if (!p || !m.playerId) return null;
  const g = p.game,
    w = p.window,
    a = g.players.find((x) => x.id === m.playerId)!;
  const targets = (
    kind: Parameters<typeof getLegalTargets>[1],
    candidates?: string[],
  ) =>
    getLegalTargets(g, kind, a.id, candidates).map((x) => ({
      id: x.id,
      name: x.name,
    }));
  if (w.phase === "deal") return { kind: "ack", targets: [] };
  if (w.phase === "resolution" && g.resolution?.hunters[0] === a.id)
    return { kind: "hunter", targets: targets("hunter") };
  if (w.phase === "succession" && g.deadMayorId === a.id)
    return { kind: "successor", targets: targets("successor") };
  if (!a.alive) return null;
  if (w.phase === "mayorDecision" && g.mayorId === a.id)
    return {
      kind: "mayorDecision",
      targets: targets("mayorDecision", g.vote!.leaders),
    };
  if (["dayVote", "mayorElection"].includes(w.phase)) {
    if (a.id === g.idiotRevealed) return null;
    return {
      kind: "vote",
      targets: targets(
        g.vote!.kind === "mayor" ? "mayor" : "day",
        g.vote!.candidates,
      ),
    };
  }
  if (w.phase !== "night") return null;
  if (w.step === "lovers")
    return g.lovers?.includes(a.id) ? { kind: "lovers", targets: [] } : null;
  if (w.step === "sisters")
    return a.role === "sister" ? { kind: "sisters", targets: [] } : null;
  if (w.step === "werewolf")
    // Das ganze Rudel erwacht, auch Infizierte und das verwandelte Wilde Kind.
    return isWolf(g, a)
      ? {
          kind: "werewolf",
          targets: alive(g)
            .filter((x) => !isWolf(g, x) && x.id !== partner(g, a.id))
            .map((x) => ({ id: x.id, name: x.name })),
        }
      : null;
  if (a.role !== w.step) return null;
  // Verbrauchte oder verlorene Fähigkeiten: Der Aufruf bleibt, die Aufgabe nicht.
  if (getNightSchedule(g).find((x) => x.step === w.step)?.phantom) return null;
  switch (w.step) {
    case "thief":
      return { kind: "thief", targets: [], reserve: g.reserveCards };
    case "witch":
      return {
        kind: "witch",
        targets: targets("witch"),
        ...witchInformation(g),
      };
    case "urwolf": {
      const victim = g.players.find((x) => x.id === g.nightDraft.wolfTarget);
      return {
        kind: "urwolf",
        targets: victim ? [{ id: victim.id, name: victim.name }] : [],
        wolfTarget: victim?.id ?? null,
      };
    }
    case "seer":
    case "bodyguard":
    case "cupid":
    case "raven":
    case "fox":
    case "bigBadWolf":
    case "whiteWolf":
    case "wildChild":
      return { kind: w.step, targets: targets(w.step) };
    default:
      return null;
  }
}
function required(r: Room) {
  const p = r.play!,
    w = p.window;
  const needs = r.members.filter((m) => taskFor(r, m));
  const missingAction = needs.filter((m) => !w.actions[m.id]?.confirmed);
  const missingReady =
    w.phase === "night" && r.settings.mode === "auto"
      ? r.members.filter(
          (m) =>
            p.game.players.some((x) => x.id === m.playerId && x.alive) &&
            !w.ready.includes(m.id),
        )
      : [];
  return { missingAction, missingReady };
}
const livingWolves = (r: Room) =>
  r.members.filter((m) =>
    r.play!.game.players.some(
      (x) => x.id === m.playerId && x.alive && isWolf(r.play!.game, x),
    ),
  );
/** Alle nötigen Bestätigungen liegen vor, und das Rudel ist sich einig. */
export function complete(r: Room) {
  const { missingAction, missingReady } = required(r);
  if (missingAction.length || missingReady.length) return false;
  const w = r.play!.window;
  if (w.phase === "night" && w.step === "werewolf") {
    const picks = new Set(
      livingWolves(r).map((m) => w.actions[m.id]?.choice.target ?? null),
    );
    if (picks.size > 1) return false;
  }
  return true;
}
/** Darf die Organisation jetzt ohne die Fehlenden weitermachen? */
export function canSkip(r: Room, now: number) {
  const w = r.play?.window;
  if (!w || !CLOSABLE.includes(w.phase)) return false;
  if (w.paused === "incomplete") return true;
  if (w.paused || w.limit) return false;
  // Nachts darf der Knopf nichts über den Stand der Rollen verraten.
  if (w.phase === "night")
    return (
      r.settings.mode === "auto" && now - w.startedAt >= NIGHT_SKIP_AFTER_MS
    );
  return !complete(r) && now - w.startedAt >= SKIP_AFTER_MS;
}
const CLOSABLE: Phase[] = [
  "deal",
  "night",
  "dayVote",
  "mayorElection",
  "resolution",
  "mayorDecision",
  "succession",
];
export function validateChoice(t: Task, c: Choice) {
  const allowed = (v: string | null | undefined) =>
    !v || t.targets.some((x) => x.id === v);
  const fields: Record<Task["kind"], string[]> = {
    ack: [],
    lovers: [],
    thief: ["reserveIndex"],
    cupid: ["target", "secondTarget"],
    seer: ["target"],
    bodyguard: ["target"],
    werewolf: ["target"],
    witch: ["heal", "poisonTarget"],
    raven: ["target"],
    sisters: [],
    urwolf: ["infect"],
    fox: ["target"],
    bigBadWolf: ["target"],
    whiteWolf: ["target"],
    wildChild: ["target"],
    // Gibt es bisher nur in der Laptop-Version.
    wolfHound: [],
    judge: [],
    actor: [],
    piper: [],
    charmed: [],
    stolen: [],
    guest: [],
    gravedigger: [],
    vote: ["target"],
    hunter: ["target"],
    mayorDecision: ["target"],
    successor: ["target"],
  };
  if (Object.keys(c).some((k) => !fields[t.kind].includes(k)))
    fail("CHOICE", "Diese Angaben passen nicht zu deiner Aktion.");
  if (
    !allowed(c.target) ||
    !allowed(c.secondTarget) ||
    !allowed(c.poisonTarget)
  )
    fail("TARGET", "Dieses Ziel ist für dich nicht zulässig.");
  if (
    t.kind === "cupid" &&
    (!c.target || !c.secondTarget || c.target === c.secondTarget)
  )
    fail("TARGET", "Wähle zwei verschiedene Personen.");
  if (
    t.kind === "thief" &&
    c.reserveIndex != null &&
    !t.reserve?.[c.reserveIndex]
  )
    fail("TARGET", "Diese Reservekarte ist nicht verfügbar.");
  if (c.heal && (!t.healAvailable || !t.wolfTarget))
    fail("POTION", "Heilung ist jetzt nicht möglich.");
  if (c.poisonTarget && !t.poisonAvailable)
    fail("POTION", "Der Gifttrank ist verbraucht.");
  if (c.infect && !t.wolfTarget)
    fail("TARGET", "Ohne Opfer des Rudels gibt es nichts zu infizieren.");
}
function closeWindow(r: Room, now: number, defaults: boolean) {
  const p = r.play!,
    w = p.window,
    g = p.game,
    missing = required(r);
  if (
    !defaults &&
    (missing.missingAction.length || missing.missingReady.length)
  )
    fail(
      "INCOMPLETE",
      "Es fehlen noch Bestätigungen. Warte kurz oder schließe bewusst ohne die Fehlenden ab.",
    );
  checkpoint(p);
  const choice = (m: Member | undefined) =>
    m ? w.actions[m.id]?.choice : undefined;
  const roleMember = (role: string) =>
    r.members.find((m) =>
      g.players.some((x) => x.id === m.playerId && x.alive && x.role === role),
    );
  if (w.phase === "deal") {
    for (let i = 0; i < g.players.length; i++) engine(p, { type: "ACK_ROLE" });
    sync(r, now);
    return;
  }
  if (w.phase === "night") {
    const step = w.step!;
    let c = choice(roleMember(step));
    if (step === "werewolf") {
      // Es zählt die Mehrheit der bestätigten Wölfe. Gleichstand: kein Angriff.
      const tally = new Map<string | null, number>();
      for (const m of livingWolves(r))
        if (w.actions[m.id]?.confirmed) {
          const t = choice(m)?.target ?? null;
          tally.set(t, (tally.get(t) ?? 0) + 1);
        }
      const best = Math.max(0, ...tally.values());
      const leaders = [...tally].filter(([, n]) => n === best);
      const target = leaders.length === 1 ? leaders[0][0] : null;
      c = {
        target:
          target && getLegalTargets(g, "werewolf").some((x) => x.id === target)
            ? target
            : null,
      };
    }
    if (step === "cupid" && roleMember("cupid") && !c) {
      const ids = alive(g).map((x) => x.id);
      const first = ids.splice(randomInt(ids.length), 1)[0];
      c = { target: first, secondTarget: ids[randomInt(ids.length)] };
    }
    if (step === "wildChild" && roleMember("wildChild") && !c) {
      // Ohne Wahl bestimmt der Zufall ein Vorbild, wie bei Amor.
      const ids = getLegalTargets(g, "wildChild").map((x) => x.id);
      c = ids.length ? { target: ids[randomInt(ids.length)] } : {};
    }
    const foxFound =
      step === "fox" && c?.target ? foxInformation(g, c.target) : null;
    {
      p.game.phase = "night";
      p.game.nightStep = step;
      engine(p, { type: "NIGHT_ACTION", step, ...c });
      if (step === "seer" && c?.target) {
        const m = roleMember("seer")!;
        (p.hints[m.id] ??= []).push({
          round: g.round,
          text: `${g.players.find((x) => x.id === c.target)!.name}: ${seerInformation(g, c.target)}`,
        });
      }
      if (step === "fox" && c?.target && foxFound !== null) {
        const m = roleMember("fox")!;
        (p.hints[m.id] ??= []).push({
          round: g.round,
          text: `${g.players.find((x) => x.id === c.target)!.name} und Nachbarn: ${
            foxFound
              ? "Hier ist mindestens ein Werwolf."
              : "Kein Werwolf. Deine Spürnase ist verloren."
          }`,
        });
      }
    }
    const next = schedule(r)[schedule(r).indexOf(step) + 1];
    p.game.nightStep = next ?? null;
    p.game.phase = next ? "night" : "nightReview";
    if (next) setWindow(r, now, "night", next);
    else if (r.settings.mode === "auto") {
      confirmNight(r);
      sync(r, now);
    } else setWindow(r, now, "nightReview");
    return;
  }
  if (w.phase === "nightReview") {
    confirmNight(r);
    sync(r, now);
    return;
  }
  if (["dayVote", "mayorElection"].includes(w.phase)) {
    const ballots = Object.fromEntries(
      voters(g).map((x) => [
        x.id,
        choice(r.members.find((m) => m.playerId === x.id))?.target ?? null,
      ]),
    );
    engine(p, { type: "SUBMIT_VOTES", ballots });
    sync(r, now);
    return;
  }
  const tasks = r.members
    .map((m) => ({ m, t: taskFor(r, m) }))
    .filter((x) => x.t);
  const c = choice(tasks[0]?.m);
  if (w.phase === "resolution")
    engine(p, { type: "HUNTER", target: c?.target ?? null });
  else if (w.phase === "mayorDecision")
    engine(p, { type: "MAYOR_DECISION", target: c?.target ?? null });
  else if (w.phase === "succession")
    engine(p, { type: "SUCCESSOR", target: c?.target ?? null });
  else
    fail(
      "PHASE",
      "Diese Phase wird ausdrücklich durch die Spielleitung gestartet.",
    );
  sync(r, now);
}
const CONVERTED = {
  wildChild:
    "Dein Vorbild ist gestorben. Du bist jetzt ein Werwolf und erwachst ab der nächsten Nacht mit dem Rudel.",
  infected:
    "Der Urwolf hat dich infiziert. Du bist jetzt ein Werwolf, behältst deine Fähigkeit und erwachst ab der nächsten Nacht mit dem Rudel.",
};
/** Wer zum Rudel gewechselt ist, erfährt es privat und genau einmal. */
function notifyConversions(r: Room) {
  const p = r.play!;
  for (const id of p.game.converted ?? []) {
    const m = r.members.find((x) => x.playerId === id);
    const player = p.game.players.find((x) => x.id === id);
    if (!m || !player) continue;
    const text =
      player.role === "wildChild" ? CONVERTED.wildChild : CONVERTED.infected;
    const hints = (p.hints[m.id] ??= []);
    if (!hints.some((h) => h.text === text))
      hints.push({ round: p.game.round, text });
  }
}
function confirmNight(r: Room) {
  const p = r.play!,
    before = p.game.elderHit;
  engine(p, { type: "CONFIRM_NIGHT" });
  if (!before && p.game.elderHit) {
    const elder = r.members.find((m) =>
      p.game.players.some((x) => x.id === m.playerId && x.role === "elder"),
    );
    if (elder)
      (p.hints[elder.id] ??= []).push({
        round: p.game.round,
        text: "Die Wölfe haben dich angegriffen. Du hast überlebt, dein Extraleben ist jetzt verbraucht.",
      });
  }
}
export function pause(
  r: Room,
  now: number,
  reason: NonNullable<WindowState["paused"]>,
) {
  const w = r.play!.window;
  if (w.paused) return;
  w.remainingMs = w.deadlineAt === null ? 0 : Math.max(0, w.deadlineAt - now);
  w.deadlineAt = null;
  w.paused = reason;
}
export function advanceIfDue(r: Room, now: number) {
  const p = r.play;
  if (!p || p.window.phase === "gameOver") return false;
  if (
    p.engineVersion !== ENGINE_VERSION ||
    p.rulesetVersion !== RULESET_VERSION
  ) {
    if (p.window.paused === "version") return false;
    pause(r, now, "version");
    return true;
  }
  if (
    r.settings.mode === "moderated" &&
    now - (r.members.find((m) => m.id === r.moderatorId)?.lastSeen ?? 0) > 15000
  ) {
    if (!p.window.paused) {
      pause(r, now, "moderator");
      return true;
    }
    return false;
  }
  const w = p.window;
  if (w.paused || !CLOSABLE.includes(w.phase)) return false;
  const done = complete(r);
  const due = w.deadlineAt !== null && now >= w.deadlineAt;
  if (w.phase === "night") {
    if (r.settings.mode === "moderated") {
      // Die menschliche Spielleitung schließt Nachtschritte selbst ab.
      if (!due) return false;
      pause(r, now, done ? "manual" : "incomplete");
      return true;
    }
    // Mit Zeitlimit: am Ende gelten fehlende Aktionen als Verzicht, ohne Pause.
    if (due) {
      closeWindow(r, now, true);
      return true;
    }
    if (w.limit || !done || now < (w.earliestAt ?? 0)) return false;
    closeWindow(r, now, false);
    return true;
  }
  // Abstimmungen mit Zeitlimit: Fehlende Stimmen werden Enthaltungen.
  if (due) {
    closeWindow(r, now, true);
    return true;
  }
  if (!done) {
    if (w.closingAt === null) return false;
    w.closingAt = null;
    return true;
  }
  if (["dayVote", "mayorElection"].includes(w.phase)) {
    if (w.closingAt === null) {
      w.closingAt = now + VOTE_GRACE_MS;
      return true;
    }
    if (now < w.closingAt) return false;
  }
  closeWindow(r, now, false);
  return true;
}
/** Mischt und verteilt mit den aktuellen Leuten und Einstellungen des Raums. */
function startGame(r: Room, now: number) {
  const active = r.members
    .filter((x) => x.id !== r.moderatorId && !x.spectator)
    .sort((a, b) => a.seat - b.seat);
  if (r.settings.mode === "moderated" && !r.moderatorId)
    fail("MODERATOR", "Die Spielleitung fehlt.");
  const config = {
    ...r.settings,
    names: active.map((x) => x.name),
    moderator:
      r.members.find((x) => x.id === r.moderatorId)?.name ?? "Automatisch",
    moderatorPin: "",
  };
  const errors = validateSetup(config).errors;
  if (errors.length) fail("SETUP", errors.join(" "));
  const game = createGame(config);
  active.forEach((x, i) => (x.playerId = game.players[i].id));
  r.play = {
    engineVersion: ENGINE_VERSION,
    rulesetVersion: RULESET_VERSION,
    game,
    window: windowFor(r, now, "deal"),
    hints: {},
    audit: [],
    history: [],
  };
}
export function applyCommand(r: Room, m: Member, e: Envelope, now: number) {
  const payload = e.payload;
  if (
    e.gameId !== (r.play?.game.gameId ?? null) ||
    e.phaseId !== (r.play?.window.id ?? null)
  )
    fail(
      "STALE_PHASE",
      "Die Phase hat sich geändert. Dein aktueller Spielstand wird neu geladen.",
    );
  if (
    r.play &&
    (r.play.engineVersion !== ENGINE_VERSION ||
      r.play.rulesetVersion !== RULESET_VERSION)
  )
    fail("VERSION", "Diese Partie benötigt ihre bisherige Spielversion.");
  const p = r.play;
  switch (e.commandType) {
    case "READY":
      if (p) fail("PHASE", "Die Partie läuft bereits.");
      m.ready = z.boolean().parse(payload.ready);
      break;
    case "SETTINGS": {
      mustOrganize(r, m);
      if (p)
        fail("PHASE", "Die Einstellungen sind für diese Partie festgelegt.");
      r.settings = settingsSchema.parse(payload.settings);
      const id = z.string().uuid().nullable().parse(payload.moderatorId);
      if (
        r.settings.mode === "moderated" &&
        !r.members.some((x) => x.id === id)
      )
        fail("MODERATOR", "Wähle eine Person für die Spielleitung.");
      r.moderatorId = r.settings.mode === "moderated" ? id : null;
      const deputy =
        z.string().uuid().nullable().optional().parse(payload.deputyId) ?? null;
      if (deputy && !r.members.some((x) => x.id === deputy))
        fail("MEMBER", "Diese Vertretung ist nicht im Raum.");
      r.deputyId = deputy;
      r.members.forEach((x) => (x.ready = !!x.spectator));
      break;
    }
    case "REORDER": {
      mustOrganize(r, m);
      if (p) fail("PHASE", "Nur in der Lobby möglich.");
      const ids = z.array(z.string().uuid()).parse(payload.ids);
      if (
        ids.length !== r.members.length ||
        new Set(ids).size !== r.members.length ||
        ids.some((id) => !r.members.some((x) => x.id === id))
      )
        fail("MEMBER", "Ungültige Sitzordnung.");
      r.members.forEach((x) => (x.seat = ids.indexOf(x.id)));
      break;
    }
    case "REMOVE": {
      mustOrganize(r, m);
      if (p) fail("PHASE", "Nur in der Lobby möglich.");
      const id = z.string().parse(payload.memberId);
      if ([r.hostId, r.moderatorId].includes(id))
        fail("MEMBER", "Organisation und Spielleitung bleiben im Raum.");
      r.members = r.members.filter((x) => x.id !== id);
      if (r.deputyId === id) r.deputyId = null;
      break;
    }
    case "INVITE":
      mustOrganize(r, m);
      if (p) fail("PHASE", "Nur in der Lobby möglich.");
      r.code = code();
      break;
    case "START": {
      mustOrganize(r, m);
      if (p) fail("STARTED", "Diese Partie wurde bereits gestartet.");
      if (!r.members.every((x) => x.ready))
        fail("READY", "Alle Personen müssen bereit sein.");
      startGame(r, now);
      break;
    }
    case "ACTION":
    case "SUBSTITUTE": {
      if (!p) fail("PHASE", "Keine laufende Partie.");
      const w = p.window;
      if (w.paused) fail("PAUSED", "Die Partie ist pausiert.");
      if (w.deadlineAt !== null && now >= w.deadlineAt)
        fail("DEADLINE", "Die Aktionszeit ist abgelaufen.");
      let actor = m;
      if (e.commandType === "SUBSTITUTE") {
        mustModerate(r, m);
        actor =
          r.members.find((x) => x.id === payload.memberId) ??
          fail("MEMBER", "Person nicht gefunden.");
        const reason = z.string().trim().min(3).max(200).parse(payload.reason);
        p.audit.push({
          at: now,
          by: m.id,
          text: `Ersatzaktion für ${actor.name}: ${reason}`,
        });
      }
      const t = taskFor(r, actor);
      if (!t) fail("FORBIDDEN", "Du hast hier keine Rollenaktion.", 403);
      const old = w.actions[actor.id];
      if (e.expectedOwnActionVersion !== (old?.version ?? 0))
        fail(
          "ACTION_VERSION",
          "Deine Auswahl wurde auf einem anderen Tab geändert.",
        );
      const c = choiceSchema.parse(payload.choice);
      validateChoice(t, c);
      w.actions[actor.id] = {
        version: (old?.version ?? 0) + 1,
        confirmed: true,
        choice: c,
      };
      if (!w.ready.includes(actor.id)) w.ready.push(actor.id);
      // Wer seine Stimme ändert, bekommt für alle neue Bedenkzeit.
      if (w.closingAt !== null) w.closingAt = now + VOTE_GRACE_MS;
      break;
    }
    case "PHASE_READY": {
      if (!p || p.window.phase !== "night" || p.window.paused)
        fail("PHASE", "Diese Bestätigung ist jetzt nicht möglich.");
      if (p.window.deadlineAt !== null && now >= p.window.deadlineAt)
        fail("DEADLINE", "Die Aktionszeit ist abgelaufen.");
      if (!p.game.players.some((x) => x.id === m.playerId && x.alive))
        fail("FORBIDDEN", "Du bist hier nicht aktiv.", 403);
      if (!p.window.ready.includes(m.id)) p.window.ready.push(m.id);
      break;
    }
    case "PAUSE":
      if (!p) fail("PHASE", "Keine Partie.");
      if (!moderator(r, m)) mustOrganize(r, m);
      pause(r, now, "manual");
      break;
    case "RESUME":
    case "EXTEND": {
      if (!p) fail("PHASE", "Keine Partie.");
      if (!moderator(r, m)) mustOrganize(r, m);
      if (p.window.paused === "version")
        fail("VERSION", "Die bisherige Spielversion wird benötigt.");
      if (
        r.settings.mode === "moderated" &&
        now - (r.members.find((x) => x.id === r.moderatorId)?.lastSeen ?? 0) >
          15000
      )
        fail("MODERATOR", "Warte, bis die Spielleitung wieder verbunden ist.");
      const w = p.window;
      if (e.commandType === "EXTEND" && !w.limit)
        fail("PHASE", "Diese Phase hat kein Zeitlimit.");
      const rest = w.paused
        ? w.remainingMs
        : w.deadlineAt === null
          ? 0
          : Math.max(0, w.deadlineAt - now);
      w.paused = null;
      w.closingAt = null;
      w.deadlineAt = w.limit
        ? now +
          (e.commandType === "EXTEND" ? rest + 30000 : Math.max(5000, rest))
        : null;
      if (w.earliestAt !== null) w.earliestAt = Math.max(w.earliestAt, now);
      break;
    }
    case "DEFAULTS":
      if (!p) fail("PHASE", "Keine Partie.");
      if (!moderator(r, m)) mustOrganize(r, m);
      if (!canSkip(r, now) || payload.confirm !== true)
        fail(
          "CONFIRM",
          "Ohne die Fehlenden geht es erst nach kurzer Wartezeit und mit Bestätigung weiter.",
        );
      closeWindow(r, now, true);
      break;
    case "NEXT": {
      if (!p) fail("PHASE", "Keine Partie.");
      if (!moderator(r, m)) mustOrganize(r, m);
      if (p.window.paused) fail("PAUSED", "Setze die Partie zuerst fort.");
      if (p.window.phase === "nightIntro") {
        checkpoint(p);
        startNight(r, now);
      } else {
        mustModerate(r, m);
        closeWindow(r, now, payload.force === true);
      }
      break;
    }
    case "START_VOTE": {
      if (!p || p.window.phase !== "dayDiscussion" || p.window.paused)
        fail("PHASE", "Aktuell keine laufende Diskussion.");
      if (
        !moderator(r, m) &&
        !organizer(r, m) &&
        (!m.playerId || m.playerId !== p.game.mayorId)
      )
        fail(
          "FORBIDDEN",
          "Nur Organisation, Spielleitung oder Bürgermeister dürfen die Wahl starten.",
          403,
        );
      checkpoint(p);
      engine(p, { type: "START_VOTE" });
      sync(r, now);
      break;
    }
    case "CORRECT": {
      mustModerate(r, m);
      if (!p) fail("PHASE", "Keine Partie.");
      checkpoint(p);
      engine(p, {
        type: "CORRECT",
        target: z.string().uuid().parse(payload.target),
        reason: z.string().trim().min(3).max(200).parse(payload.reason),
      });
      p.audit.push({ at: now, by: m.id, text: `Korrektur: ${payload.reason}` });
      sync(r, now);
      break;
    }
    case "UNDO": {
      mustModerate(r, m);
      if (!p || !p.history.length)
        fail("UNDO", "Keine frühere Phase vorhanden.");
      const reason = z.string().trim().min(3).max(200).parse(payload.reason);
      const previous = p.history.at(-1)!;
      r.play = {
        ...structuredClone(previous),
        history: p.history.slice(0, -1),
        audit: [
          ...p.audit,
          {
            at: now,
            by: m.id,
            text: `Phase zurückgenommen: ${reason}. Bereits gesehenes Wissen kann nicht zurückgenommen werden.`,
          },
        ],
      };
      const w = r.play.window;
      w.id = randomUUID();
      w.actions = {};
      w.ready = [];
      w.startedAt = now;
      w.limit ??= true;
      w.deadlineAt = w.limit ? now + Math.max(15000, w.remainingMs) : null;
      w.earliestAt = w.earliestAt === null ? null : now + RELAXED_STEP_MS[0];
      w.closingAt = null;
      w.paused = null;
      break;
    }
    case "ABORT": {
      if (!p || p.game.phase === "gameOver")
        fail("PHASE", "Keine aktive Partie.");
      if (!moderator(r, m)) mustOrganize(r, m);
      const reason = z.string().trim().min(3).max(200).parse(payload.reason);
      p.game.result = {
        kind: "aborted",
        winners: [],
        reason: `Die Organisation hat die Partie abgebrochen: ${reason}`,
      };
      p.game.phase = "gameOver";
      p.game.resolution = null;
      setWindow(r, now, "gameOver");
      break;
    }
    case "REMATCH":
      // Gleiche Leute, gleiche Regeln: ohne Lobby direkt neu austeilen.
      mustOrganize(r, m);
      if (p?.game.phase !== "gameOver")
        fail("PHASE", "Beende zuerst die laufende Partie.");
      startGame(r, now);
      break;
    case "NEW_GAME":
      mustOrganize(r, m);
      if (p?.game.phase !== "gameOver")
        fail("PHASE", "Beende zuerst die laufende Partie.");
      r.play = null;
      r.members.forEach((x) => {
        x.ready = !!x.spectator;
        x.playerId = null;
      });
      break;
    default:
      fail("COMMAND", "Unbekannter Befehl.", 400);
  }
  r.activityAt = now;
}
export function playerSecret(r: Room, m: Member) {
  const p = r.play;
  if (!p || !m.playerId) return null;
  const g = p.game,
    a = g.players.find((x) => x.id === m.playerId)!;
  const other = partner(g, a.id);
  const showPair =
    !!other &&
    !(
      p.window.phase === "night" &&
      ["thief", "cupid"].includes(p.window.step ?? "")
    );
  return {
    role: a.role,
    alive: a.alive,
    partner: showPair
      ? {
          id: other!,
          name: g.players.find((x) => x.id === other)!.name,
          goal: pairTeam(g)
            ? "Ihr seid ein eigenes Team und gewinnt nur zu zweit als letzte Überlebende."
            : "Ihr bleibt bei euren Teams. Stirbt eine Person, folgt die andere aus Liebeskummer.",
        }
      : null,
    hints: p.hints[m.id] ?? [],
    potions: a.role === "witch" && a.alive ? { ...g.potions } : null,
    // Gehört jetzt zum Rudel, obwohl die Karte etwas anderes zeigt.
    converted: (g.converted ?? []).includes(a.id),
    sister:
      a.role === "sister"
        ? (g.players.find((x) => x.role === "sister" && x.id !== a.id)?.name ??
          null)
        : null,
    model:
      a.role === "wildChild" && g.wildModel
        ? (g.players.find((x) => x.id === g.wildModel)?.name ?? null)
        : null,
  };
}
