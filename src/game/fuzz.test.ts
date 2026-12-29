import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Action, Config, GameState } from "./types";
import { defaultConfig, seededRandom, specials, validateSetup } from "./setup";
import { createGame, reduceCommand } from "./reducer";
import {
  alive,
  getLegalTargets,
  getNightSchedule,
  toPublicView,
  voters,
} from "./rules";
import { parseGame } from "../storage/store";

type Rng = (max: number) => number;
const pick = <T>(rng: Rng, xs: T[]): T | undefined => xs[rng(xs.length || 1)];

function randomConfig(rng: Rng): Config {
  for (;;) {
    const n = 5 + rng(14);
    const c: Config = {
      ...defaultConfig(n),
      names: Array.from({ length: n }, (_, i) => `P${i + 1}`),
      wolfCount: 1 + rng(Math.floor((n - 1) / 2)),
      specialRoles: specials.filter(() => rng(100) < 45),
      omitOneSpecial: rng(2) === 0,
      seerMode: rng(2) ? "exact" : "binary",
      cupidMode: rng(2) ? "mixed" : "linked",
      revealRoleOnDeath: rng(2) === 0,
      mayorEnabled: rng(2) === 0,
      mayorVote: rng(2) ? "tiebreak" : "double",
      wolfWin: rng(2) ? "last" : "early",
      cupidSelf: rng(2) === 0,
      discussionSeconds: rng(2) ? 0 : 240,
    };
    if (!validateSetup(c).errors.length) return c;
  }
}

/** Eine zufällige, aber zulässige Entscheidung, wie sie der Moderator eingibt. */
function nextAction(s: GameState, rng: Rng): Action {
  const target = (kind: Parameters<typeof getLegalTargets>[1], id?: string) =>
    rng(8) === 0 ? null : (pick(rng, getLegalTargets(s, kind, id))?.id ?? null);
  switch (s.phase) {
    case "deal":
      return { type: "ACK_ROLE" };
    case "nightIntro":
      return { type: "BEGIN_NIGHT" };
    case "nightReview":
      return { type: "CONFIRM_NIGHT" };
    case "night": {
      const step = s.nightStep!;
      const item = getNightSchedule(s).find((x) => x.step === step)!;
      if (item.phantom || step === "lovers" || step === "sisters")
        return { type: "NIGHT_ACTION", step };
      if (step === "thief")
        return {
          type: "NIGHT_ACTION",
          step,
          reserveIndex: rng(3) === 0 ? null : rng(2),
        };
      if (step === "cupid") {
        const pool = getLegalTargets(s, "cupid");
        const first = pick(rng, pool)!;
        const second = pick(
          rng,
          pool.filter((p) => p.id !== first.id),
        )!;
        return {
          type: "NIGHT_ACTION",
          step,
          target: first.id,
          secondTarget: second.id,
        };
      }
      if (step === "urwolf")
        return {
          type: "NIGHT_ACTION",
          step,
          infect: !!s.nightDraft.wolfTarget && rng(2) === 0,
        };
      if (step === "witch") {
        const known = s.potions.heal && !s.nightDraft.infect;
        return {
          type: "NIGHT_ACTION",
          step,
          heal: known && !!s.nightDraft.wolfTarget && rng(3) === 0,
          poisonTarget:
            s.potions.poison && rng(4) === 0 ? target("witch") : null,
        };
      }
      return { type: "NIGHT_ACTION", step, target: target(step) };
    }
    case "resolution":
      if (!s.resolution!.announced) return { type: "ANNOUNCE" };
      return s.resolution!.hunters.length
        ? { type: "HUNTER", target: target("hunter", s.resolution!.hunters[0]) }
        : { type: "FINISH_RESOLUTION" };
    case "dayDiscussion":
      return s.config.mayorEnabled && !s.mayorId && rng(4) === 0
        ? { type: "ELECT_MAYOR" }
        : { type: "START_VOTE" };
    case "dayVote":
    case "mayorElection": {
      const v = s.vote!;
      if (rng(2)) {
        const ballots: Record<string, string | null> = {};
        for (const p of voters(s))
          ballots[p.id] =
            rng(6) === 0
              ? null
              : (pick(
                  rng,
                  getLegalTargets(
                    s,
                    v.kind === "mayor" ? "mayor" : "day",
                    p.id,
                    v.candidates,
                  ),
                )?.id ?? null);
        return { type: "SUBMIT_VOTES", ballots };
      }
      const counts: Record<string, number> = {};
      const pool = alive(s).filter((p) => v.candidates.includes(p.id));
      for (let i = rng(voters(s).length + 1); i > 0; i--) {
        const id = pick(rng, pool)!.id;
        counts[id] = (counts[id] ?? 0) + 1;
      }
      const double =
        v.kind === "day" && s.config.mayorVote === "double" && s.mayorId;
      return {
        type: "SUBMIT_COUNTS",
        counts,
        mayorChoice: double
          ? (pick(rng, getLegalTargets(s, "day", s.mayorId!, v.candidates))
              ?.id ?? null)
          : null,
      };
    }
    case "mayorDecision":
      return {
        type: "MAYOR_DECISION",
        target:
          rng(4) === 0
            ? null
            : (pick(
                rng,
                getLegalTargets(
                  s,
                  "mayorDecision",
                  s.mayorId!,
                  s.vote!.leaders,
                ),
              )?.id ?? null),
      };
    case "succession":
      return { type: "SUCCESSOR", target: target("successor") };
    case "gameOver":
      throw Error("Die Partie ist vorbei.");
  }
}

describe("Zufällige vollständige Partien", () => {
  // Jeder Zwischenstand muss speicherbar sein: Sonst hängt der Spieleabend.
  it("Alle Rollen und Hausregeln: kein Fehler, immer speicherbar, immer ein Ende", () => {
    const games = Number(process.env.FUZZ_GAMES ?? 400);
    const kinds = new Map<string, number>(),
      seen = new Map<string, number>();
    for (let seed = 1; seed <= games; seed++) {
      const rng = seededRandom(seed);
      let s = createGame(randomConfig(rng), rng);
      const log: string[] = [];
      let steps = 0;
      try {
        while (s.phase !== "gameOver") {
          if (++steps > 1500) throw Error("Die Partie findet kein Ende.");
          const a = nextAction(s, rng);
          log.push(`${s.phase}/${s.nightStep}: ${JSON.stringify(a)}`);
          s = reduceCommand(s, {
            ...a,
            actionId: `${seed}-${steps}`,
            revision: s.revision,
          });
          // Rückgängig-Verlauf klein halten, damit der Test schnell bleibt.
          s = { ...s, undoHistory: s.undoHistory.slice(-1) };
          parseGame(JSON.stringify(s));
          toPublicView(s);
        }
      } catch (e) {
        throw Error(
          `Seed ${seed}, Schritt ${steps}: ${(e as Error).message}\n${JSON.stringify(s.config)}\n${log.slice(-6).join("\n")}`,
        );
      }
      const count = (key: string, hit: boolean) =>
        hit && seen.set(key, (seen.get(key) ?? 0) + 1);
      kinds.set(s.result!.kind, (kinds.get(s.result!.kind) ?? 0) + 1);
      count("infiziert", s.infectUsed && s.converted.length > 0);
      count(
        "wildes Kind verwandelt",
        s.players.some(
          (p) => p.role === "wildChild" && s.converted.includes(p.id),
        ),
      );
      count("Dorfdepp enttarnt", !!s.idiotRevealed);
      count("Ältester getroffen", s.elderHit);
      count("Fuchs ohne Spürnase", !s.foxPower);
      count("Jäger geschossen", s.hunterUsed.length > 0);
      count("Dieb getauscht", !!s.thiefChoice);
      count(
        "Sündenbock",
        s.eventLog.some((e) => e.text.includes("Sündenbock")),
      );
    }
    expect([...kinds.values()].reduce((a, b) => a + b, 0)).toBe(games);
    // Der Test ist nur etwas wert, wenn auch die seltenen Fälle vorkommen.
    for (const kind of ["village", "wolves", "lovers", "jester", "white"])
      expect(kinds.get(kind) ?? 0, kind).toBeGreaterThan(0);
    expect([...seen.keys()].sort()).toEqual(
      [
        "infiziert",
        "wildes Kind verwandelt",
        "Dorfdepp enttarnt",
        "Ältester getroffen",
        "Fuchs ohne Spürnase",
        "Jäger geschossen",
        "Dieb getauscht",
        "Sündenbock",
      ].sort(),
    );
    if (process.env.FUZZ_OUT)
      writeFileSync(
        process.env.FUZZ_OUT,
        JSON.stringify([...kinds, ...seen], null, 1),
      );
  }, 600000);
});
