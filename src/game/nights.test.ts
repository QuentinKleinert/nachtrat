import { describe, expect, it } from "vitest";
import type { GameState, NightDraft, Role } from "./types";
import {
  evaluateVictory,
  getLegalTargets,
  getNightSchedule,
  hasBonusBite,
  witchInformation,
} from "./rules";
import { parseGame } from "../storage/store";
import {
  act,
  at,
  dawn,
  dead,
  kill,
  lynch,
  settle,
  table,
} from "../../tests/testkit";

// Mara ist der Nachtgast auf Platz 0, Ben sitzt auf Platz 1.
const MARA = "0",
  BEN = "1",
  WOLF = "2";
const crowd: Role[] = ["villager", "villager", "villager", "villager"];
const visit = (ben: Role = "villager", more: Role[] = crowd) =>
  table(["guest", ben, "werewolf", ...more]);
const night = (s: GameState, d: Partial<NightDraft>, round?: number) =>
  dawn(s, { visitTarget: BEN, ...d }, round);
const causes = (s: GameState, id: string) =>
  s.players.find((p) => p.id === id)!.deathRecord?.causes;

describe("Nachtgast", () => {
  it("H01 – leeres Haus schützt, im Besuchshaus sterben beide", () => {
    const s = visit("villager", ["witch", "urwolf", ...crowd]);
    for (const hit of [
      { wolfTarget: MARA },
      { poisonTarget: MARA },
    ] as Partial<NightDraft>[]) {
      expect(dead(night(s, hit))).toEqual([]);
      const there = Object.fromEntries(
        Object.keys(hit).map((k) => [k, BEN]),
      ) as Partial<NightDraft>;
      expect(dead(night(s, there))).toEqual([MARA, BEN]);
    }
    expect(night(s, { poisonTarget: MARA }).potions.poison).toBe(false);
    const infected = night(s, { wolfTarget: MARA, infect: true });
    expect(infected.converted).toEqual([]);
    expect(infected.infectUsed).toBe(true);
    expect(dead(infected)).toEqual([]);
  });
  it("H02 – der Leibwächter schützt nur eine Person", () => {
    const s = visit("villager", ["bodyguard", ...crowd]);
    const bite = (guardTarget: string) =>
      dead(night(s, { wolfTarget: BEN, guardTarget }));
    expect(bite(BEN)).toEqual([MARA]);
    expect(bite(MARA)).toEqual([BEN]);
    expect(bite("5")).toEqual([MARA, BEN]);
  });
  it("H03 – Heilung rettet das ganze Haus, Gift ist ein eigener Angriff", () => {
    const s = visit("villager", ["witch", ...crowd]);
    expect(dead(night(s, { wolfTarget: BEN, heal: true }))).toEqual([]);
    const both = night(s, { wolfTarget: BEN, heal: true, poisonTarget: BEN });
    expect(dead(both)).toEqual([MARA, BEN]);
    expect(both.resolution!.deaths).toHaveLength(2);
    expect(causes(both, BEN)).toEqual(["witch_poison"]);
    const plain = night(s, {
      wolfTarget: BEN,
      poisonTarget: BEN,
      guardTarget: null,
    });
    for (const id of [MARA, BEN])
      expect(causes(plain, id)).toEqual(["wolf_attack", "witch_poison"]);
    // Die Hexe sieht nur den Namen am Haus.
    const asked = at(s, "witch");
    asked.nightDraft.visitTarget = BEN;
    asked.nightDraft.wolfTarget = BEN;
    expect(witchInformation(asked).wolfTarget).toBe(BEN);
    expect(JSON.stringify(witchInformation(asked))).not.toContain(`"${MARA}"`);
  });
  it("H04 – angesteckt wird nur, wer dort wohnt", () => {
    const s = visit("villager", ["urwolf", "bodyguard", "witch", ...crowd]);
    for (const [guardTarget, converted] of [
      [BEN, []],
      [MARA, [BEN]],
      [null, [BEN]],
    ] as const) {
      const r = night(s, { wolfTarget: BEN, infect: true, guardTarget });
      expect(r.converted, String(guardTarget)).toEqual(converted);
      expect(dead(r)).toEqual([]);
      expect(r.infectUsed).toBe(true);
    }
    const witch = at(s, "witch");
    Object.assign(witch.nightDraft, { wolfTarget: BEN, infect: true });
    expect(witchInformation(witch).wolfTarget).toBeNull();
    expect(() =>
      act(witch, { type: "NIGHT_ACTION", step: "witch", heal: true }),
    ).toThrow("nicht möglich");
  });
  it("H05 – Dorfältester übersteht den Biss, der Jäger schießt genau einmal", () => {
    const elder = night(visit("elder"), { wolfTarget: BEN });
    expect(dead(elder)).toEqual([MARA]);
    expect(elder.elderHit).toBe(true);
    const pair = visit("hunter", ["cupid", ...crowd]);
    pair.lovers = [MARA, BEN];
    let s = night(pair, { wolfTarget: BEN });
    expect(s.resolution!.deaths).toHaveLength(2);
    expect(s.resolution!.hunters).toEqual([BEN]);
    expect(causes(s, MARA)).toEqual(["wolf_attack"]);
    s = settle(s, { [BEN]: "5" });
    expect(s.hunterUsed).toEqual([BEN]);
    expect(dead(s)).toEqual([MARA, BEN, "5"]);
  });
  it("H05 – Schuss, Rost und Liebestod treffen nur die Person, nicht das Haus", () => {
    const rust = visit("urwolf");
    rust.rustTarget = BEN;
    expect(dead(night(rust, {}, 2))).toEqual([BEN]);
    const love = visit("villager", ["cupid", ...crowd]);
    love.lovers = [BEN, "4"];
    expect(dead(night(love, { wolfTarget: "4" }))).toEqual([BEN, "4"]);
  });
  it("H06 – Wolf besuchen ist harmlos, nie zweimal dasselbe Haus", () => {
    const s = visit();
    const calm = settle(night(s, { visitTarget: WOLF }));
    expect(dead(calm)).toEqual([]);
    expect(calm.lastHost).toBe(WOLF);
    const step = at(calm, "guest", 2);
    expect(getLegalTargets(step, "guest").map((p) => p.id)).not.toContain(WOLF);
    for (const target of [WOLF, MARA, null])
      expect(() =>
        act(step, { type: "NIGHT_ACTION", step: "guest", target }),
      ).toThrow();
    const again = act(step, {
      type: "NIGHT_ACTION",
      step: "guest",
      target: BEN,
    });
    expect(again.nightDraft.visitTarget).toBe(BEN);
    // Ist nur noch der letzte Gastgeber übrig, bleibt sie daheim.
    const alone = kill(at(calm, "guest", 2), BEN, "3", "4", "5", "6");
    expect(getLegalTargets(alone, "guest")).toEqual([]);
    const home = act(alone, { type: "NIGHT_ACTION", step: "guest" });
    expect(home.nightDraft.visitTarget).toBeNull();
    const bitten = dawn(alone, { wolfTarget: MARA }, 2);
    expect(dead(bitten)).toContain(MARA);
    expect(bitten.lastHost).toBeNull();
  });
  it("Weißer Werwolf, Großer böser Wolf und infizierter Gast", () => {
    const white = table(["guest", "werewolf", "whiteWolf", ...crowd]);
    expect(
      dead(dawn(white, { visitTarget: "1", whiteTarget: "1" }, 2)),
    ).toEqual(["0", "1"]);
    const big = table([
      "guest",
      "villager",
      "bigBadWolf",
      "werewolf",
      ...crowd,
    ]);
    expect(
      dead(
        dawn(big, { visitTarget: "1", wolfTarget: "5", bigWolfTarget: "1" }),
      ),
    ).toEqual(["0", "1", "5"]);
    big.converted = ["0"];
    const step = getNightSchedule(at(big, "guest", 2)).find(
      (x) => x.step === "guest",
    )!;
    expect(step).toMatchObject({ actorId: "0", phantom: false });
  });
});

describe("Wolfsjunges", () => {
  const CUB = "1";
  const den = (more: Role[] = []) =>
    table(["werewolf", "wolfCub", ...more, ...crowd, "villager"]);
  it("W01 – jeder echte Tod gibt genau einen zweiten Angriff", () => {
    const claims = (s: GameState) => s.revenge;
    const voted = den();
    voted.phase = "dayDiscussion";
    voted.round = 1;
    expect(claims(lynch(voted, CUB))).toEqual([{ cub: CUB, night: 2 }]);
    expect(claims(dawn(den(["witch"]), { poisonTarget: CUB }, 1))).toEqual([
      { cub: CUB, night: 2 },
    ]);
    const rust = den();
    rust.rustTarget = CUB;
    expect(claims(dawn(rust, {}, 2))).toEqual([{ cub: CUB, night: 3 }]);
    const shot = settle(dawn(den(["hunter"]), { wolfTarget: "2" }, 1), {
      "2": CUB,
    });
    expect(claims(shot)).toEqual([{ cub: CUB, night: 2 }]);
    const love = den(["cupid"]);
    love.lovers = [CUB, "3"];
    expect(claims(dawn(love, { wolfTarget: "3" }, 1))).toEqual([
      { cub: CUB, night: 2 },
    ]);
    const white = den(["whiteWolf"]);
    expect(claims(dawn(white, { whiteTarget: CUB }, 2))).toHaveLength(1);
  });
  it("W01 – Diebstahl, Schutz und Korrektur lösen nichts aus", () => {
    let thief = table(["thief", "wolfCub", "werewolf", ...crowd]);
    thief = act(at(thief, "thief"), {
      type: "NIGHT_ACTION",
      step: "thief",
      target: "1",
    });
    expect(thief.revenge).toEqual([]);
    const s = den();
    s.phase = "dayDiscussion";
    s.round = 1;
    const fixed = act(s, { type: "CORRECT", target: CUB, reason: "geht heim" });
    expect(dead(fixed)).toEqual([CUB]);
    expect(fixed.revenge).toEqual([]);
    // Ein abgewehrter Angriff auf das Junge zählt ebenfalls nicht.
    const guarded = dawn(
      den(["whiteWolf", "bodyguard"]),
      { whiteTarget: CUB, guardTarget: CUB },
      2,
    );
    expect([dead(guarded), guarded.revenge]).toEqual([[], []]);
  });
  it("W01 – Neuladen und Doppelklick wiederholen den Angriff nicht", () => {
    const s = den();
    s.phase = "dayDiscussion";
    s.round = 1;
    let next = act(lynch(s, CUB), { type: "BEGIN_NIGHT" });
    expect(hasBonusBite(next)).toBe(true);
    next = parseGame(JSON.stringify(next));
    const c = {
      type: "NIGHT_ACTION",
      step: "werewolf",
      target: "2",
      secondTarget: "3",
    } as const;
    next = act(next, c);
    expect(() => act(next, c)).toThrow();
    next = act(next, { type: "CONFIRM_NIGHT" });
    expect(dead(next)).toEqual([CUB, "2", "3"]);
    expect(next.revenge).toEqual([]);
    next = act(settle(next), { type: "START_VOTE" });
    next = act(next, { type: "SUBMIT_COUNTS", counts: {} });
    next = act(settle(next), { type: "BEGIN_NIGHT" });
    expect(hasBonusBite(next)).toBe(false);
    expect(() => act(next, { ...c, target: "4", secondTarget: "5" })).toThrow(
      "nur einen Angriff",
    );
  });
  it("W02 – zwei Junge: ein Racheangriff je Nacht, ohne Werwolf keiner", () => {
    const s = table([
      "werewolf",
      "wolfCub",
      "wolfCub",
      "bigBadWolf",
      "cupid",
      ...crowd,
      ...crowd,
    ]);
    s.lovers = ["1", "2"];
    s.phase = "dayDiscussion";
    s.round = 1;
    let next = lynch(s, "1");
    expect(next.revenge.map((r) => r.cub).sort()).toEqual(["1", "2"]);
    next = act(next, { type: "BEGIN_NIGHT" });
    expect(hasBonusBite(next)).toBe(true);
    // Der Große böse Wolf jagt nach einem Wolfstod nicht mehr allein.
    expect(
      getNightSchedule(next).find((x) => x.step === "bigBadWolf")!.phantom,
    ).toBe(true);
    next = settle(dawn(next, { wolfTarget: "5", bonusTarget: "6" }, 2));
    expect(next.revenge).toHaveLength(1);
    const survived = act(lynch(next, "7"), { type: "BEGIN_NIGHT" });
    expect(hasBonusBite(survived)).toBe(true);
    const gone = act(lynch(next, "0"), { type: "BEGIN_NIGHT" });
    expect(gone.revenge).toEqual([]);
    expect(hasBonusBite(gone)).toBe(false);
  });
  it("W03 – nur das erste Opfer ist ansteckbar, das zweite schützbar", () => {
    const s = den(["urwolf", "bodyguard"]);
    s.revenge = [{ cub: CUB, night: 2 }];
    kill(s, CUB);
    const r = dawn(
      s,
      { wolfTarget: "4", infect: true, bonusTarget: "5", guardTarget: "5" },
      2,
    );
    expect(r.converted).toEqual(["4"]);
    expect(dead(r)).toEqual([CUB]);
    expect(r.revenge).toEqual([]);
    const bite = (target: string | null, secondTarget: string | null) =>
      act(at(s, "werewolf", 2), {
        type: "NIGHT_ACTION",
        step: "werewolf",
        target,
        secondTarget,
      });
    expect(() => bite("4", "4")).toThrow("anderes Haus");
    expect(() => bite(null, "5")).toThrow("anderes Haus");
    expect(() => bite("4", "0")).toThrow("nicht zulässig");
    // Verzicht ist erlaubt und verbraucht den Anspruch.
    expect(bite("4", null).nightDraft.bonusTarget).toBeNull();
    expect(dawn(s, { wolfTarget: "4" }, 2).revenge).toEqual([]);
  });
  it("W03 – bleibt nur ein Haus übrig, geht es trotzdem weiter", () => {
    const s = kill(den(), CUB, "2", "3", "4", "5");
    s.revenge = [{ cub: CUB, night: 2 }];
    const next = act(at(s, "werewolf", 2), {
      type: "NIGHT_ACTION",
      step: "werewolf",
      target: "6",
    });
    expect(next.phase).toBe("nightReview");
    expect(settle(act(next, { type: "CONFIRM_NIGHT" })).result?.kind).toBe(
      "wolves",
    );
  });
});

describe("Stiller Flötenspieler", () => {
  it("F01 – ein Ziel, kein Gruppenaufruf, kein Ersatz", () => {
    const s = table(["piper", "werewolf", "raven", ...crowd]);
    const steps = getNightSchedule(at(s, "piper")).map((x) => x.step);
    expect(steps).toEqual(["piper", "werewolf", "raven"]);
    const pick = (target: string | null, secondTarget: string | null = null) =>
      act(at(s, "piper"), {
        type: "NIGHT_ACTION",
        step: "piper",
        target,
        secondTarget,
      });
    const charmed = pick("3");
    expect(charmed.charmed).toEqual(["3"]);
    expect(charmed.nightStep).toBe("werewolf");
    expect(() => pick("0")).toThrow("nicht zulässig");
    expect(() => pick("3", "4")).toThrow("genau eine");
    expect(() => pick(null)).toThrow("genau eine");
    const next = at(charmed, "piper", 2);
    expect(() =>
      act(next, { type: "NIGHT_ACTION", step: "piper", target: "3" }),
    ).toThrow("nicht zulässig");
    // Das verzauberte Opfer stirbt noch in dieser Nacht und zählt nicht mehr.
    const after = dawn(charmed, { wolfTarget: "3", piperTargets: ["3"] });
    expect(dead(after)).toEqual(["3"]);
    expect(after.charmed).toEqual(["3"]);
    // Klassisch bleibt es bei zwei Zielen und dem Aufruf am Ende.
    const old = table(["piper", "werewolf", "raven", ...crowd], {
      piperMode: "classic",
    });
    expect(getNightSchedule(at(old, "piper")).map((x) => x.step)).toEqual([
      "werewolf",
      "raven",
      "piper",
      "charmed",
    ]);
    expect(
      act(at(old, "piper"), {
        type: "NIGHT_ACTION",
        step: "piper",
        target: "3",
        secondTarget: "4",
      }).charmed,
    ).toEqual(["3", "4"]);
  });
  it("F02 – stirbt der letzte Unverzauberte am Tag, gewinnt nur der Solist", () => {
    const base = () => {
      const s = kill(
        table(["piper", "werewolf", "villager", ...crowd]),
        "4",
        "5",
        "6",
      );
      s.phase = "dayDiscussion";
      s.round = 2;
      s.charmed = ["1", "2"];
      return s;
    };
    expect(lynch(base(), "3").result).toMatchObject({
      kind: "piper",
      winners: ["0"],
    });
    const gone = kill(base(), "0");
    expect(lynch(gone, "3").result?.kind).not.toBe("piper");
    const infected = base();
    infected.converted = ["0"];
    expect(lynch(infected, "3").result?.kind).not.toBe("piper");
    const pair = base();
    pair.lovers = ["0", "2"];
    pair.config.cupidMode = "mixed";
    expect(lynch(pair, "3").result?.kind).not.toBe("piper");
    pair.config.cupidMode = "linked";
    expect(lynch(pair, "3").result?.kind).toBe("piper");
    // Fehlt noch jemand und lebt kein Wolf, gewinnt das Dorf ohne ihn.
    const open = base();
    open.charmed = ["1"];
    const village = lynch(open, "1").result!;
    expect(village.kind).toBe("village");
    expect(village.winners).not.toContain("0");
  });
  it("F03 – abgewählter Jester schlägt den Flötenspieler, erschossener nicht", () => {
    const base = (third: Role) => {
      const s = table(["piper", "jester", third, "werewolf", "villager"]);
      s.phase = "dayDiscussion";
      s.round = 2;
      s.charmed = ["2", "3", "4"];
      return s;
    };
    expect(lynch(base("villager"), "1").result).toMatchObject({
      kind: "jester",
      winners: ["1"],
    });
    const shot = lynch(base("hunter"), "2", { "2": "1" });
    expect(dead(shot)).toEqual(["1", "2"]);
    expect(shot.result).toMatchObject({ kind: "piper", winners: ["0"] });
  });
});

describe("Proberunde von Seite 11", () => {
  // Mara, Ben, Lea, Leibwächter, Flötenspieler, Werwolf, Urwolf, Junges, Hexe
  const start = () => {
    const s = table([
      "guest",
      "villager",
      "villager",
      "bodyguard",
      "piper",
      "werewolf",
      "urwolf",
      "wolfCub",
      "witch",
      "villager",
    ]);
    kill(s, "7");
    s.revenge = [{ cub: "7", night: 3 }];
    s.round = 2;
    return act(s, { type: "BEGIN_NIGHT" });
  };
  const play = (second: string) => {
    let s = start();
    expect(getNightSchedule(s).map((x) => x.step)).toEqual([
      "bodyguard",
      "guest",
      "piper",
      "werewolf",
      "urwolf",
      "witch",
    ]);
    const go = (
      step: NonNullable<GameState["nightStep"]>,
      more: Record<string, unknown> = {},
    ) => (s = act(s, { type: "NIGHT_ACTION", step, ...more }));
    go("bodyguard", { target: "1" });
    go("guest", { target: "1" });
    go("piper", { target: "0" });
    go("werewolf", { target: "2", secondTarget: second });
    go("urwolf", { infect: true });
    expect(witchInformation(s).wolfTarget).toBeNull();
    go("witch");
    return act(s, { type: "CONFIRM_NIGHT" });
  };
  it("Lea wechselt die Seite, Ben ist geschützt, nur Mara stirbt", () => {
    const s = play("1");
    expect(s.resolution!.deaths).toEqual(["0"]);
    expect(s.newlyConverted).toEqual(["2"]);
    expect(s.revenge).toEqual([]);
    expect(s.potions.poison).toBe(true);
    expect(s.charmed).toEqual(["0"]);
    const next = settle(s);
    expect(next.result).toBeNull();
    expect(next.news!.deaths).toEqual(["0"]);
  });
  it("Gegenprobe: Maras Haus ist leer, sie überlebt verzaubert", () => {
    const s = play("0");
    expect(s.resolution!.deaths).toEqual([]);
    expect(s.charmed).toEqual(["0"]);
  });
  it("Rückgängig führt bis zur Jagd zurück", () => {
    let s = play("1");
    for (let i = 0; i < 4; i++) s = act(s, { type: "UNDO" });
    expect(s.nightStep).toBe("werewolf");
    expect(hasBonusBite(s)).toBe(true);
    expect(s.nightDraft).toMatchObject({
      wolfTarget: null,
      bonusTarget: null,
      visitTarget: "1",
    });
    expect(evaluateVictory({ ...s, resolution: null })).toBeNull();
  });
});
