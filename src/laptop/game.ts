import type {
  Action,
  Command,
  GameCore,
  GameState,
  Result,
} from "../game/types";
import { reduceCommand as reduceShared } from "../game/reducer";
import { houseRules } from "../game/setup";
import { startList } from "./announce";
import { deathGroups, wakeCall } from "./moderation";
import {
  alive,
  evaluateVictory,
  getLegalTargets as sharedTargets,
  teamOf,
  toPublicView as sharedView,
  voters,
} from "../game/rules";

// Diese Regeln gelten nur am Moderatorgerät. Die gemeinsame Engine wird auch
// separat für Nachtrat Online gebündelt.
export function getLegalTargets(...args: Parameters<typeof sharedTargets>) {
  const [s, action] = args;
  const targets = sharedTargets(...args);
  if (action === "bigBadWolf")
    return targets.filter(
      (p) =>
        p.id !== s.nightDraft.wolfTarget && p.id !== s.nightDraft.bonusTarget,
    );
  if (action === "whiteWolf") {
    const white = alive(s).find((p) => p.role === "whiteWolf");
    if (white && s.lovers?.includes(white.id))
      return targets.filter((p) => !s.lovers!.includes(p.id));
  }
  return targets;
}

function validateCounts(
  s: GameCore,
  c: Extract<Command, { type: "SUBMIT_COUNTS" }>,
) {
  const double =
    s.vote?.kind === "day" && s.mayorId && s.config.mayorVote === "double";
  if (c.mayorChoice && (!double || !(c.counts[c.mayorChoice] > 0)))
    throw Error(
      "Die Bürgermeisterstimme muss auch als normale Hand gezählt werden.",
    );
  if (
    double &&
    !c.mayorChoice &&
    Object.values(c.counts).reduce((a, b) => a + b, 0) >= voters(s).length
  )
    throw Error(
      "Bei Enthaltung des Bürgermeisters ist eine Hand weniger möglich.",
    );
}

export function reduceCommand(state: GameState, c: Command): GameState {
  // Bereits bestätigte Aktionen bleiben auch nach einem Phasenwechsel idempotent.
  if (state.processedActionIds.includes(c.actionId)) return state;
  if (
    c.type === "NIGHT_ACTION" &&
    c.target &&
    (c.step === "bigBadWolf" || c.step === "whiteWolf") &&
    !getLegalTargets(state, c.step).some((p) => p.id === c.target)
  )
    throw Error("Dieses Ziel ist nicht zulässig. Bitte privat korrigieren.");
  if (c.type === "SUBMIT_COUNTS") validateCounts(state, c);

  const next = reduceShared(state, c);
  if (c.type === "ANNOUNCE" || c.type === "FINISH_RESOLUTION") {
    // Nach der Ansage können durch einen Jägerschuss neue Hinweise entstehen.
    next.newlyConverted = [];
  } else if (next.phase === "resolution" && c.type !== "UNDO") {
    next.newlyConverted = next.newlyConverted.filter((id) =>
      next.players.some((p) => p.id === id && p.alive),
    );
  }
  if (state.config.wolfWin !== "early") return next;

  // Nur einen vorzeitigen Wolfssieg aufschieben. Die übrigen Siegprioritäten
  // einschließlich eines reinen Rudels bleiben unverändert.
  if (
    c.type === "FINISH_RESOLUTION" &&
    next.result?.kind === "wolves" &&
    next.deadMayorId &&
    alive(next).some((p) => teamOf(next, p) !== "wolves")
  ) {
    const returnPhase = state.resolution!.returnPhase;
    // Ändert keine Nachfolge mehr etwas, wird auch nicht danach gefragt.
    const open = getLegalTargets(next, "successor").some(
      (p) =>
        !evaluateVictory({ ...next, mayorId: p.id }, null, null, returnPhase),
    );
    if (open) {
      next.result = null;
      next.phase = "succession";
      next.vote = {
        kind: "mayor",
        runoff: false,
        candidates: [],
        ballots: {},
        counts: {},
        leaders: [],
        returnPhase,
      };
    }
  } else if (c.type === "SUCCESSOR") {
    next.result = evaluateVictory(next);
    if (next.result) next.phase = "gameOver";
  }
  return next;
}

/** Ein Klick der Spielleitung ist auch beim Rückgängigmachen genau ein Schritt. */
export function applyAction(state: GameState, action: Action): GameState {
  const next = reduceCommand(state, {
    ...action,
    actionId: crypto.randomUUID(),
    revision: state.revision,
  });
  if (action.type !== "ANNOUNCE" || next.resolution!.hunters.length)
    return next;
  return {
    ...reduceCommand(next, {
      type: "FINISH_RESOLUTION",
      actionId: crypto.randomUUID(),
      revision: next.revision,
    }),
    undoHistory: next.undoHistory,
  };
}

export const victoryTitles: Record<Result["kind"], string> = {
  village: "Das Dorf sieht den Morgen.",
  wolves: "Die Nacht gehört den Wölfen.",
  lovers: "Zwei Herzen. Ein Sieg.",
  jester: "Der letzte Lacher gehört dir.",
  white: "Der Weiße Werwolf steht allein.",
  piper: "Alle tanzen nach seiner Flöte.",
  angel: "Der Engel hat bekommen, was er wollte.",
  draw: "Niemand gewinnt diese Nacht.",
  aborted: "Diese Geschichte endet hier.",
};

// Nur öffentliche Namen und Ergebnisse, keine Stimmzettel oder Freitexte.
export function toPublicView(s: GameState) {
  const view = sharedView(s);
  const names = (ids: string[]) =>
    s.players.filter((p) => ids.includes(p.id)).map((p) => p.name);
  const voting =
    s.phase === "dayVote" ||
    s.phase === "mayorElection" ||
    s.phase === "mayorDecision";
  const followUp = !!s.resolution?.announced;
  const fresh = followUp ? deathGroups(s).fresh : [];
  return {
    ...view,
    followUp,
    deaths: followUp
      ? view.deaths.filter((_, i) => fresh.includes(s.resolution!.deaths[i]))
      : view.deaths,
    nightCall:
      s.phase === "night" && s.nightStep
        ? wakeCall(s.config, s.nightStep)
        : null,
    prelude: s.prelude,
    // Eingefroren: Diebstahl, Tod und Seitenwechsel ändern daran nichts.
    startList: houseRules(s.config).openStart ? startList(s.players) : null,
    vote:
      voting && s.vote
        ? {
            runoff: s.vote.runoff,
            candidates: names(
              s.phase === "mayorDecision" ? s.vote.leaders : s.vote.candidates,
            ),
          }
        : null,
    result:
      s.phase === "gameOver" && s.result
        ? {
            title: victoryTitles[s.result.kind],
            winners: names(s.result.winners),
          }
        : null,
    morning: {
      ...view.morning,
      bearGrowl:
        view.morning.bearGrowl &&
        (s.phase !== "resolution" || s.resolution?.source === "night"),
      ravenMark:
        s.phase === "mayorDecision" || (s.phase === "dayVote" && s.vote?.runoff)
          ? null
          : view.morning.ravenMark,
    },
  };
}

export type PublicView = ReturnType<typeof toPublicView>;
