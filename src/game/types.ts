export const ROLES = [
  "werewolf",
  "villager",
  "seer",
  "witch",
  "hunter",
  "cupid",
  "thief",
  "bodyguard",
  "jester",
  "elder",
  "idiot",
  "bearTamer",
  "raven",
  "urwolf",
  "bigBadWolf",
  "whiteWolf",
  "wildChild",
  "sister",
  "fox",
  "scapegoat",
] as const;
/** Rollen, die als Wolf ausgeteilt werden und in der Wolfszahl enthalten sind. */
export const WOLF_ROLES = [
  "werewolf",
  "urwolf",
  "bigBadWolf",
  "whiteWolf",
] as const;
export type Role = (typeof ROLES)[number];
export type SpecialRole = Exclude<Role, "werewolf" | "villager">;
export type Team = "village" | "wolves" | "jester" | "lovers" | "white";
export type Cause =
  | "wolf_attack"
  | "witch_poison"
  | "day_vote"
  | "hunter_shot"
  | "heartbreak"
  | "moderator_correction";
export type Phase =
  | "deal"
  | "mayorElection"
  | "nightIntro"
  | "night"
  | "nightReview"
  | "resolution"
  | "dayDiscussion"
  | "dayVote"
  | "mayorDecision"
  | "succession"
  | "gameOver";
export type NightStep =
  | "thief"
  | "cupid"
  | "lovers"
  | "wildChild"
  | "sisters"
  | "seer"
  | "fox"
  | "bodyguard"
  | "werewolf"
  | "urwolf"
  | "bigBadWolf"
  | "whiteWolf"
  | "witch"
  | "raven";
export interface Config {
  names: string[];
  moderator: string;
  wolfCount: number;
  specialRoles: SpecialRole[];
  omitOneSpecial: boolean;
  seerMode: "exact" | "binary";
  cupidMode: "mixed" | "linked";
  revealRoleOnDeath: boolean;
  mayorEnabled: boolean;
  /** "tiebreak": eine Stimme plus Stichentscheid. "double": Stimme zählt doppelt. */
  mayorVote: "tiebreak" | "double";
  /** "last": erst wenn nur noch Wölfe leben. "early": sobald das Dorf sie nicht mehr aufhalten kann. */
  wolfWin: "last" | "early";
  cupidSelf: boolean;
  /** 0 bedeutet: ohne Diskussionstimer. */
  discussionSeconds: number;
  moderatorPin: string;
}
export interface Player {
  id: string;
  name: string;
  seat: number;
  initialRole: Role;
  role: Role;
  alive: boolean;
  deathRecord: null | { causes: Cause[]; phaseId: string };
}
export interface NightDraft {
  wolfTarget: string | null;
  guardTarget: string | null;
  seerTarget: string | null;
  heal: boolean;
  poisonTarget: string | null;
  ravenTarget: string | null;
  /** Der Urwolf infiziert das Rudelopfer, statt es zu töten. */
  infect: boolean;
  bigWolfTarget: string | null;
  whiteTarget: string | null;
  foxTarget: string | null;
}
export interface VoteState {
  kind: "mayor" | "day";
  runoff: boolean;
  candidates: string[];
  ballots: Record<string, string | null>;
  counts: Record<string, number>;
  leaders: string[];
  returnPhase: "nightIntro" | "dayDiscussion";
}
export interface Resolution {
  source: "night" | "day" | "correction";
  deaths: string[];
  hunters: string[];
  announced: boolean;
  jesterWinner: string | null;
  /** Dorfdepp, der bei der Tagesabstimmung enttarnt wurde und weiterlebt. */
  spared: string | null;
  returnPhase: "dayDiscussion" | "nightIntro";
}
export interface Result {
  kind:
    "village" | "wolves" | "lovers" | "jester" | "white" | "draw" | "aborted";
  winners: string[];
  reason: string;
}
export interface GameCore {
  schemaVersion: 1;
  gameId: string;
  revision: number;
  savedAt: string;
  config: Config;
  players: Player[];
  omittedRole: SpecialRole | null;
  reserveCards: Role[];
  thiefChoice: Role | null;
  dealIndex: number;
  phase: Phase;
  round: number;
  nightStep: NightStep | null;
  nightDraft: NightDraft;
  potions: { heal: boolean; poison: boolean };
  guardPreviousTarget: string | null;
  lovers: [string, string] | null;
  mayorId: string | null;
  deadMayorId: string | null;
  vote: VoteState | null;
  lastVote: { name: string; count: number }[];
  resolution: Resolution | null;
  hunterUsed: string[];
  /** Der Dorfälteste hat seinen ersten Wolfsangriff bereits überstanden. */
  elderHit: boolean;
  /** Enthüllter Dorfdepp: lebt weiter, darf aber nicht mehr abstimmen. */
  idiotRevealed: string | null;
  /** Vom Raben markiert: zwei zusätzliche Stimmen in der nächsten Tagesabstimmung. */
  ravenMark: string | null;
  /** Morgendliche Meldung des Bärenführers. null: kein lebender Bärenführer. */
  bearGrowl: boolean | null;
  /** Vom Urwolf infiziert oder als Wildes Kind verwandelt: gehören zum Rudel. */
  converted: string[];
  /** Seit dem letzten Nachtbeginn neu verwandelt, müssen privat davon erfahren. */
  newlyConverted: string[];
  infectUsed: boolean;
  /** Der Fuchs verliert seine Spürnase, wenn er einmal keinen Wolf findet. */
  foxPower: boolean;
  /** Vorbild des Wilden Kindes. */
  wildModel: string | null;
  /** Ergebnis der zuletzt abgeschlossenen Todesauflösung, öffentlich. */
  news: {
    round: number;
    source: "night" | "day" | "correction";
    deaths: string[];
    spared: string | null;
  } | null;
  eventLog: { text: string; round: number }[];
  processedActionIds: string[];
  timer: { remaining: number; endsAt: number | null };
  result: Result | null;
}
export interface GameState extends GameCore {
  undoHistory: GameCore[];
}
export type Action =
  | { type: "ACK_ROLE" }
  | { type: "BEGIN_NIGHT" }
  | {
      type: "NIGHT_ACTION";
      step: NightStep;
      target?: string | null;
      secondTarget?: string | null;
      reserveIndex?: number | null;
      heal?: boolean;
      poisonTarget?: string | null;
      infect?: boolean;
    }
  | { type: "CONFIRM_NIGHT" }
  | { type: "ANNOUNCE" }
  | { type: "HUNTER"; target: string | null }
  | { type: "FINISH_RESOLUTION" }
  | { type: "START_VOTE" }
  | { type: "ELECT_MAYOR" }
  | { type: "SUBMIT_VOTES"; ballots: Record<string, string | null> }
  | {
      type: "SUBMIT_COUNTS";
      counts: Record<string, number>;
      mayorChoice?: string | null;
    }
  | { type: "MAYOR_DECISION"; target: string | null }
  | { type: "SUCCESSOR"; target: string | null }
  | { type: "TIMER"; operation: "start" | "pause" | "add" | "end"; now: number }
  | { type: "CORRECT"; target: string; reason: string }
  | { type: "ABORT"; reason: string }
  | { type: "UNDO" };
export type Command = Action & { actionId: string; revision: number };
export type Random = (maxExclusive: number) => number;
