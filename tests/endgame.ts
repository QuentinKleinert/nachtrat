// Gegenrechnung für „Wölfe gewinnen vorzeitig“: spielt ein Endspiel mit allen
// erlaubten Zügen über die echten Befehle zu Ende.
import type { Action, GameState } from "../src/game/types";
import { alive, getNightSchedule, teamOf, voters } from "../src/game/rules";
import { canJudge } from "../src/game/reducer";
import { getLegalTargets, reduceCommand } from "../src/laptop/game";

const act = (s: GameState, a: Action): GameState => {
  const next = reduceCommand(s, { ...a, actionId: "x", revision: s.revision });
  // Verlauf und Protokoll spielen für den Ausgang keine Rolle.
  next.undoHistory = [];
  next.processedActionIds = [];
  next.eventLog = [];
  return next;
};
const ids = (xs: { id: string }[]) => xs.map((p) => p.id);
const pack = (s: GameState) =>
  alive(s).filter((p) => teamOf(s, p) === "wolves");
const key = (s: GameState, depth: number, more = "") =>
  JSON.stringify([
    depth,
    more,
    s.phase,
    s.nightStep,
    s.round % 2,
    s.players.map((p) => (p.alive ? 1 : 0)).join(""),
    s.converted,
    s.potions,
    s.guardPreviousTarget,
    s.lastHost,
    s.hunterUsed,
    s.elderHit,
    s.mayorId,
    s.deadMayorId,
    s.ravenMark,
    s.rustTarget,
    s.charmed,
    s.actorCards,
    s.actorRole,
    s.idiotRevealed,
    s.judgeUsed,
    s.nightDraft,
    s.vote && [s.vote.runoff, s.vote.candidates, s.vote.leaders],
    s.resolution,
  ]);
/**
 * Können die Wölfe den Sieg erzwingen, egal was alle anderen tun? Die anderen
 * dürfen dabei erst ziehen, nachdem sie die Wahl der Wölfe kennen. Nur wenn das
 * nichts hilft, ist wirklich nichts mehr zu machen.
 */
export const wolvesForceWin = (s: GameState, nights?: number) =>
  search(s, false, nights);
/** Kann wenigstens niemand anderes gewinnen? Endloses Ausweichen zählt nicht. */
export const wolvesCannotLose = (s: GameState, nights?: number) =>
  search(s, true, nights);
function search(start: GameState, stalemate: boolean, nights = 6): boolean {
  const memo = new Map<string, boolean>();
  const s0: GameState = {
    ...structuredClone(start),
    config: { ...start.config, wolfWin: "last", discussionSeconds: 0 },
    undoHistory: [],
  };
  const all = (moves: Action[], s: GameState, depth: number, bite?: string) =>
    moves.every((a) => play(act(s, a), depth, bite));
  function play(s: GameState, depth: number, bite?: string): boolean {
    if (s.phase === "gameOver") return s.result!.kind === "wolves";
    const k = key(s, depth, bite);
    const known = memo.get(k);
    if (known !== undefined) return known;
    const result = turn(s, depth, bite);
    memo.set(k, result);
    return result;
  }
  function turn(s: GameState, depth: number, bite?: string): boolean {
    switch (s.phase) {
      case "nightIntro": {
        if (!depth) return stalemate;
        if (canJudge(s) && !play(act(s, { type: "SECOND_VOTE" }), depth))
          return false;
        const night = act(s, { type: "BEGIN_NIGHT" });
        return [...ids(getLegalTargets(s, "werewolf")), "none"].some((x) =>
          play(night, depth - 1, x),
        );
      }
      case "night": {
        const step = s.nightStep!;
        const item = getNightSchedule(s).find((x) => x.step === step)!;
        const go = (more: object = {}): Action => ({
          type: "NIGHT_ACTION",
          step,
          ...more,
        });
        if (item.phantom) return all([go()], s, depth, bite);
        if (step === "werewolf")
          return all(
            [go({ target: bite === "none" ? null : bite })],
            s,
            depth,
            bite,
          );
        const aims = (kind: Parameters<typeof getLegalTargets>[1]) => [
          ...ids(getLegalTargets(s, kind, item.actorId!)),
          null,
        ];
        if (step === "witch") {
          const cures =
            s.potions.heal && s.nightDraft.wolfTarget ? [false, true] : [false];
          const poisons = s.potions.poison ? aims("witch") : [null];
          return all(
            cures.flatMap((heal) =>
              poisons.map((poisonTarget) => go({ heal, poisonTarget })),
            ),
            s,
            depth,
            bite,
          );
        }
        if (step === "actor")
          return all(
            [null, ...s.actorCards].flatMap((card) =>
              card === "bodyguard" || card === "raven"
                ? aims(card).map((target) => go({ card, target }))
                : [go({ card, target: null })],
            ),
            s,
            depth,
            bite,
          );
        if (step === "piper" || step === "guest") {
          const must = ids(getLegalTargets(s, step, item.actorId!));
          return all(
            (must.length ? must : [null]).map((target) => go({ target })),
            s,
            depth,
            bite,
          );
        }
        if (step === "bodyguard" || step === "raven" || step === "whiteWolf")
          return all(
            aims(step).map((target) => go({ target })),
            s,
            depth,
            bite,
          );
        // Seherin, Fuchs und Totengräber erfahren nur etwas.
        return all([go({ target: null })], s, depth, bite);
      }
      case "nightReview":
        return play(act(s, { type: "CONFIRM_NIGHT" }), depth);
      case "resolution": {
        if (!s.resolution!.announced)
          return play(act(s, { type: "ANNOUNCE" }), depth);
        const hunter = s.resolution!.hunters[0];
        return hunter
          ? all(
              [...ids(getLegalTargets(s, "hunter", hunter)), null].map(
                (target) => ({ type: "HUNTER", target }),
              ),
              s,
              depth,
            )
          : play(act(s, { type: "FINISH_RESOLUTION" }), depth);
      }
      case "succession": {
        const dead = s.players.find((p) => p.id === s.deadMayorId)!;
        const moves: Action[] = [
          ...ids(getLegalTargets(s, "successor")),
          null,
        ].map((target) => ({ type: "SUCCESSOR", target }));
        return teamOf(s, dead) === "wolves"
          ? moves.some((a) => play(act(s, a), depth))
          : all(moves, s, depth);
      }
      case "dayDiscussion":
        return play(act(s, { type: "START_VOTE" }), depth);
      case "dayVote": {
        const wolves = ids(pack(s));
        const voting = ids(voters(s));
        const option = (id: string) => [
          null,
          ...ids(getLegalTargets(s, "day", id, s.vote!.candidates)),
        ];
        const others = voting.filter((id) => !wolves.includes(id));
        const replies = others.reduce<Record<string, string | null>[]>(
          (all, id) =>
            all.flatMap((b) => option(id).map((t) => ({ ...b, [id]: t }))),
          [{}],
        );
        // Das Rudel stimmt gemeinsam. Wer das Ziel nicht wählen darf, enthält sich.
        return [null, ...s.vote!.candidates].some((x) => {
          const votes = Object.fromEntries(
            wolves
              .filter((id) => voting.includes(id))
              .map((id) => [id, option(id).includes(x) ? x : null]),
          );
          return replies.every((b) =>
            play(
              act(s, { type: "SUBMIT_VOTES", ballots: { ...votes, ...b } }),
              depth,
            ),
          );
        });
      }
      case "mayorDecision": {
        const moves: Action[] = [
          ...ids(
            getLegalTargets(s, "mayorDecision", s.mayorId!, s.vote!.leaders),
          ),
          null,
        ].map((target) => ({ type: "MAYOR_DECISION", target }));
        return ids(pack(s)).includes(s.mayorId!)
          ? moves.some((a) => play(act(s, a), depth))
          : all(moves, s, depth);
      }
      default:
        throw Error(`Unerwartete Phase ${s.phase}`);
    }
  }
  return play(s0, nights);
}
