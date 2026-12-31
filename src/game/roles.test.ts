// Regression nach Rollen: je ein positiver Fall und ein Gegenfall.
import { describe, expect, it } from "vitest";
import type { GameState, Role } from "./types";
import {
  bearGrowl,
  evaluateVictory,
  foxInformation,
  getNightSchedule,
  newlyDead,
  seerInformation,
  witchInformation,
} from "./rules";
import { canJudge } from "./reducer";
import { getLegalTargets } from "../laptop/game";
import {
  act,
  at,
  dawn,
  dead,
  kill,
  lynch,
  roleOf,
  settle,
  table,
} from "../../tests/testkit";

const V: Role = "villager";
const day = (s: GameState, round = 1) => {
  s.phase = "dayDiscussion";
  s.round = round;
  return s;
};
const ids = (
  s: GameState,
  ...a: Parameters<typeof getLegalTargets> extends [unknown, ...infer R]
    ? R
    : never
) => getLegalTargets(s, ...a).map((p) => p.id);
const step = (s: GameState, name: NonNullable<GameState["nightStep"]>) =>
  getNightSchedule(s).find((x) => x.step === name);

describe("Gemeinsame Rollen", () => {
  it("R01 Werwolf", () => {
    const s = table(["werewolf", "werewolf", "cupid", V, V, V, V]);
    s.lovers = ["0", "3"];
    expect(ids(s, "werewolf")).toEqual(["2", "3", "4", "5", "6"]);
    kill(s, "1");
    expect(ids(s, "werewolf")).not.toContain("3");
    expect(() =>
      act(at(s, "werewolf"), {
        type: "NIGHT_ACTION",
        step: "werewolf",
        target: "3",
      }),
    ).toThrow("nicht zulässig");
  });
  it("R02 Dorfbewohner", () => {
    const s = day(table(["werewolf", V, V, V, V]));
    expect(getNightSchedule(at(s, null)).some((x) => x.actorId === "1")).toBe(
      false,
    );
    const next = act(act(s, { type: "START_VOTE" }), {
      type: "SUBMIT_VOTES",
      ballots: { "0": null, "1": "0", "2": "0", "3": null, "4": null },
    });
    kill(next, "1");
    expect(settle(next).result).toMatchObject({
      kind: "village",
      winners: ["1", "2", "3", "4"],
    });
  });
  it("R03 Seherin", () => {
    const s = table(["seer", "jester", "witch", "werewolf", V, V]);
    const see = (mode: "exact" | "alignment" | "binary", id: string) => {
      s.config.seerMode = mode;
      return seerInformation(s, id);
    };
    expect(see("exact", "1")).toBe("Jester");
    expect(see("alignment", "1")).toBe("Böse");
    expect(see("binary", "1")).toBe("kein Werwolf");
    expect(see("alignment", "2")).toBe("Gut");
    s.converted = ["2"];
    expect(see("alignment", "2")).toBe("Böse");
    expect(see("binary", "2")).toBe("Werwolf");
    expect(see("exact", "2")).toContain("Werwolf");
    expect(ids(s, "seer")).not.toContain("0");
  });
  it("R04 Hexe", () => {
    let s = at(table(["witch", "werewolf", V, V, V, V, V]), "witch");
    s.nightDraft.wolfTarget = "2";
    expect(witchInformation(s).wolfTarget).toBe("2");
    s = act(s, {
      type: "NIGHT_ACTION",
      step: "witch",
      heal: true,
      poisonTarget: "3",
    });
    s = settle(act(s, { type: "CONFIRM_NIGHT" }));
    expect(dead(s)).toEqual(["3"]);
    expect(s.potions).toEqual({ heal: false, poison: false });
    const again = at(s, "witch", 2);
    again.nightDraft.wolfTarget = "4";
    expect(witchInformation(again).wolfTarget).toBeNull();
    for (const more of [{ heal: true }, { poisonTarget: "5" }])
      expect(() =>
        act(again, { type: "NIGHT_ACTION", step: "witch", ...more }),
      ).toThrow();
  });
  it("R05 Jäger", () => {
    const s = table(["hunter", "werewolf", "cupid", V, V, V, V]);
    s.lovers = ["0", "3"];
    const hit = act(dawn(s, { wolfTarget: "0" }), { type: "ANNOUNCE" });
    expect(hit.resolution!.hunters).toEqual(["0"]);
    expect(() => act(hit, { type: "HUNTER", target: "3" })).toThrow();
    const shot = act(hit, { type: "HUNTER", target: "4" });
    expect(() => act(shot, { type: "HUNTER", target: "5" })).toThrow();
    expect(dead(act(hit, { type: "HUNTER", target: null }))).toEqual([
      "0",
      "3",
    ]);
    // Bleibt nur der Partner übrig, entfällt der Schuss ohne Dialog.
    const last = kill(table(["hunter", "werewolf", V, V, V]), "2", "3", "4");
    last.lovers = ["0", "1"];
    expect(lynch(day(last), "0").result?.kind).toBe("draw");
  });
  it("R06 Amor", () => {
    const s = table(["cupid", "werewolf", V, V, V, V]);
    const love = (target: string, secondTarget: string, self = true) => {
      const n = at(s, "cupid");
      n.config.cupidSelf = self;
      return act(n, {
        type: "NIGHT_ACTION",
        step: "cupid",
        target,
        secondTarget,
      });
    };
    expect(love("0", "1").lovers).toEqual(["0", "1"]);
    expect(() => love("0", "1", false)).toThrow();
    expect(() => love("2", "2")).toThrow();
    expect(step(at(s, null, 2), "cupid")).toBeUndefined();
    const end = kill(love("1", "2"), "0", "3", "4", "5");
    expect(evaluateVictory(end)?.kind).toBe("lovers");
    end.config.cupidMode = "linked";
    expect(evaluateVictory(end)?.kind).toBe("draw");
  });
  it("R07 Dieb", () => {
    const steal = act(at(table(["thief", "seer", "werewolf", V, V]), "thief"), {
      type: "NIGHT_ACTION",
      step: "thief",
      target: "1",
    });
    expect([roleOf(steal, "0"), roleOf(steal, "1")]).toEqual(["seer", V]);
    expect(() =>
      act(steal, { type: "NIGHT_ACTION", step: "thief", target: "2" }),
    ).toThrow("bereits abgeschlossen");
    const old = at(
      table(["thief", "werewolf", V, V, V], { thiefMode: "reserve" }),
      "thief",
    );
    old.reserveCards = ["witch", "villager"];
    const keep = act(old, { type: "NIGHT_ACTION", step: "thief" });
    expect(roleOf(keep, "0")).toBe("thief");
    const take = act(old, {
      type: "NIGHT_ACTION",
      step: "thief",
      reserveIndex: 0,
    });
    expect(roleOf(take, "0")).toBe("witch");
    expect(take.reserveCards).toEqual(["thief", "villager"]);
    expect(step(take, "stolen")).toBeUndefined();
  });
  it("R08 Leibwächter", () => {
    const s = table(["bodyguard", "werewolf", "witch", "urwolf", V, V, V]);
    expect(ids(s, "bodyguard")).toContain("0");
    s.guardPreviousTarget = "0";
    expect(ids(s, "bodyguard")).not.toContain("0");
    const guard = (d: Parameters<typeof dawn>[1]) =>
      dawn(s, { guardTarget: "4", ...d }, 2);
    expect(dead(guard({ wolfTarget: "4" }))).toEqual([]);
    expect(guard({ wolfTarget: "4", infect: true }).converted).toEqual([]);
    expect(dead(guard({ poisonTarget: "4" }))).toEqual(["4"]);
    s.rustTarget = "4";
    expect(dead(guard({}))).toEqual(["4"]);
  });
  it("R09 Jester", () => {
    const s = () => table(["jester", "werewolf", "cupid", "hunter", V, V, V]);
    expect(lynch(day(s()), "0").result).toMatchObject({
      kind: "jester",
      winners: ["0"],
    });
    expect(settle(dawn(s(), { poisonTarget: "0" })).result).toBeNull();
    expect(lynch(day(s()), "3", { "3": "0" }).result).toBeNull();
    const pair = day(s());
    pair.lovers = ["0", "4"];
    expect(lynch(pair, "0").result?.kind).not.toBe("jester");
  });
  it("R10 Dorfältester", () => {
    const s = table(["elder", "werewolf", "witch", "bodyguard", V, V, V]);
    const hit = dawn(s, { wolfTarget: "0" });
    expect([dead(hit), hit.elderHit]).toEqual([[], true]);
    expect(dead(dawn(settle(hit), { wolfTarget: "0" }, 2))).toEqual(["0"]);
    for (const d of [{ guardTarget: "0" }, { heal: true }])
      expect(dawn(s, { wolfTarget: "0", ...d }).elderHit).toBe(false);
    expect(dead(dawn(s, { poisonTarget: "0" }))).toEqual(["0"]);
  });
  it("R11 Dorfdepp", () => {
    const s = day(
      table(["idiot", "werewolf", V, V, V, V], { mayorEnabled: true }),
    );
    s.mayorId = "0";
    let next = lynch(s, "0");
    expect([dead(next), next.idiotRevealed, next.mayorId]).toEqual([
      [],
      "0",
      null,
    ]);
    expect(next.phase).toBe("succession");
    expect(() => act(next, { type: "SUCCESSOR", target: "0" })).toThrow();
    next = act(next, { type: "SUCCESSOR", target: "2" });
    expect(dead(lynch(day(next, 2), "0"))).toEqual(["0"]);
    expect(dead(dawn(s, { wolfTarget: "0" }))).toEqual(["0"]);
  });
  it("R12 Bärenführer", () => {
    const s = table(["bearTamer", V, "werewolf", V, V, V]);
    expect(bearGrowl(s)).toBe(false);
    kill(s, "1");
    expect(bearGrowl(s)).toBe(true);
    const turned = table(["bearTamer", V, V, "werewolf", V, V]);
    turned.converted = ["5"];
    expect(bearGrowl(turned)).toBe(true);
    kill(turned, "0");
    expect(bearGrowl(turned)).toBeNull();
  });
  it("R12 – ein Jägerschuss am Morgen ändert das Brummen nicht mehr", () => {
    const s = table(["bearTamer", "werewolf", "hunter", V, V, V, "werewolf"]);
    const hit = dawn(s, { wolfTarget: "2" });
    expect(hit.bearGrowl).toBe(true);
    const shot = settle(hit, { "2": "1" });
    expect(shot.bearGrowl).toBe(true);
  });
  it("R13 Rabe", () => {
    const s = table(["raven", "werewolf", V, V, V, V, V]);
    expect(ids(s, "raven")).not.toContain("0");
    const marked = settle(dawn(s, { ravenTarget: "2", wolfTarget: "0" }));
    expect([dead(marked), marked.ravenMark]).toEqual([["0"], "2"]);
    const vote = act(marked, { type: "START_VOTE" });
    const tie = act(vote, { type: "SUBMIT_COUNTS", counts: { "3": 2 } });
    expect(tie.lastVote).toContainEqual({ name: "Clara", count: 2 });
    expect(tie.vote!.runoff).toBe(true);
    const runoff = act(tie, { type: "SUBMIT_COUNTS", counts: { "3": 1 } });
    expect(runoff.resolution!.deaths).toEqual(["3"]);
    expect(dawn(s, { ravenTarget: "2", wolfTarget: "2" }).ravenMark).toBeNull();
  });
  it("R14 Urwolf", () => {
    const s = table(["urwolf", "werewolf", "bodyguard", "witch", V, V, V]);
    const steps = getNightSchedule(at(s, null)).map((x) => x.step);
    expect(steps.indexOf("urwolf")).toBe(steps.indexOf("werewolf") + 1);
    expect(() =>
      act(at(s, "urwolf"), {
        type: "NIGHT_ACTION",
        step: "urwolf",
        infect: true,
      }),
    ).toThrow("Ohne Rudelopfer");
    const hit = dawn(s, { wolfTarget: "4", infect: true });
    expect([hit.converted, hit.newlyConverted, dead(hit)]).toEqual([
      ["4"],
      ["4"],
      [],
    ]);
    const guarded = dawn(s, {
      wolfTarget: "4",
      infect: true,
      guardTarget: "4",
    });
    expect([guarded.converted, guarded.infectUsed]).toEqual([[], true]);
    expect(
      dead(dawn(s, { wolfTarget: "4", infect: true, poisonTarget: "4" })),
    ).toEqual(["4"]);
  });
  it("R15 Großer böser Wolf", () => {
    const s = table(["bigBadWolf", "werewolf", "cupid", "witch", V, V, V]);
    s.lovers = ["0", "4"];
    const n = at(s, "bigBadWolf");
    n.nightDraft.wolfTarget = "5";
    expect(ids(n, "bigBadWolf")).toEqual(["2", "3", "6"]);
    expect(
      dead(dawn(s, { wolfTarget: "5", heal: true, bigWolfTarget: "6" })),
    ).toEqual(["6"]);
    expect(dead(dawn(s, { bigWolfTarget: "6", guardTarget: "6" }))).toEqual([]);
    kill(n, "1");
    expect(step(n, "bigBadWolf")!.phantom).toBe(true);
  });
  it("R16 Weißer Werwolf", () => {
    const s = table(["whiteWolf", "werewolf", "werewolf", V, V, V, V]);
    s.lovers = ["0", "1"];
    expect(step(at(s, null, 1), "whiteWolf")).toBeUndefined();
    expect(ids(at(s, null, 2), "whiteWolf")).toEqual(["2"]);
    s.lovers = null;
    const last = kill(s, "1", "2", "3", "4", "5", "6");
    expect(evaluateVictory(last)).toMatchObject({
      kind: "white",
      winners: ["0"],
    });
  });
  it("R17 Wildes Kind", () => {
    const s = table(["wildChild", "seer", "werewolf", "cupid", V, V, V]);
    expect(ids(s, "wildChild")).not.toContain("0");
    s.wildModel = "1";
    const turned = dawn(s, { wolfTarget: "1" });
    expect(turned.converted).toEqual(["0"]);
    expect(settle(turned).converted).toEqual(["0"]);
    s.lovers = ["0", "1"];
    const both = dawn(s, { wolfTarget: "1" });
    expect([dead(both), both.converted]).toEqual([["0", "1"], []]);
  });
  it("R18 Schwestern", () => {
    let s = at(table(["thief", "sister", "sister", "werewolf", V, V]), "thief");
    s = act(s, { type: "NIGHT_ACTION", step: "thief", target: "1" });
    expect(
      s.players.filter((p) => p.role === "sister").map((p) => p.id),
    ).toEqual(["0", "2"]);
    expect(step(s, "sisters")!.phantom).toBe(false);
    expect(step({ ...s, round: 2 }, "sisters")).toBeUndefined();
  });
  it("R19 Fuchs", () => {
    const s = table(["fox", V, V, "werewolf", V, V]);
    expect(foxInformation(s, "2")).toBe(true);
    expect(foxInformation(s, "1")).toBe(false);
    const sniff = (target: string | null) =>
      act(at(s, "fox"), { type: "NIGHT_ACTION", step: "fox", target });
    expect(sniff("2").foxPower).toBe(true);
    expect(sniff("1").foxPower).toBe(false);
    expect(sniff(null).foxPower).toBe(true);
    expect(ids(s, "fox")).not.toContain("0");
  });
  it("R20 Sündenbock", () => {
    const s = day(
      table(["scapegoat", "werewolf", V, V, V, V], { mayorEnabled: true }),
    );
    s.mayorId = "2";
    const vote = act(s, { type: "START_VOTE" });
    const tie = act(vote, {
      type: "SUBMIT_COUNTS",
      counts: { "3": 2, "4": 2 },
    });
    expect(tie.resolution!.deaths).toEqual(["0"]);
    const none = act(vote, { type: "SUBMIT_COUNTS", counts: {} });
    expect(none.resolution!.deaths).toEqual([]);
    const mayor = day(
      table(["scapegoat", "werewolf", V, V, V], { mayorEnabled: true }),
    );
    const election = act(act(mayor, { type: "ELECT_MAYOR" }), {
      type: "SUBMIT_COUNTS",
      counts: { "2": 1, "3": 1 },
    });
    expect([election.vote!.runoff, dead(election)]).toEqual([true, []]);
  });
});

describe("Laptop-Rollen", () => {
  it("R21 Flötenspieler", () => {
    const s = table(["piper", "werewolf", V, V, V]);
    expect(step(at(s, null), "charmed")).toBeUndefined();
    s.config.piperMode = "classic";
    s.charmed = ["1"];
    expect(step(at(s, null), "charmed")!.phantom).toBe(false);
    s.charmed = ["1", "2", "3", "4"];
    expect(evaluateVictory(s)?.kind).toBe("piper");
  });
  it("R22 Ritter der rostigen Klinge", () => {
    const s = table(["knight", V, V, "werewolf", "werewolf", V, V, "witch"]);
    const bitten = dawn(s, { wolfTarget: "0" });
    expect(bitten.rustTarget).toBe("3");
    expect(dawn(s, { poisonTarget: "0" }).rustTarget).toBeNull();
    const next = settle(bitten);
    expect(dead(dawn(next, { guardTarget: "3" }, 2))).toEqual(["0", "3"]);
    // Stirbt das Ziel vorher, rückt niemand nach.
    const lynched = lynch(next, "3");
    expect(dead(dawn(lynched, {}, 2))).toEqual(["0", "3"]);
  });
  it("R22 – ausgeloster Wolf bleibt nach Zurück und Neuladen derselbe", () => {
    const roles: Role[] = [
      "knight",
      "werewolf",
      V,
      "werewolf",
      V,
      "werewolf",
      V,
      V,
    ];
    const s = table(roles, { knightMode: "random" });
    const found = new Set<string>();
    for (let luck = 0; luck < 9; luck++) {
      s.luck = luck;
      const first = dawn(s, { wolfTarget: "0" }).rustTarget!;
      expect(dawn(s, { wolfTarget: "0" }).rustTarget).toBe(first);
      found.add(first);
    }
    expect([...found].sort()).toEqual(["1", "3", "5"]);
  });
  it("R23 Wolfshund", () => {
    const s = at(
      table(["wolfHound", "werewolf", "cupid", V, V, V]),
      "wolfHound",
    );
    const steps = getNightSchedule(s).map((x) => x.step);
    expect(steps.indexOf("wolfHound")).toBeLessThan(steps.indexOf("cupid"));
    const pick = (join: boolean) =>
      act(s, { type: "NIGHT_ACTION", step: "wolfHound", join });
    expect(ids(pick(true), "werewolf")).not.toContain("0");
    expect(ids(pick(false), "werewolf")).toContain("0");
    expect(step(at(s, null, 2), "wolfHound")).toBeUndefined();
  });
  it("R24 Gaukler", () => {
    const s = at(table(["actor", "werewolf", V, V, V]), "actor");
    s.actorCards = ["bodyguard", "hunter", "fox"];
    const play = act(s, {
      type: "NIGHT_ACTION",
      step: "actor",
      card: "hunter",
    });
    expect([play.actorCards, play.actorRole]).toEqual([
      ["bodyguard", "fox"],
      "hunter",
    ]);
    const skip = act(s, { type: "NIGHT_ACTION", step: "actor", card: null });
    expect(skip.actorCards).toHaveLength(3);
    const again = at(play, "actor", 2);
    expect(() =>
      act(again, { type: "NIGHT_ACTION", step: "actor", card: "hunter" }),
    ).toThrow("nicht mehr");
  });
  it("R25 Stotternder Richter", () => {
    const s = day(table(["judge", "werewolf", V, V, V, V, V]));
    const voted = lynch(s, "2");
    expect(canJudge(voted)).toBe(true);
    const second = act(voted, { type: "SECOND_VOTE" });
    expect([second.phase, second.ravenMark]).toEqual(["dayVote", null]);
    expect(canJudge(lynch(second, "3"))).toBe(false);
    expect(
      canJudge(lynch(day(table(["judge", "werewolf", V, V, V, V])), "0")),
    ).toBe(false);
    const early = day(table(["judge", "angel", "werewolf", V, V, V]), 0);
    expect(canJudge(lynch(early, "3"))).toBe(false);
  });
  it("R26 Kleines Mädchen", () => {
    const s = table(["girl", "werewolf", V, V, V]);
    expect(step(at(s, null), "werewolf")).toBeDefined();
    expect(getNightSchedule(at(s, null)).some((x) => x.actorId === "0")).toBe(
      false,
    );
    expect(dead(dawn(s, { wolfTarget: "2" }))).toEqual(["2"]);
    expect(dead(dawn(s, { wolfTarget: "0" }))).toEqual(["0"]);
  });
  it("R27 Engel", () => {
    const s = () => table(["angel", "werewolf", V, V, V, V]);
    expect(lynch(day(s(), 0), "0").result?.kind).toBe("angel");
    expect(settle(dawn(s(), { wolfTarget: "0" })).result?.kind).toBe("angel");
    const later = settle(dawn(s(), {}));
    expect(lynch(later, "0").result).toBeNull();
    const fixed = act(day(s(), 0), {
      type: "CORRECT",
      target: "0",
      reason: "geht",
    });
    expect(settle(fixed).result).toBeNull();
  });
  it("R28 Totengräber", () => {
    const start = table(["gravedigger", "witch", "werewolf", V, V, V, V], {
      revealRoleOnDeath: false,
    });
    // Vor der ersten Nacht ist niemand tot, also kein leerer Aufruf.
    expect(step(at(start, null), "gravedigger")).toBeUndefined();
    let s = settle(dawn(start, { wolfTarget: "1" }));
    s = lynch(s, "3");
    s = at(s, "gravedigger", 2);
    expect(step(s, "gravedigger")).toMatchObject({
      actorId: "0",
      phantom: false,
    });
    expect(newlyDead(s).map((p) => p.role)).toEqual(["witch", V]);
    const seen = act(s, { type: "NIGHT_ACTION", step: "gravedigger" });
    expect(seen.buried).toEqual(["1", "3"]);
    expect(newlyDead(seen)).toEqual([]);
    expect(act(seen, { type: "UNDO" }).buried).toEqual([]);
    // Jeder Tod wird genau einmal gemeldet.
    seen.nightStep = null;
    const later = at(settle(dawn(seen, { wolfTarget: "4" }, 2)), null, 3);
    expect(newlyDead(later).map((p) => p.id)).toEqual(["4"]);
  });
  it("R28 Totengräber: tot in der Kette, gestohlene Karte, Engel, Sieg", () => {
    // Stirbt er selbst, bleibt nur der Scheinaufruf.
    const pair = table(["gravedigger", "cupid", "werewolf", V, V, V, V]);
    pair.lovers = ["0", "3"];
    const gone = settle(dawn(pair, { wolfTarget: "3" }));
    expect(dead(gone)).toEqual(["0", "3"]);
    expect(step(at(gone, null, 2), "gravedigger")!.phantom).toBe(true);
    // Gezeigt wird die Karte beim Tod, kein Seitenwechsel.
    const swap = table(["gravedigger", "wildChild", "werewolf", V, V, V]);
    swap.converted = ["1"];
    kill(swap, "1");
    expect(newlyDead(swap).map((p) => p.role)).toEqual(["wildChild"]);
    // Nach dem Eröffnungstag mit dem Engel kommt er schon in Nacht 1.
    const angel = table(["gravedigger", "angel", "werewolf", V, V, V]);
    expect(step(at(angel, null, 1), "gravedigger")).toBeDefined();
    const won = lynch(day(table(["gravedigger", "werewolf", V, V, V])), "1");
    expect(won.result).toMatchObject({
      kind: "village",
      winners: ["0", "2", "3", "4"],
    });
  });
});
