import type {
  Config,
  GameState,
  NightStep,
  Phase,
  Role,
} from "../src/game/types";

export const ENGINE_VERSION = "nachtrat-2026-12-09-online-3";
export const RULESET_VERSION = "nachtrat-2026-12-09b";
export type Settings = Omit<Config, "names" | "moderator" | "moderatorPin"> & {
  mode: "auto" | "moderated";
  /** "relaxed": ohne Zeitlimit, es geht weiter, sobald alle fertig sind. */
  pace: "relaxed" | "timed";
  nightSeconds: number;
  voteSeconds: number;
};
export interface Member {
  id: string;
  authId: string;
  name: string;
  ready: boolean;
  seat: number;
  lastSeen: number;
  sessionVersion: number;
  recoveryHash: string | null;
  playerId: string | null;
  /** Tischgerät: leitet und erzählt, spielt aber nicht mit. */
  spectator?: boolean;
}
export interface Choice {
  target?: string | null;
  secondTarget?: string | null;
  reserveIndex?: number | null;
  heal?: boolean;
  poisonTarget?: string | null;
  infect?: boolean;
}
export interface Submission {
  version: number;
  confirmed: boolean;
  choice: Choice;
}
export interface WindowState {
  id: string;
  phase: Phase;
  step: NightStep | null;
  startedAt: number;
  deadlineAt: number | null;
  paused: null | "manual" | "incomplete" | "moderator" | "version";
  remainingMs: number;
  /** Hat dieses Fenster ein Zeitlimit? */
  limit: boolean;
  /** Frühestes Ende eines Nachtschritts ohne Zeitlimit (verdeckt Scheinaufrufe). */
  earliestAt: number | null;
  /** Alle haben abgestimmt: Auswertung nach kurzer Bedenkzeit. */
  closingAt: number | null;
  ready: string[];
  actions: Record<string, Submission>;
}
export interface PlayState {
  engineVersion: string;
  rulesetVersion: string;
  game: GameState;
  window: WindowState;
  hints: Record<string, { round: number; text: string }[]>;
  audit: { at: number; by: string; text: string }[];
  history: Omit<PlayState, "history">[];
}
export interface Room {
  id: string;
  code: string;
  hostId: string;
  moderatorId: string | null;
  deputyId: string | null;
  settings: Settings;
  members: Member[];
  play: PlayState | null;
  createdAt: number;
  activityAt: number;
}
export interface Envelope {
  roomId: string;
  gameId: string | null;
  phaseId: string | null;
  commandId: string;
  commandType: string;
  expectedOwnActionVersion?: number;
  payload: Record<string, unknown>;
}
export interface Task {
  kind: "ack" | NightStep | "vote" | "hunter" | "mayorDecision" | "successor";
  targets: { id: string; name: string }[];
  reserve?: Role[];
  healAvailable?: boolean;
  poisonAvailable?: boolean;
  wolfTarget?: string | null;
}
export class GameError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}
export function fail(code: string, message: string, status = 409): never {
  throw new GameError(code, message, status);
}
