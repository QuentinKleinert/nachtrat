import { z } from "zod";
import { ROLES } from "../game/types";
import { houseRules, specials, isWolfRole } from "../game/setup";
import type { GameCore, GameState } from "../game/types";
import { validateSetup } from "../game/setup";
import { getNightSchedule, hasPower } from "../game/rules";
export const STORAGE_KEY = "nachtrat.game.v1";
const id = z.string().min(1).max(100);
const nullableId = id.nullable();
const role = z.enum(ROLES);
const phase = z.enum([
  "deal",
  "mayorElection",
  "nightIntro",
  "night",
  "nightReview",
  "resolution",
  "dayDiscussion",
  "dayVote",
  "mayorDecision",
  "succession",
  "gameOver",
]);
const special = z.enum(
  specials as [(typeof specials)[number], ...(typeof specials)[number][]],
);
export const config = z.object({
  names: z.array(z.string().min(1).max(24)).min(5).max(18),
  moderator: z.string().max(100),
  wolfCount: z.number().int(),
  specialRoles: z.array(special),
  omitOneSpecial: z.boolean(),
  omitCount: z.number().optional(),
  lockedRoles: z.array(special).optional(),
  thiefMode: z.enum(["steal", "reserve"]).optional(),
  piperMode: z.enum(["silent", "classic"]).optional(),
  wolfCubCount: z.number().int().optional(),
  knightMode: z.enum(["seat", "random"]).optional(),
  openStart: z.boolean().optional(),
  packHint: z.boolean().optional(),
  seerMode: z.enum(["exact", "alignment", "binary"]),
  cupidMode: z.enum(["mixed", "linked"]),
  revealRoleOnDeath: z.boolean(),
  mayorEnabled: z.boolean(),
  // Ältere Spielstände kennen diese Hausregeln noch nicht.
  mayorVote: z.enum(["tiebreak", "double"]).default("tiebreak"),
  wolfWin: z.enum(["last", "early"]).default("last"),
  cupidSelf: z.boolean().default(true),
  discussionSeconds: z.number().int(),
  moderatorPin: z.string().max(8),
});
const core = z.object({
  schemaVersion: z.literal(1),
  gameId: id,
  revision: z.number().int().nonnegative(),
  savedAt: z.iso.datetime(),
  config,
  players: z
    .array(
      z.object({
        id,
        name: z.string().min(1).max(24),
        seat: z.number().int().nonnegative(),
        initialRole: role,
        role,
        alive: z.boolean(),
        deathRecord: z
          .object({
            causes: z
              .array(
                z.enum([
                  "wolf_attack",
                  "witch_poison",
                  "day_vote",
                  "hunter_shot",
                  "heartbreak",
                  "rust",
                  "moderator_correction",
                ]),
              )
              .min(1),
            phaseId: id,
          })
          .nullable(),
      }),
    )
    .min(5)
    .max(18),
  omittedRole: special.nullable(),
  reserveCards: z.array(role).max(2),
  thiefChoice: role.nullable(),
  dealIndex: z.number().int().nonnegative(),
  phase,
  round: z.number().int().nonnegative(),
  nightStep: z
    .enum([
      "thief",
      "cupid",
      "lovers",
      "seer",
      "bodyguard",
      "werewolf",
      "witch",
      "raven",
      "wildChild",
      "sisters",
      "fox",
      "urwolf",
      "bigBadWolf",
      "whiteWolf",
      "wolfHound",
      "judge",
      "actor",
      "piper",
      "charmed",
      "stolen",
      "guest",
      "gravedigger",
    ])
    .nullable(),
  nightDraft: z.object({
    wolfTarget: nullableId,
    guardTarget: nullableId,
    seerTarget: nullableId,
    heal: z.boolean(),
    poisonTarget: nullableId,
    ravenTarget: nullableId.default(null),
    infect: z.boolean().default(false),
    bigWolfTarget: nullableId.default(null),
    whiteTarget: nullableId.default(null),
    foxTarget: nullableId.default(null),
    piperTargets: z.array(id).default([]),
    visitTarget: nullableId.default(null),
    bonusTarget: nullableId.default(null),
  }),
  potions: z.object({ heal: z.boolean(), poison: z.boolean() }),
  guardPreviousTarget: nullableId,
  lovers: z.tuple([id, id]).nullable(),
  mayorId: nullableId,
  deadMayorId: nullableId,
  vote: z
    .object({
      kind: z.enum(["mayor", "day"]),
      runoff: z.boolean(),
      candidates: z.array(id),
      ballots: z.record(id, nullableId),
      counts: z.record(id, z.number().int().nonnegative()),
      leaders: z.array(id),
      returnPhase: z.enum(["nightIntro", "dayDiscussion"]),
    })
    .nullable(),
  lastVote: z.array(
    z.object({ name: z.string(), count: z.number().int().nonnegative() }),
  ),
  resolution: z
    .object({
      source: z.enum(["night", "day", "correction"]),
      deaths: z.array(id),
      hunters: z.array(id),
      announced: z.boolean(),
      jesterWinner: nullableId,
      angelWinner: nullableId.default(null),
      spared: nullableId.default(null),
      returnPhase: z.enum(["nightIntro", "dayDiscussion"]),
    })
    .nullable(),
  hunterUsed: z.array(id),
  elderHit: z.boolean().default(false),
  idiotRevealed: nullableId.default(null),
  ravenMark: nullableId.default(null),
  bearGrowl: z.boolean().nullable().default(null),
  converted: z.array(id).default([]),
  newlyConverted: z.array(id).default([]),
  infectUsed: z.boolean().default(false),
  foxPower: z.boolean().default(true),
  wildModel: nullableId.default(null),
  charmed: z.array(id).default([]),
  rustTarget: nullableId.default(null),
  actorCards: z.array(role).max(3).default([]),
  actorRole: role.nullable().default(null),
  judgeUsed: z.boolean().default(false),
  dayVotes: z.number().int().nonnegative().default(0),
  angelActive: z.boolean().default(false),
  omittedRoles: z.array(special).optional(),
  prelude: z.boolean().default(false),
  theft: z.object({ thief: id, target: id, role }).nullable().default(null),
  lastHost: nullableId.default(null),
  revenge: z
    .array(z.object({ cub: id, night: z.number().int().positive() }))
    .max(2)
    .default([]),
  hintRole: special.nullable().default(null),
  luck: z.number().int().nonnegative().default(0),
  buried: z.array(id).default([]),
  news: z
    .object({
      round: z.number().int().nonnegative(),
      source: z.enum(["night", "day", "correction"]),
      deaths: z.array(id),
      spared: nullableId,
    })
    .nullable()
    .default(null),
  eventLog: z.array(
    z.object({ text: z.string().max(2000), round: z.number().int() }),
  ),
  processedActionIds: z.array(id),
  timer: z.object({
    remaining: z.number().nonnegative(),
    endsAt: z.number().nonnegative().nullable(),
  }),
  result: z
    .object({
      kind: z.enum([
        "village",
        "wolves",
        "lovers",
        "jester",
        "white",
        "piper",
        "angel",
        "draw",
        "aborted",
      ]),
      winners: z.array(id),
      reason: z.string(),
    })
    .nullable(),
});
const schema = core.extend({ undoHistory: z.array(core).max(160) });
/**
 * Ältere Partien behalten ihre Regeln: Dieb mit Reserve, klassischer
 * Flötenspieler und genau die Karten, die schon verteilt sind.
 */
function migrate(state: z.infer<typeof core>): GameCore {
  const c = state.config;
  return {
    ...state,
    omittedRoles:
      state.omittedRoles ?? (state.omittedRole ? [state.omittedRole] : []),
    config: {
      ...c,
      omitCount: c.omitCount ?? (c.omitOneSpecial ? 1 : 0),
      lockedRoles: c.lockedRoles ?? [],
      thiefMode: c.thiefMode ?? "reserve",
      piperMode: c.piperMode ?? "classic",
      wolfCubCount: c.wolfCubCount ?? 1,
      knightMode: c.knightMode ?? "seat",
      openStart: c.openStart ?? false,
      packHint: c.packHint ?? false,
    },
  };
}
export function parseGame(raw: string): GameState {
  const parsed = schema.parse(JSON.parse(raw));
  const s: GameState = {
    ...migrate(parsed),
    undoHistory: parsed.undoHistory.map(migrate),
  };
  for (const state of [s, ...s.undoHistory]) {
    if (validateSetup(state.config).errors.length)
      throw Error("Ungültige Spielkonfiguration.");
    const ids = new Set(state.players.map((p) => p.id));
    if (
      ids.size !== state.players.length ||
      state.players.length !== state.config.names.length ||
      state.dealIndex > state.players.length
    )
      throw Error("Ungültige Spielerliste.");
    if (
      state.players.filter((p) => isWolfRole(p.role)).length !==
      state.config.wolfCount
    )
      throw Error("Ungültige Wolfzahl.");
    const special = state.players
      .filter((p) => !["werewolf", "villager"].includes(p.role))
      .map((p) => p.role);
    // Nur Schwestern und Wolfsjunge kommen zweimal vor.
    if (
      special.some(
        (r) =>
          special.filter((x) => x === r).length >
          (r === "sister"
            ? 2
            : r === "wolfCub"
              ? houseRules(state.config).cubs
              : 1),
      )
    )
      throw Error("Doppelte Spezialrolle.");
    if (
      (state.phase === "resolution" && !state.resolution) ||
      (state.phase !== "resolution" && state.resolution)
    )
      throw Error("Ungültige Todesauflösung.");
    if (
      (state.phase === "night") !== !!state.nightStep &&
      state.phase === "night"
    )
      throw Error("Nachtschritt fehlt.");
    if (
      ["mayorElection", "dayVote", "mayorDecision", "succession"].includes(
        state.phase,
      ) &&
      !state.vote
    )
      throw Error("Wahlzustand fehlt.");
    if (state.phase === "gameOver" && !state.result)
      throw Error("Ergebnis fehlt.");
    const refs = [
      state.mayorId,
      state.deadMayorId,
      state.guardPreviousTarget,
      ...(state.lovers ?? []),
      state.nightDraft.wolfTarget,
      state.nightDraft.guardTarget,
      state.nightDraft.poisonTarget,
      state.nightDraft.seerTarget,
      state.nightDraft.ravenTarget,
      state.idiotRevealed,
      state.ravenMark,
      state.wildModel,
      state.rustTarget,
      state.lastHost,
      state.theft?.thief ?? null,
      state.theft?.target ?? null,
      ...state.revenge.map((r) => r.cub),
      ...state.buried,
      state.nightDraft.visitTarget,
      state.nightDraft.bonusTarget,
      ...state.charmed,
      ...state.nightDraft.piperTargets,
      state.nightDraft.bigWolfTarget,
      state.nightDraft.whiteTarget,
      state.nightDraft.foxTarget,
      ...state.converted,
      ...state.newlyConverted,
      state.resolution?.spared ?? null,
      ...(state.news?.deaths ?? []),
      state.news?.spared ?? null,
      ...(state.resolution?.deaths ?? []),
      ...(state.resolution?.hunters ?? []),
      ...(state.vote?.candidates ?? []),
      ...(state.vote?.leaders ?? []),
      ...Object.keys(state.vote?.ballots ?? {}),
      ...Object.values(state.vote?.ballots ?? {}),
      ...(state.result?.winners ?? []),
    ];
    if (refs.some((x) => x !== null && !ids.has(x)))
      throw Error("Spielstand enthält unbekannte Personen.");
    if (state.lovers && state.lovers[0] === state.lovers[1])
      throw Error("Ungültiges Liebespaar.");
    if (state.reserveCards.length !== 0 && state.reserveCards.length !== 2)
      throw Error("Ungültige Reservengröße.");
    if (state.reserveCards.some(isWolfRole)) throw Error("Wolf in Reserve.");
    if (state.phase === "deal" && state.dealIndex >= state.players.length)
      throw Error("Ungültige Kartenübergabe.");
    if (
      state.phase === "night" &&
      !getNightSchedule(state).some((x) => x.step === state.nightStep)
    )
      throw Error("Ungültiger Nachtschritt.");
    if (
      state.resolution?.hunters.some((id) => {
        const player = state.players.find((p) => p.id === id);
        return (
          !player ||
          player.alive ||
          !hasPower(state, player, "hunter") ||
          state.hunterUsed.includes(id)
        );
      })
    )
      throw Error("Ungültige Jägerwarteschlange.");
    if (state.players.some((p) => p.alive === !!p.deathRecord))
      throw Error("Todesstatus widersprüchlich.");
  }
  return s;
}
export function readGame(): {
  game: GameState | null;
  error: string | null;
  raw: string | null;
} {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    return { game: raw ? parseGame(raw) : null, error: null, raw };
  } catch {
    return {
      game: null,
      raw,
      error:
        "Der lokale Spielstand ist beschädigt, inkompatibel oder der Speicher ist nicht verfügbar. Exportiere die Rohdaten, importiere eine Sicherung oder beginne bewusst neu.",
    };
  }
}
export function saveGame(next: GameState, previous: GameState | null) {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (previous) {
    if (!raw)
      throw Error("Der gespeicherte Stand wurde entfernt. Bitte neu laden.");
    const current = parseGame(raw);
    if (
      current.gameId !== previous.gameId ||
      current.revision !== previous.revision
    )
      throw Error(
        "Ein anderer Tab hat den Spielstand geändert. Bitte neu laden.",
      );
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    throw Error(
      "Speichern fehlgeschlagen: Der Browserspeicher ist voll oder gesperrt. Die Aktion wurde nicht übernommen. Exportiere eine private Sicherung.",
    );
  }
}
export function downloadFile(text: string, name: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
