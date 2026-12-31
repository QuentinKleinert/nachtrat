import { describe, expect, it } from "vitest";
import { createGame } from "../game/reducer";
import {
  defaultConfig,
  isWolfRole,
  laptopConfig,
  seededRandom,
  specials,
} from "../game/setup";
import { getNightSchedule, startResolution, teamOf } from "../game/rules";
import type {
  Action,
  GameState,
  NightStep,
  Role,
  SpecialRole,
} from "../game/types";
import { parseGame } from "../storage/store";
import { getLegalTargets, reduceCommand, toPublicView } from "./game";
import { roleCard, thiefCard, timing } from "./cards";

function game(roles: SpecialRole[] = []) {
  const s = createGame(
    {
      ...defaultConfig(5),
      names: ["Anna", "Ben", "Clara", "David", "Emma"],
      wolfCount: 2,
      wolfWin: "early",
      specialRoles: roles,
      omitOneSpecial: false,
    },
    seededRandom(8),
  );
  s.phase = "nightReview";
  s.dealIndex = 5;
  s.round = 1;
  return s;
}
const player = (s: GameState, role: Role, i = 0) =>
  s.players.filter((p) => p.role === role)[i];
const go = (s: GameState, a: Action) =>
  reduceCommand(s, {
    ...a,
    actionId: crypto.randomUUID(),
    revision: s.revision,
  });
const finish = (s: GameState) =>
  go(go(s, { type: "ANNOUNCE" }), { type: "FINISH_RESOLUTION" });

describe("Laptop · vorzeitiger Wolfssieg", () => {
  it("spielt trotz des Raben-Todes die markierte Wahl aus", () => {
    let s = game(["raven"]);
    const wolf = player(s, "werewolf");
    s.nightDraft.ravenTarget = wolf.id;
    s.nightDraft.wolfTarget = player(s, "raven").id;
    s = finish(go(s, { type: "CONFIRM_NIGHT" }));
    expect(s.phase).toBe("dayDiscussion");
    expect(s.result).toBeNull();
    s = go(s, { type: "START_VOTE" });
    s = go(s, {
      type: "SUBMIT_COUNTS",
      counts: { [wolf.id]: 2, [player(s, "villager").id]: 2 },
    });
    expect(s.lastVote).toContainEqual({ name: wolf.name, count: 4 });
    expect(s.resolution?.deaths).toEqual([wolf.id]);
    expect(finish(s).result).toBeNull();
  });
  it.each(["tiebreak", "double"] as const)(
    "prüft den Sieg nach der Amtsübergabe erneut (%s)",
    (mayorVote) => {
      let s = game();
      s.config.mayorVote = mayorVote;
      s.mayorId = s.nightDraft.wolfTarget = player(s, "villager").id;
      s = finish(go(s, { type: "CONFIRM_NIGHT" }));
      expect(s.phase).toBe("succession");
      s = parseGame(JSON.stringify(s));
      const village = go(s, {
        type: "SUCCESSOR",
        target: player(s, "villager", 1).id,
      });
      expect(village.phase).toBe("dayDiscussion");
      expect(village.result).toBeNull();
      const wolf = go(s, {
        type: "SUCCESSOR",
        target: player(s, "werewolf").id,
      });
      expect(wolf.result?.kind).toBe("wolves");
      expect(go(wolf, { type: "UNDO" }).phase).toBe("succession");
      expect(go(s, { type: "SUCCESSOR", target: null }).result?.kind).toBe(
        "wolves",
      );
    },
  );
  it("beachtet die Markierung auch nach der Nachfolge", () => {
    let s = game(["raven"]);
    s.mayorId = s.nightDraft.wolfTarget = player(s, "raven").id;
    s.nightDraft.ravenTarget = player(s, "werewolf").id;
    s = finish(go(s, { type: "CONFIRM_NIGHT" }));
    expect(go(s, { type: "SUCCESSOR", target: null }).phase).toBe(
      "dayDiscussion",
    );
  });
  it("ein reines Rudel gewinnt auch ohne Nachfolger", () => {
    const s = game();
    s.mayorId = player(s, "villager").id;
    startResolution(
      s,
      "night",
      Object.fromEntries(
        s.players
          .filter((p) => p.role === "villager")
          .map((p) => [p.id, ["wolf_attack"]]),
      ),
      "dayDiscussion",
    );
    expect(finish(s).result?.kind).toBe("wolves");
  });
});
describe("Laptop · Nacht und Abstimmung", () => {
  it.each(["whiteWolf", "bigBadWolf"] as const)(
    "sperrt das unzulässige Ziel bei %s in Auswahl und Bestätigung",
    (step) => {
      const s = game([step, "cupid"]);
      s.phase = "night";
      s.round = 2;
      s.nightStep = step;
      const target = player(
        s,
        step === "whiteWolf" ? "werewolf" : "villager",
      ).id;
      if (step === "whiteWolf") s.lovers = [player(s, step).id, target];
      else s.nightDraft.wolfTarget = target;
      expect(getLegalTargets(s, step).map((p) => p.id)).not.toContain(target);
      expect(() => go(s, { type: "NIGHT_ACTION", step, target })).toThrow(
        "nicht zulässig",
      );
      expect(go(s, { type: "NIGHT_ACTION", step, target: null }).phase).toBe(
        "nightReview",
      );
    },
  );
  it("bietet nach dem Schuss nur die neu verwandelte Person an", () => {
    let s = game(["wildChild", "hunter", "urwolf"]);
    s.config.wolfWin = "last";
    s.wildModel = player(s, "villager").id;
    const child = player(s, "wildChild").id;
    s.nightDraft.wolfTarget = s.wildModel;
    s.nightDraft.infect = true;
    s.nightDraft.poisonTarget = player(s, "hunter").id;
    s = go(s, { type: "CONFIRM_NIGHT" });
    expect(s.newlyConverted).toEqual([s.wildModel]);
    s = go(s, { type: "ANNOUNCE" });
    s = go(s, { type: "HUNTER", target: s.wildModel });
    expect(s.newlyConverted).toEqual([child]);
    expect(teamOf(s, player(s, "wildChild"))).toBe("wolves");
    s = go(s, { type: "FINISH_RESOLUTION" });
    expect(s.newlyConverted).toEqual([]);
    expect(go(s, { type: "UNDO" }).newlyConverted).toEqual([child]);
  });
  it("zeigt einem zugleich vergifteten Opfer keinen Wechsel an", () => {
    const s = game(["urwolf", "witch"]);
    s.nightDraft.wolfTarget = s.nightDraft.poisonTarget = player(s, "witch").id;
    s.nightDraft.infect = true;
    expect(go(s, { type: "CONFIRM_NIGHT" }).newlyConverted).toEqual([]);
  });
  it("validiert die normale Hand und die Zusatzstimme gemeinsam", () => {
    let s = game();
    s.phase = "dayDiscussion";
    s.config.mayorVote = "double";
    s.mayorId = s.players[0].id;
    s = go(s, { type: "START_VOTE" });
    const target = s.players[1].id;
    const c = { type: "SUBMIT_COUNTS", counts: { [target]: 1 } } as const;
    expect(() => go(s, { ...c, mayorChoice: s.players[2].id })).toThrow(
      "normale Hand",
    );
    expect(() =>
      go(s, { ...c, counts: { [target]: 5 }, mayorChoice: null }),
    ).toThrow("weniger");
    expect(go(s, { ...c, mayorChoice: null }).lastVote).toEqual([
      { name: "Ben", count: 1 },
    ]);
    expect(go(s, { ...c, mayorChoice: target }).lastVote).toEqual([
      { name: "Ben", count: 2 },
    ]);
  });
  it("gibt keine Freitexte, Rollenlisten oder Stimmzettel in der öffentlichen Schlussansicht aus", () => {
    const s = game(["witch", "cupid"]);
    const v = toPublicView(go(s, { type: "ABORT", reason: "geheime Notiz" }));
    expect(v.result).toEqual({
      title: "Diese Geschichte endet hier.",
      winners: [],
    });
    expect(JSON.stringify(v)).not.toMatch(
      /geheime Notiz|witch|cupid|ballots|potions|lovers|moderatorPin/,
    );
  });
  it("nennt für Schwestern nur die Begegnung und für den Raben ein passendes Zeitfenster", () => {
    const { config } = game(["sister", "raven"]);
    expect(roleCard("sister", config).description).not.toContain("vertrauen");
    expect(thiefCard("sister", config).text).toBe(
      roleCard("sister", config).description,
    );
    expect(timing("raven", laptopConfig(8))).not.toContain("als Letztes");
  });
});
it("alle 378 Zweierkombinationen halten die Nachtfolge auch bei Auslassung ein", () => {
  const first: NightStep[] = [
    "thief",
    "wolfHound",
    "cupid",
    "lovers",
    "wildChild",
    "sisters",
    "judge",
  ];
  const rest: NightStep[] = [
    "gravedigger",
    "seer",
    "fox",
    "actor",
    "bodyguard",
    "guest",
    "werewolf",
    "urwolf",
    "bigBadWolf",
    "whiteWolf",
    "witch",
    "raven",
    "piper",
    "charmed",
  ];
  const owner = (step: NightStep) =>
    step === "lovers"
      ? "cupid"
      : step === "sisters"
        ? "sister"
        : step === "charmed"
          ? "piper"
          : step === "stolen"
            ? "thief"
            : step;
  let combos = 0;
  for (const [i, r] of specials.entries())
    for (const other of specials.slice(i + 1)) {
      combos++;
      for (const n of [5, 8, 12, 18])
        for (const omitOneSpecial of [true, false])
          for (const mayorEnabled of [true, false]) {
            const specialRoles = [r, other];
            const wolfCount = Math.min(3, Math.floor((n - 1) / 2));
            // Zum Wolfsjungen gehört ein normaler Werwolf. Neben einem weiteren
            // Sonderwolf reichen zwei Wölfe dafür nicht.
            if (
              wolfCount < 3 &&
              specialRoles.includes("wolfCub") &&
              specialRoles.every(isWolfRole)
            )
              continue;
            const s = createGame(
              {
                ...defaultConfig(n),
                names: Array.from({ length: n }, (_, k) => "P" + k),
                specialRoles,
                wolfCount,
                mayorEnabled,
                omitOneSpecial,
              },
              seededRandom(combos + n),
            );
            for (const round of [1, 2, 3]) {
              s.round = round;
              const expected = (
                round === 1 ? [...first, ...rest] : rest
              ).filter(
                (step) =>
                  (step !== "whiteWolf" || round === 2) &&
                  // In Nacht 1 ist nur nach dem Tag des Engels jemand tot.
                  (step !== "gravedigger" ||
                    round > 1 ||
                    specialRoles.includes("angel")) &&
                  (step === "werewolf" ||
                    specialRoles.includes(owner(step) as SpecialRole)),
              );
              const plan = getNightSchedule(s);
              expect(plan.map((item) => item.step)).toEqual(expected);
              if (s.omittedRole)
                expect(
                  plan
                    .filter((x) => owner(x.step) === s.omittedRole)
                    .every((x) => x.phantom),
                ).toBe(true);
            }
          }
    }
  expect(combos).toBe(378);
});
it("alle 378 Paare mit den neuen Regeln: Diebstahl zuerst, stiller Zauber vor der Jagd", () => {
  const sequence: NightStep[] = [
    "thief",
    "stolen",
    "wolfHound",
    "cupid",
    "lovers",
    "wildChild",
    "sisters",
    "judge",
    "gravedigger",
    "seer",
    "fox",
    "actor",
    "bodyguard",
    "guest",
    "piper",
    "werewolf",
    "urwolf",
    "bigBadWolf",
    "whiteWolf",
    "witch",
    "raven",
  ];
  const owner: Partial<Record<NightStep, SpecialRole>> = {
    stolen: "thief",
    lovers: "cupid",
    sisters: "sister",
  };
  let combos = 0;
  for (const [i, r] of specials.entries())
    for (const other of specials.slice(i + 1)) {
      combos++;
      const pair = [r, other];
      for (const omitCount of [0, 1, 2]) {
        const s = createGame(
          {
            ...laptopConfig(9),
            names: Array.from({ length: 9 }, (_, k) => "P" + k),
            specialRoles: pair,
            wolfCount: 3,
            omitCount,
          },
          seededRandom(combos),
        );
        expect(s.omittedRoles).toHaveLength(omitCount);
        for (const round of [1, 2]) {
          s.round = round;
          const plan = getNightSchedule(s);
          expect(plan.map((x) => x.step)).toEqual(
            sequence.filter((step, k) => {
              if (round > 1 && k < 8) return false;
              if (step === "werewolf") return true;
              if (step === "whiteWolf" && round === 1) return false;
              if (
                step === "gravedigger" &&
                round === 1 &&
                !pair.includes("angel")
              )
                return false;
              // Mit dem Engel war der Diebstahl schon vor dem ersten Tag.
              if (k < 2 && pair.includes("angel")) return false;
              return pair.includes(owner[step] ?? (step as SpecialRole));
            }),
          );
          for (const x of plan)
            if (
              s.omittedRoles.includes(owner[x.step] ?? (x.step as SpecialRole))
            )
              expect(x.phantom, x.step).toBe(true);
        }
      }
    }
  expect(combos).toBe(378);
});
