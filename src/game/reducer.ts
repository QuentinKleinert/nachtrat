import type {
  Config,
  GameState,
  GameCore,
  Command,
  Random,
  VoteState,
  NightDraft,
} from "./types";
import {
  createDeal,
  cryptoRandom,
  houseRules,
  startsWithDay,
  thiefSteals,
} from "./setup";
import { roleInfo } from "../content/roles";
import {
  alive,
  actor,
  getLegalTargets,
  getNightSchedule,
  nextNightStep,
  resolveNight,
  startResolution,
  advanceResolution,
  evaluateVictory,
  resolveVote,
  resolveCounts,
  bearGrowl,
  voters,
  foxInformation,
  hasBonusBite,
} from "./rules";
export const emptyNight = (): NightDraft => ({
  wolfTarget: null,
  guardTarget: null,
  seerTarget: null,
  heal: false,
  poisonTarget: null,
  ravenTarget: null,
  infect: false,
  bigWolfTarget: null,
  whiteTarget: null,
  foxTarget: null,
  piperTargets: [],
  visitTarget: null,
  bonusTarget: null,
});
export function createGame(
  config: Config,
  rng: Random = cryptoRandom,
): GameState {
  const deal = createDeal(config, rng);
  return {
    schemaVersion: 1,
    gameId: crypto.randomUUID(),
    revision: 0,
    savedAt: new Date().toISOString(),
    config: structuredClone({
      ...config,
      names: config.names.map((n) => n.trim()),
    }),
    players: config.names.map((name, seat) => ({
      id: crypto.randomUUID(),
      name: name.trim(),
      seat,
      initialRole: deal.cards[seat],
      role: deal.cards[seat],
      alive: true,
      deathRecord: null,
    })),
    omittedRole: deal.omittedRole,
    reserveCards: deal.reserveCards,
    thiefChoice: null,
    dealIndex: 0,
    phase: "deal",
    round: 0,
    nightStep: null,
    nightDraft: emptyNight(),
    potions: { heal: true, poison: true },
    guardPreviousTarget: null,
    lovers: null,
    mayorId: null,
    deadMayorId: null,
    vote: null,
    lastVote: [],
    resolution: null,
    hunterUsed: [],
    elderHit: false,
    idiotRevealed: null,
    ravenMark: null,
    bearGrowl: null,
    converted: [],
    newlyConverted: [],
    infectUsed: false,
    foxPower: true,
    wildModel: null,
    charmed: [],
    rustTarget: null,
    actorCards: deal.actorCards,
    actorRole: null,
    judgeUsed: false,
    dayVotes: 0,
    angelActive: true,
    omittedRoles: deal.omittedRoles,
    prelude: false,
    theft: null,
    lastHost: null,
    revenge: [],
    hintRole: deal.hintRole,
    buried: [],
    luck: deal.luck,
    news: null,
    eventLog: [{ text: "Die Karten wurden verdeckt gemischt.", round: 0 }],
    processedActionIds: [],
    timer: { remaining: config.discussionSeconds, endsAt: null },
    result: null,
    undoHistory: [],
  };
}
function requirePhase(s: GameCore, ...phases: GameCore["phase"][]) {
  if (!phases.includes(s.phase))
    throw Error("Diese Aktion gehört nicht zur aktuellen Phase.");
}
function legal(
  s: GameCore,
  action: Parameters<typeof getLegalTargets>[1],
  target: string | null | undefined,
  actorId?: string,
) {
  if (
    target &&
    !getLegalTargets(s, action, actorId).some((p) => p.id === target)
  )
    throw Error("Dieses Ziel ist nicht zulässig. Bitte privat korrigieren.");
}
function beginVote(
  s: GameCore,
  kind: VoteState["kind"],
  returnPhase: VoteState["returnPhase"] = "nightIntro",
) {
  s.vote = {
    kind,
    runoff: false,
    candidates: (kind === "mayor" ? voters(s) : alive(s)).map((p) => p.id),
    ballots: {},
    counts: {},
    leaders: [],
    returnPhase,
  };
  s.phase = kind === "mayor" ? "mayorElection" : "dayVote";
  if (kind === "day") s.dayVotes++;
}
/** Nach Karten und Diebstahl: Bürgermeisterwahl, dann erster Tag oder Nacht 1. */
function openGame(s: GameCore) {
  const first = startsWithDay(s.config) ? "dayDiscussion" : "nightIntro";
  if (s.config.mayorEnabled) beginVote(s, "mayor", first);
  else s.phase = first;
}
/** Der Richter ruft nach einer Abstimmung sofort eine zweite aus, einmal pro Partie. */
export const canJudge = (s: GameCore) =>
  s.phase === "nightIntro" &&
  // Sein Zeichen vereinbart er erst in der ersten Nacht.
  s.round > 0 &&
  s.dayVotes > 0 &&
  !s.judgeUsed &&
  !!actor(s, "judge");
function endVote(s: GameCore, target: string | null) {
  if (s.vote?.kind === "mayor") {
    s.mayorId = target;
    s.phase = s.vote.returnPhase;
    s.eventLog.push({
      text: target
        ? `${s.players.find((p) => p.id === target)!.name} übernimmt das Bürgermeisteramt.`
        : "Das Bürgermeisteramt bleibt vakant.",
      round: s.round,
    });
  } else {
    s.ravenMark = null;
    const victim = s.players.find((p) => p.id === target);
    if (victim?.role === "idiot" && s.idiotRevealed !== victim.id) {
      // Der Dorfdepp wird enttarnt, überlebt und verliert sein Stimmrecht.
      startResolution(s, "day", {}, "nightIntro");
      s.resolution!.spared = victim.id;
      s.idiotRevealed = victim.id;
      if (s.mayorId === victim.id) {
        s.mayorId = null;
        s.deadMayorId = victim.id;
      }
      s.eventLog.push({
        text: `${victim.name} wurde als Dorfdepp enttarnt, bleibt am Leben und darf nicht mehr abstimmen.`,
        round: s.round,
      });
      return;
    }
    startResolution(
      s,
      "day",
      target ? { [target]: ["day_vote"] } : {},
      "nightIntro",
    );
  }
}
function afterVote(
  s: GameCore,
  r: { counts: Record<string, number>; leaders: string[] },
  ballots: Record<string, string | null>,
) {
  Object.assign(s.vote!, r, { ballots });
  s.lastVote = Object.entries(r.counts).map(([id, count]) => ({
    name: s.players.find((p) => p.id === id)!.name,
    count,
  }));
  const goat = s.players.find((p) => p.alive && p.role === "scapegoat");
  if (r.leaders.length > 1 && s.vote!.kind === "day" && goat) {
    // Bei Gleichstand stirbt der Sündenbock statt einer Stichwahl.
    s.eventLog.push({
      text: `Gleichstand: Der Sündenbock ${goat.name} scheidet aus.`,
      round: s.round,
    });
    endVote(s, goat.id);
  } else if (r.leaders.length <= 1) endVote(s, r.leaders[0] ?? null);
  else if (
    s.vote!.kind === "day" &&
    s.mayorId &&
    s.config.mayorVote !== "double"
  )
    s.phase = "mayorDecision";
  else handleTie(s);
}
function handleTie(s: GameCore) {
  const v = s.vote!;
  if (v.runoff) endVote(s, null);
  else {
    v.runoff = true;
    v.candidates = [...v.leaders];
    v.ballots = {};
    v.counts = {};
    v.leaders = [];
    s.phase = v.kind === "mayor" ? "mayorElection" : "dayVote";
  }
}
function finish(s: GameCore) {
  const r = s.resolution!;
  if (!r.announced || r.hunters.length)
    throw Error("Die Todesfolge ist noch nicht abgeschlossen.");
  const jester = r.jesterWinner;
  const dest = r.returnPhase;
  s.news = {
    round: s.round,
    source: r.source,
    deaths: [...r.deaths],
    spared: r.spared,
  };
  const angel = r.angelWinner;
  s.resolution = null;
  // Nach der ersten Nacht ist der Engel ein gewöhnlicher Dorfbewohner.
  if (r.source === "night") s.angelActive = false;
  s.result = evaluateVictory(s, jester, angel, dest);
  s.phase = s.result ? "gameOver" : s.deadMayorId ? "succession" : dest;
  if (s.phase === "succession")
    s.vote = {
      kind: "mayor",
      runoff: false,
      candidates: [],
      ballots: {},
      counts: {},
      leaders: [],
      returnPhase: dest,
    };
  if (dest === "dayDiscussion")
    s.timer = { remaining: s.config.discussionSeconds, endsAt: null };
  if (!r.spared)
    s.eventLog.push({
      text: r.deaths.length
        ? `Ausgeschieden: ${r.deaths.map((id) => s.players.find((p) => p.id === id)!.name).join(", ")}.`
        : "Niemand ist ausgeschieden.",
      round: s.round,
    });
}
export function reduceCommand(state: GameState, c: Command): GameState {
  if (state.processedActionIds.includes(c.actionId)) return state;
  if (c.revision !== state.revision)
    throw Error(
      "Der Spielstand wurde inzwischen geändert. Bitte lade den aktuellen Stand.",
    );
  if (!c.actionId) throw Error("Die Aktion hat keine Kennung.");
  if (c.type === "UNDO") {
    if (state.phase === "deal")
      throw Error("Während der Rollenübergabe ist Rückgängig gesperrt.");
    const previous = state.undoHistory.at(-1);
    if (!previous) throw Error("Keine frühere Aktion vorhanden.");
    return {
      ...structuredClone(previous),
      revision: state.revision + 1,
      savedAt: new Date().toISOString(),
      processedActionIds: [...state.processedActionIds, c.actionId],
      undoHistory: state.undoHistory.slice(0, -1),
    };
  }
  const { undoHistory, ...core } = state;
  const s: GameCore = structuredClone(core);
  switch (c.type) {
    case "ACK_ROLE":
      requirePhase(s, "deal");
      s.dealIndex++;
      if (s.dealIndex === s.players.length) {
        // Der Diebstahl kommt vor jedem Rollenwissen, also auch vor dem
        // Eröffnungstag mit dem Engel.
        s.prelude = thiefSteals(s.config) && startsWithDay(s.config);
        if (s.prelude) s.phase = "nightIntro";
        else openGame(s);
      }
      break;
    case "ELECT_MAYOR":
      requirePhase(s, "nightIntro", "dayDiscussion");
      if (s.mayorId || !s.config.mayorEnabled || s.prelude)
        throw Error("Das Amt kann jetzt nicht gewählt werden.");
      beginVote(s, "mayor", s.phase as "nightIntro" | "dayDiscussion");
      break;
    case "BEGIN_NIGHT":
      requirePhase(s, "nightIntro");
      if (!s.prelude) s.round++;
      s.nightDraft = emptyNight();
      s.bearGrowl = null;
      s.ravenMark = null;
      s.newlyConverted = [];
      s.actorRole = null;
      s.dayVotes = 0;
      // Ohne normalen Werwolf rächt niemand mehr ein Wolfsjunges.
      if (!actor(s, "werewolf")) s.revenge = [];
      s.nightStep = nextNightStep(s);
      s.phase = s.nightStep ? "night" : "nightReview";
      s.lastVote = [];
      break;
    case "NIGHT_ACTION": {
      requirePhase(s, "night");
      if (c.step !== s.nightStep)
        throw Error("Dieser Nachtschritt ist bereits abgeschlossen.");
      const item = getNightSchedule(s).find((x) => x.step === c.step);
      if (!item) throw Error("Ungültiger Nachtschritt.");
      if (!item.phantom) {
        const a = actor(s, c.step);
        switch (c.step) {
          case "thief":
            if (thiefSteals(s.config)) {
              legal(s, "thief", c.target, a!.id);
              const victim = s.players.find((p) => p.id === c.target);
              if (!victim) throw Error("Der Dieb muss eine Person bestehlen.");
              s.theft = { thief: a!.id, target: victim.id, role: victim.role };
              s.thiefChoice = victim.role;
              a!.role = victim.role;
              victim.role = "villager";
              s.eventLog.push({
                text: `${a!.name} hat als Dieb ${victim.name} die Rolle ${roleInfo[s.theft.role].name} gestohlen.`,
                round: s.round,
              });
              break;
            }
            if (c.reserveIndex !== null && c.reserveIndex !== undefined) {
              if (
                ![0, 1].includes(c.reserveIndex) ||
                !s.reserveCards[c.reserveIndex]
              )
                throw Error("Ungültige Reservekarte.");
              s.thiefChoice = s.reserveCards[c.reserveIndex];
              a!.role = s.thiefChoice;
              s.reserveCards[c.reserveIndex] = "thief";
            }
            break;
          case "cupid":
            legal(s, "cupid", c.target);
            legal(s, "cupid", c.secondTarget);
            if (!c.target || !c.secondTarget || c.target === c.secondTarget)
              throw Error(
                "Amor muss zwei unterschiedliche Personen verbinden.",
              );
            s.lovers = [c.target, c.secondTarget];
            break;
          case "lovers":
            break;
          case "seer":
            legal(s, "seer", c.target);
            s.nightDraft.seerTarget = c.target ?? null;
            break;
          case "bodyguard":
            legal(s, "bodyguard", c.target);
            s.nightDraft.guardTarget = c.target ?? null;
            break;
          case "werewolf":
            legal(s, "werewolf", c.target);
            legal(s, "werewolf", c.secondTarget);
            if (c.secondTarget) {
              if (!hasBonusBite(s))
                throw Error("Das Rudel hat heute nur einen Angriff.");
              if (!c.target || c.secondTarget === c.target)
                throw Error("Der zweite Angriff braucht ein anderes Haus.");
            }
            s.nightDraft.wolfTarget = c.target ?? null;
            s.nightDraft.bonusTarget = c.secondTarget ?? null;
            break;
          case "raven":
            legal(s, "raven", c.target);
            s.nightDraft.ravenTarget = c.target ?? null;
            break;
          case "wildChild":
            legal(s, "wildChild", c.target);
            s.wildModel = c.target ?? null;
            break;
          case "sisters":
            break;
          case "fox":
            legal(s, "fox", c.target);
            s.nightDraft.foxTarget = c.target ?? null;
            // Findet der Fuchs keinen Wolf, verliert er seine Spürnase.
            if (c.target && !foxInformation(s, c.target)) s.foxPower = false;
            break;
          case "wolfHound":
            if (c.join) s.converted = [...s.converted, a!.id];
            break;
          case "guest":
            legal(s, "guest", c.target);
            // Zu Hause bleibt der Nachtgast nur, wenn kein Haus übrig ist.
            if (!c.target && getLegalTargets(s, "guest").length)
              throw Error("Der Nachtgast muss jede Nacht jemanden besuchen.");
            s.nightDraft.visitTarget = c.target ?? null;
            break;
          case "gravedigger":
            s.buried = s.players.filter((p) => !p.alive).map((p) => p.id);
            break;
          case "stolen":
          case "judge":
          case "charmed":
            break;
          case "actor": {
            const card = c.card ?? null;
            if (!card) break;
            if (!s.actorCards.includes(card))
              throw Error("Diese Karte hat der Gaukler nicht mehr.");
            s.actorCards = s.actorCards.filter((r) => r !== card);
            s.actorRole = card;
            // Sofort wirkende Karten spielt er gleich in diesem Schritt aus.
            if (card === "seer" || card === "fox")
              legal(s, card, c.target, a!.id);
            if (card === "bodyguard") {
              legal(s, "bodyguard", c.target);
              s.nightDraft.guardTarget = c.target ?? null;
            }
            if (card === "raven") {
              legal(s, "raven", c.target, a!.id);
              s.nightDraft.ravenTarget = c.target ?? null;
            }
            break;
          }
          case "piper": {
            const chosen = [c.target, c.secondTarget].filter(
              (id): id is string => !!id,
            );
            chosen.forEach((id) => legal(s, "piper", id));
            if (new Set(chosen).size !== chosen.length)
              throw Error("Verzaubere zwei verschiedene Personen.");
            if (houseRules(s.config).piper === "silent" && chosen.length !== 1)
              throw Error("Der Flötenspieler verzaubert genau eine Person.");
            s.nightDraft.piperTargets = chosen;
            s.charmed = [...s.charmed, ...chosen];
            break;
          }
          case "urwolf":
            if (c.infect && (!s.nightDraft.wolfTarget || s.infectUsed))
              throw Error("Ohne Rudelopfer kann der Urwolf nicht infizieren.");
            s.nightDraft.infect = !!c.infect;
            break;
          case "bigBadWolf":
            legal(s, "bigBadWolf", c.target);
            if (c.target && c.target === s.nightDraft.bonusTarget)
              throw Error("Dieses Haus greift das Rudel heute schon an.");
            s.nightDraft.bigWolfTarget = c.target ?? null;
            break;
          case "whiteWolf":
            legal(s, "whiteWolf", c.target);
            s.nightDraft.whiteTarget = c.target ?? null;
            break;
          case "witch":
            legal(s, "witch", c.poisonTarget);
            if (
              c.heal &&
              (!s.potions.heal ||
                !s.nightDraft.wolfTarget ||
                s.nightDraft.infect)
            )
              throw Error(
                "Heilung ist ohne Trank oder Wolfsziel nicht möglich.",
              );
            if (c.poisonTarget && !s.potions.poison)
              throw Error("Der Gifttrank ist bereits verbraucht.");
            s.nightDraft.heal = !!c.heal;
            s.nightDraft.poisonTarget = c.poisonTarget ?? null;
            break;
        }
      }
      s.nightStep = nextNightStep(s, c.step);
      s.phase = s.nightStep ? "night" : "nightReview";
      if (s.prelude && !s.nightStep) {
        s.prelude = false;
        openGame(s);
      }
      break;
    }
    case "CONFIRM_NIGHT": {
      requirePhase(s, "nightReview");
      const r = resolveNight(s.nightDraft, s);
      s.potions = r.potions;
      s.guardPreviousTarget = r.guardPreviousTarget;
      s.lastHost = r.lastHost;
      // Höchstens ein Racheangriff je Nacht. Verzicht und Schutz verbrauchen ihn.
      const due = (s.revenge ?? []).findIndex((x) => x.night <= s.round);
      if (due >= 0) s.revenge.splice(due, 1);
      s.elderHit = r.elderHit;
      s.infectUsed = r.infectUsed;
      s.rustTarget = null;
      if (r.converted) {
        s.converted = [...s.converted, r.converted];
        s.newlyConverted = [...s.newlyConverted, r.converted];
      }
      startResolution(s, "night", r.deaths, "dayDiscussion");
      s.ravenMark =
        r.ravenMark && alive(s).some((p) => p.id === r.ravenMark)
          ? r.ravenMark
          : null;
      s.bearGrowl = bearGrowl(s);
      break;
    }
    case "ANNOUNCE":
      requirePhase(s, "resolution");
      if (s.resolution!.announced)
        throw Error("Die Ansage wurde bereits bestätigt.");
      s.resolution!.announced = true;
      break;
    case "HUNTER":
      requirePhase(s, "resolution");
      advanceResolution(s, c.target);
      break;
    case "FINISH_RESOLUTION":
      requirePhase(s, "resolution");
      finish(s);
      break;
    case "START_VOTE":
      requirePhase(s, "dayDiscussion");
      s.timer.endsAt = null;
      s.timer.remaining = 0;
      beginVote(s, "day");
      break;
    case "SECOND_VOTE":
      if (!canJudge(s)) throw Error("Der Richter kann das jetzt nicht.");
      s.judgeUsed = true;
      s.eventLog.push({
        text: "Der Stotternde Richter hat eine zweite Abstimmung ausgerufen.",
        round: s.round,
      });
      beginVote(s, "day");
      break;
    case "SUBMIT_VOTES": {
      requirePhase(s, "dayVote", "mayorElection");
      afterVote(s, resolveVote(c.ballots, s), c.ballots);
      break;
    }
    case "SUBMIT_COUNTS": {
      requirePhase(s, "dayVote", "mayorElection");
      afterVote(s, resolveCounts(c.counts, c.mayorChoice, s), {});
      break;
    }
    case "MAYOR_DECISION":
      requirePhase(s, "mayorDecision");
      if (
        c.target &&
        !getLegalTargets(s, "mayorDecision", s.mayorId!, s.vote!.leaders).some(
          (p) => p.id === c.target,
        )
      )
        throw Error("Nur ein zulässiger führender Kandidat ist wählbar.");
      if (c.target) endVote(s, c.target);
      else handleTie(s);
      break;
    case "SUCCESSOR":
      requirePhase(s, "succession");
      legal(s, "successor", c.target);
      s.mayorId = c.target;
      s.deadMayorId = null;
      s.phase = s.vote!.returnPhase;
      break;
    case "TIMER":
      requirePhase(s, "dayDiscussion");
      {
        const rest =
          s.timer.endsAt === null
            ? s.timer.remaining
            : Math.max(0, Math.ceil((s.timer.endsAt - c.now) / 1000));
        if (c.operation === "start")
          s.timer = { remaining: rest, endsAt: c.now + rest * 1000 };
        if (c.operation === "pause")
          s.timer = { remaining: rest, endsAt: null };
        if (c.operation === "add")
          s.timer = {
            remaining: rest + 60,
            endsAt: s.timer.endsAt === null ? null : c.now + (rest + 60) * 1000,
          };
        if (c.operation === "end") s.timer = { remaining: 0, endsAt: null };
      }
      break;
    case "CORRECT":
      requirePhase(s, "dayDiscussion", "nightIntro");
      if (!c.reason.trim()) throw Error("Bitte begründe die Korrektur.");
      if (!alive(s).some((p) => p.id === c.target))
        throw Error("Nur lebende Personen können entfernt werden.");
      s.eventLog.push({
        text: `Moderator-Korrektur: ${c.reason.trim()}`,
        round: s.round,
      });
      startResolution(
        s,
        "correction",
        { [c.target]: ["moderator_correction"] },
        s.phase as "nightIntro" | "dayDiscussion",
      );
      break;
    case "ABORT":
      if (s.phase === "gameOver" || s.phase === "deal")
        throw Error("Abbruch ist hier nicht verfügbar.");
      if (!c.reason.trim()) throw Error("Bitte begründe den Abbruch.");
      s.result = {
        kind: "aborted",
        winners: [],
        reason: `Manuell abgebrochen: ${c.reason.trim()}`,
      };
      s.phase = "gameOver";
      s.resolution = null;
      break;
  }
  s.revision = state.revision + 1;
  s.savedAt = new Date().toISOString();
  s.processedActionIds = [...s.processedActionIds, c.actionId];
  return {
    ...s,
    undoHistory:
      c.type === "ACK_ROLE" ? [] : [...undoHistory, core].slice(-160),
  };
}
