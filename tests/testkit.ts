// Hilfen für Regel-Tests: feste Karten statt Zufall, gleiche Befehle wie am Laptop.
import type {
  Action,
  Config,
  GameState,
  NightDraft,
  Role,
} from "../src/game/types";
import { createGame, emptyNight } from "../src/game/reducer";
import { laptopConfig, seededRandom } from "../src/game/setup";
import { reduceCommand } from "../src/laptop/game";

export const NAMES = [
  "Ada",
  "Ben",
  "Clara",
  "Dario",
  "Eva",
  "Finn",
  "Greta",
  "Hugo",
  "Ida",
  "Jonas",
  "Klara",
  "Leon",
  "Mia",
  "Noah",
  "Olga",
  "Paul",
  "Rosa",
  "Sven",
];
export const setup = (n: number, c: Partial<Config> = {}): Config => ({
  ...laptopConfig(n),
  names: NAMES.slice(0, n),
  specialRoles: [],
  mayorEnabled: false,
  ...c,
});
/** Partie mit genau diesen Karten in Sitzreihenfolge. IDs sind "0", "1", … */
export function table(roles: Role[], c: Partial<Config> = {}): GameState {
  const special = [
    ...new Set(roles.filter((r) => r !== "werewolf" && r !== "villager")),
  ] as Config["specialRoles"];
  const wolves = roles.filter((r) =>
    ["werewolf", "urwolf", "bigBadWolf", "whiteWolf", "wolfCub"].includes(r),
  ).length;
  const s = createGame(
    setup(roles.length, {
      wolfCount: wolves,
      specialRoles: special,
      wolfCubCount: roles.filter((r) => r === "wolfCub").length || 1,
      ...c,
    }),
    seededRandom(7),
  );
  s.players.forEach((p, i) => {
    p.id = String(i);
    p.role = p.initialRole = roles[i];
  });
  s.dealIndex = roles.length;
  s.phase = "nightIntro";
  return s;
}
export const act = (s: GameState, a: Action): GameState =>
  reduceCommand(s, {
    ...a,
    actionId: crypto.randomUUID(),
    revision: s.revision,
  });
/** Löst eine Nacht mit genau diesen Entscheidungen auf. */
export function dawn(
  s: GameState,
  draft: Partial<NightDraft>,
  round = Math.max(1, s.round),
): GameState {
  const night = structuredClone(s);
  night.phase = "nightReview";
  night.nightStep = null;
  night.round = round;
  night.nightDraft = { ...emptyNight(), ...draft };
  return act(night, { type: "CONFIRM_NIGHT" });
}
/** Ansage und alle Schüsse, danach die Siegprüfung. */
export function settle(
  s: GameState,
  shots: Record<string, string | null> = {},
): GameState {
  s = act(s, { type: "ANNOUNCE" });
  while (s.resolution?.hunters.length)
    s = act(s, {
      type: "HUNTER",
      target: shots[s.resolution.hunters[0]] ?? null,
    });
  return s.resolution ? act(s, { type: "FINISH_RESOLUTION" }) : s;
}
/** Das Dorf wählt genau diese Person ab, einschließlich aller Folgen. */
export function lynch(
  s: GameState,
  target: string,
  shots?: Record<string, string | null>,
): GameState {
  if (s.phase === "dayDiscussion") s = act(s, { type: "START_VOTE" });
  return settle(
    act(s, { type: "SUBMIT_COUNTS", counts: { [target]: 1 } }),
    shots,
  );
}
/** Springt zu einem Schritt der laufenden Nacht. */
export function at(
  s: GameState,
  step: GameState["nightStep"],
  round = Math.max(1, s.round),
): GameState {
  return { ...structuredClone(s), phase: "night", nightStep: step, round };
}
export const dead = (s: GameState) =>
  s.players.filter((p) => !p.alive).map((p) => p.id);
export const roleOf = (s: GameState, id: string) =>
  s.players.find((p) => p.id === id)!.role;
export function kill(s: GameState, ...ids: string[]) {
  s.players.forEach((p) => {
    if (!ids.includes(p.id)) return;
    p.alive = false;
    p.deathRecord = { causes: ["day_vote"], phaseId: "test" };
  });
  return s;
}
