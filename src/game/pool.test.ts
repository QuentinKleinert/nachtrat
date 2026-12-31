import { describe, expect, it } from "vitest";
import type { Config, SpecialRole } from "./types";
import {
  actorPowers,
  cardsFor,
  createDeal,
  freeActorPowers,
  houseRules,
  isWolfRole,
  laptopConfig,
  poolPlan,
  seededRandom,
  specials,
  startsWithDay,
  validateSetup,
} from "./setup";
import { getNightSchedule } from "./rules";
import { createGame } from "./reducer";
import { parseGame } from "../storage/store";
import { roleCard } from "../content/roles";
import { act, at, NAMES, roleOf, setup, table } from "../../tests/testkit";

const errors = (c: Config) => validateSetup(c).errors.join(" ");
/** Unabhängig vom Algorithmus: jede Teilmenge einzeln prüfen. */
function brute(c: Config) {
  const { omit, locked, cubs } = houseRules(c);
  const optional = c.specialRoles.filter((r) => !locked.includes(r));
  const found: string[] = [];
  for (let mask = 0; mask < 1 << optional.length; mask++) {
    const gone = optional.filter((_, i) => mask & (1 << i));
    if (gone.length !== omit) continue;
    const kept = c.specialRoles.filter((r) => !gone.includes(r));
    const seats = kept
      .filter((r) => !isWolfRole(r))
      .reduce((a, r) => a + cardsFor(r), 0);
    const wolves = kept
      .filter(isWolfRole)
      .reduce((a, r) => a + (r === "wolfCub" ? cubs : 1), 0);
    const cub = kept.includes("wolfCub") ? 1 : 0;
    if (seats <= c.names.length - c.wolfCount && wolves <= c.wolfCount - cub)
      found.push([...gone].sort().join());
  }
  return found.sort();
}

describe("Aufbau und Rollenwechsel", () => {
  it("A01 – 5 bis 18 eindeutige Personen, Wolfszahl bis (N − 1) / 2", () => {
    for (const n of [5, 6, 8, 12, 18]) {
      const most = Math.floor((n - 1) / 2);
      for (let w = 1; w <= most; w++) {
        const c = setup(n, { wolfCount: w });
        expect(errors(c), `${n}/${w}`).toBe("");
        const d = createDeal(c, seededRandom(n * 100 + w));
        expect(d.cards).toHaveLength(n);
        expect(d.cards.filter(isWolfRole)).toHaveLength(w);
      }
      expect(errors(setup(n, { wolfCount: 0 }))).toContain("Wölfe");
      expect(errors(setup(n, { wolfCount: most + 1 }))).toContain("Wölfe");
    }
    expect(errors({ ...setup(5), names: NAMES.slice(0, 4) })).toContain(
      "5 bis",
    );
    expect(errors({ ...setup(18), names: [...NAMES, "Tom"] })).toContain("18");
    const five = NAMES.slice(0, 4);
    expect(errors({ ...setup(5), names: [...five, "  "] })).toContain("Name");
    for (const twin of ["Ada", "ada", " ADA "])
      expect(errors({ ...setup(5), names: [...five, twin] }), twin).toContain(
        "Gleiche Namen",
      );
  });

  it("A02 – sechs Personen mit Personendiebstahl: alle Rollen verteilt, keine Reserve", () => {
    const roles: SpecialRole[] = ["thief", "witch", "seer", "hunter"];
    const c = setup(6, { wolfCount: 2, specialRoles: roles });
    expect(errors(c)).toBe("");
    for (let seed = 1; seed <= 1000; seed++) {
      const d = createDeal(c, seededRandom(seed));
      expect([...d.cards].sort()).toEqual(
        ["werewolf", "werewolf", ...roles].sort(),
      );
      expect(d.reserveCards).toEqual([]);
      expect(d.omittedRoles).toEqual([]);
    }
  });

  it("A03 – Schwestern kommen zusammen oder gar nicht", () => {
    const c = setup(5, {
      wolfCount: 2,
      specialRoles: ["sister", "witch", "hunter"],
    });
    expect(errors(c)).toContain("Zu viele Karten");
    expect(errors(c)).toContain("Zufällig weglassen“ auf 1");
    const one = { ...c, omitCount: 1 };
    expect(errors(one)).toBe("");
    expect(poolPlan(one).total).toBe(3);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const d = createDeal(one, seededRandom(seed));
      seen.add(d.omittedRoles.join());
      expect([0, 2]).toContain(d.cards.filter((r) => r === "sister").length);
      expect(d.cards).toHaveLength(5);
    }
    expect([...seen].sort()).toEqual(["hunter", "sister", "witch"]);
  });

  it("A04 – nur die Schwestern können fehlen, festgesteckt braucht es zwei", () => {
    const c = setup(5, {
      wolfCount: 2,
      specialRoles: ["sister", "witch", "hunter", "seer"],
      omitCount: 1,
    });
    expect(poolPlan(c).total).toBe(1);
    expect(poolPlan(c).impossible).toEqual(["sister"]);
    expect(validateSetup(c).warnings.join()).toContain("Schwester passt in");
    for (let seed = 1; seed <= 50; seed++)
      expect(createDeal(c, seededRandom(seed)).omittedRoles).toEqual([
        "sister",
      ]);
    const pinned: Config = { ...c, lockedRoles: ["sister"] };
    expect(errors(pinned)).toContain("„Zufällig weglassen“ auf 2");
    expect(poolPlan(pinned).suggestion).toBe(2);
    expect(() => createDeal(pinned, seededRandom(1))).toThrow(
      "Zu viele Karten",
    );
    expect(errors({ ...pinned, omitCount: 2 })).toBe("");
  });

  it("A05 – zehn Personen: 56 gleich wahrscheinliche Auswahlen", () => {
    const village: SpecialRole[] = [
      "witch",
      "hunter",
      "cupid",
      "bodyguard",
      "elder",
      "idiot",
      "raven",
      "fox",
    ];
    const c = setup(10, {
      wolfCount: 2,
      specialRoles: ["seer", ...village],
      lockedRoles: ["seer"],
      omitCount: 5,
    });
    expect(poolPlan(c)).toMatchObject({
      total: 56,
      playing: 4,
      groups: 9,
      max: 8,
    });
    const hits = new Map<string, number>();
    const draws = 5600;
    for (let seed = 1; seed <= draws; seed++) {
      const d = createDeal(c, seededRandom(seed));
      expect(d.omittedRoles).toHaveLength(5);
      expect(d.omittedRoles).not.toContain("seer");
      expect(d.cards.filter((r) => r === "villager")).toHaveLength(4);
      const key = [...d.omittedRoles].sort().join();
      hits.set(key, (hits.get(key) ?? 0) + 1);
    }
    expect(hits.size).toBe(56);
    // Erwartet sind 100 je Auswahl. Chi-Quadrat mit 55 Freiheitsgraden, p < 0,001.
    const chi = [...hits.values()].reduce(
      (a, n) => a + (n - 100) ** 2 / 100,
      0,
    );
    expect(chi).toBeLessThan(93.2);
    for (const k of [-1, 9, 2.5, Number.NaN])
      expect(errors({ ...c, omitCount: k }), String(k)).toContain(
        "ganze Zahlen von 0 bis 8",
      );
    expect(errors({ ...c, omitCount: 0 })).toContain("Zu viele Karten");
    const all = createDeal({ ...c, omitCount: 8 }, seededRandom(1));
    expect(all.omittedRoles).toHaveLength(8);
    expect(all.cards.filter((r) => r === "seer")).toHaveLength(1);
  }, 30000);
  it("A05 – die Zählung stimmt mit dem Aufzählen aller Teilmengen überein", () => {
    const rng = seededRandom(99);
    let checked = 0;
    for (let i = 0; i < 400; i++) {
      const n = 5 + rng(9);
      const pool = specials.filter(() => rng(3) === 0).slice(0, 10);
      const c = setup(n, {
        wolfCount: 1 + rng(Math.floor((n - 1) / 2)),
        specialRoles: pool,
        lockedRoles: pool.filter(() => rng(5) === 0),
        wolfCubCount: 1 + rng(2),
      });
      const max = pool.length - c.lockedRoles!.length;
      c.omitCount = rng(max + 1);
      const valid = brute(c);
      expect(poolPlan(c).total, JSON.stringify(c)).toBe(valid.length);
      if (!valid.length || errors(c)) continue;
      checked++;
      for (let seed = 1; seed <= 5; seed++)
        expect(valid).toContain(
          [...createDeal(c, seededRandom(seed)).omittedRoles].sort().join(),
        );
    }
    expect(checked).toBeGreaterThan(100);
  });
  it("A05 – auch der volle Pool wird sofort gezogen", () => {
    const c = setup(18, {
      wolfCount: 6,
      specialRoles: specials.filter((r) => r !== "actor"),
      omitCount: 12,
    });
    const start = performance.now();
    expect(errors(c)).toBe("");
    for (let seed = 1; seed <= 20; seed++)
      expect(createDeal(c, seededRandom(seed)).cards).toHaveLength(18);
    expect(performance.now() - start).toBeLessThan(3000);
  });

  it("A06 – zwei Junge brauchen drei Wölfe und einen normalen Werwolf", () => {
    const cubs = (wolfCount: number, more: Partial<Config> = {}) =>
      setup(9, {
        wolfCount,
        specialRoles: ["wolfCub"],
        wolfCubCount: 2,
        ...more,
      });
    expect(errors(cubs(2))).toContain("normaler Werwolf");
    expect(errors(cubs(3))).toBe("");
    const withUrwolf: Partial<Config> = {
      specialRoles: ["wolfCub", "urwolf"],
      lockedRoles: ["urwolf"],
    };
    expect(errors(cubs(3, withUrwolf))).toContain("Zu viele Sonderwölfe");
    // Mit einer Auslassung bleibt nur die Besetzung ohne Junge übrig.
    for (let seed = 1; seed <= 40; seed++) {
      const d = createDeal(
        cubs(3, { ...withUrwolf, omitCount: 1 }),
        seededRandom(seed),
      );
      expect(d.omittedRoles).toEqual(["wolfCub"]);
      expect(d.cards.filter(isWolfRole)).toHaveLength(3);
    }
    const d = createDeal(cubs(3), seededRandom(4));
    expect(d.cards.filter((r) => r === "wolfCub")).toHaveLength(2);
    expect(d.cards.filter((r) => r === "werewolf")).toHaveLength(1);
    expect(errors(cubs(3, { wolfCubCount: 3 }))).toContain("ein oder zwei");
    // Gefunden durch eine Zufallspartie: Auch ohne neue Hausregeln braucht das
    // Junge einen Erwachsenen.
    expect(
      errors({ ...cubs(1, { wolfCubCount: 1 }), omitCount: undefined }),
    ).toContain("zählen als Wölfe");
  });

  it("A07 – Gaukler braucht drei freie Kräfte, die Reserve bleibt sauber", () => {
    const actor = (used: number) =>
      setup(14, {
        wolfCount: 3,
        specialRoles: ["actor", ...actorPowers.slice(0, used)],
      });
    expect(freeActorPowers(actor(5))).toHaveLength(3);
    for (let seed = 1; seed <= 60; seed++) {
      const { actorCards } = createDeal(actor(5), seededRandom(seed));
      expect(new Set(actorCards).size).toBe(3);
    }
    expect(errors(actor(6))).toContain("Gaukler braucht 3 Karten");
    // Auch zufällig ausgelassene Rollen bleiben für den Gaukler gesperrt.
    const hidden = { ...actor(5), omitCount: 3 };
    for (let seed = 1; seed <= 60; seed++) {
      const d = createDeal(hidden, seededRandom(seed));
      expect(
        d.actorCards.some((r) => d.omittedRoles.includes(r as never)),
      ).toBe(false);
    }
    const reserve = setup(8, {
      wolfCount: 2,
      specialRoles: ["thief", "sister", "hunter", "witch", "seer"],
      lockedRoles: ["hunter"],
      thiefMode: "reserve",
    });
    const seen = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) {
      const d = createDeal(reserve, seededRandom(seed));
      expect(d.reserveCards).toHaveLength(2);
      d.reserveCards.forEach((r) => seen.add(r));
      expect(d.cards.filter((r) => r === "sister")).toHaveLength(2);
      for (const r of ["thief", "hunter"]) expect(d.cards).toContain(r);
    }
    expect([...seen].sort()).toEqual(["seer", "villager", "witch"]);
    const none = createDeal(
      { ...reserve, lockedRoles: [], omitCount: 5 },
      seededRandom(1),
    );
    expect(none.reserveCards).toEqual([]);
  });

  describe("A08 – der Dieb übernimmt genau die Karte seines Ziels", () => {
    for (const role of [
      "urwolf",
      "wolfCub",
      "jester",
      "sister",
      "cupid",
      "witch",
      "villager",
    ] as const)
      it(role, () => {
        const twin = role === "sister" ? "sister" : "villager";
        let s = table([
          "thief",
          role,
          twin,
          "werewolf",
          "villager",
          "villager",
        ]);
        const wolves = s.players.filter((p) => isWolfRole(p.role)).length;
        s = act(s, { type: "BEGIN_NIGHT" });
        expect(s.nightStep).toBe("thief");
        for (const target of [null, "0", "x"])
          expect(() =>
            act(s, { type: "NIGHT_ACTION", step: "thief", target }),
          ).toThrow();
        s = act(s, { type: "NIGHT_ACTION", step: "thief", target: "1" });
        expect(roleOf(s, "0")).toBe(role);
        expect(roleOf(s, "1")).toBe("villager");
        // Die ausgeteilten Karten bleiben als Geschichte erhalten.
        expect(s.players.slice(0, 2).map((p) => p.initialRole)).toEqual([
          "thief",
          role,
        ]);
        expect(s.theft).toEqual({ thief: "0", target: "1", role });
        expect(s.players.filter((p) => isWolfRole(p.role))).toHaveLength(
          wolves,
        );
        expect(s.players.every((p) => p.alive)).toBe(true);
        expect(s.revenge).toEqual([]);
        expect(() => parseGame(JSON.stringify(s))).not.toThrow();
        // Beide erfahren es, bevor jemand anderes aufgerufen wird.
        expect(s.nightStep).toBe("stolen");
        expect(getNightSchedule(s)[1]).toMatchObject({
          step: "stolen",
          phantom: false,
        });
        s = act(s, { type: "NIGHT_ACTION", step: "stolen" });
        const own = getNightSchedule(s).filter((x) => x.actorId === "0");
        if (role === "urwolf")
          expect(own.map((x) => x.step)).toContain("urwolf");
        if (role === "cupid" || role === "witch")
          expect(own.map((x) => x.step)).toContain(role);
        expect(getNightSchedule(s).some((x) => x.actorId === "1")).toBe(false);
      });
    it("das Blatt des Gauklers wechselt mit", () => {
      let s = table(["thief", "actor", "werewolf", "villager", "villager"]);
      const cards = [...s.actorCards];
      expect(cards).toHaveLength(3);
      s = act(at(s, "thief"), {
        type: "NIGHT_ACTION",
        step: "thief",
        target: "1",
      });
      expect(roleOf(s, "0")).toBe("actor");
      expect(s.actorCards).toEqual(cards);
    });
  });

  describe("A09 – Engel und Dieb", () => {
    const roles = [
      "thief",
      "angel",
      "werewolf",
      "villager",
      "villager",
    ] as const;
    const dealt = (mayorEnabled: boolean) => {
      const s = table([...roles], { mayorEnabled });
      s.phase = "deal";
      s.dealIndex = roles.length - 1;
      return act(s, { type: "ACK_ROLE" });
    };
    it("der Diebstahl kommt vor Wahl und erstem Tag, genau einmal", () => {
      for (const mayor of [true, false]) {
        let s = dealt(mayor);
        expect([s.phase, s.round, s.prelude]).toEqual(["nightIntro", 0, true]);
        expect(() => act(s, { type: "ELECT_MAYOR" })).toThrow();
        s = act(s, { type: "BEGIN_NIGHT" });
        expect(getNightSchedule(s).map((x) => x.step)).toEqual([
          "thief",
          "stolen",
        ]);
        s = act(s, { type: "NIGHT_ACTION", step: "thief", target: "1" });
        expect(roleOf(s, "0")).toBe("angel");
        s = parseGame(JSON.stringify(s));
        s = act(s, { type: "NIGHT_ACTION", step: "stolen" });
        expect(s.round).toBe(0);
        expect(s.phase).toBe(mayor ? "mayorElection" : "dayDiscussion");
        if (mayor) s = act(s, { type: "SUBMIT_COUNTS", counts: { "3": 1 } });
        s = act(s, { type: "START_VOTE" });
        s = act(s, { type: "SUBMIT_COUNTS", counts: { "4": 1 } });
        s = act(s, { type: "ANNOUNCE" });
        s = act(s, { type: "FINISH_RESOLUTION" });
        s = act(s, { type: "BEGIN_NIGHT" });
        expect(s.round).toBe(1);
        expect(getNightSchedule(s).map((x) => x.step)).not.toContain("thief");
        expect(getNightSchedule(s).map((x) => x.step)).not.toContain("stolen");
      }
    });
    it("fehlt der Dieb, gibt es denselben Ablauf zum Schein", () => {
      const s = dealt(false);
      s.players[0].role = "villager";
      const night = act(s, { type: "BEGIN_NIGHT" });
      expect(getNightSchedule(night).map((x) => [x.step, x.phantom])).toEqual([
        ["thief", true],
        ["stolen", true],
      ]);
      let next = act(night, { type: "NIGHT_ACTION", step: "thief" });
      next = act(next, { type: "NIGHT_ACTION", step: "stolen" });
      expect(next.phase).toBe("dayDiscussion");
    });
    it("fehlt der Engel, beginnt die Partie trotzdem mit einem Tag", () => {
      const c = setup(6, {
        wolfCount: 1,
        specialRoles: ["angel", "seer"],
        lockedRoles: ["seer"],
        omitCount: 1,
      });
      let s = createGame(c, seededRandom(3));
      expect(s.omittedRoles).toEqual(["angel"]);
      expect(startsWithDay(c)).toBe(true);
      for (let i = 0; i < 6; i++) s = act(s, { type: "ACK_ROLE" });
      expect(s.phase).toBe("dayDiscussion");
    });
  });

  it("A10 – eine neue Runde übernimmt nichts aus der alten", () => {
    const s = table([
      "werewolf",
      "wolfCub",
      "guest",
      "piper",
      "villager",
      "villager",
      "villager",
    ]);
    Object.assign(s, {
      charmed: ["0"],
      lastHost: "4",
      revenge: [{ cub: "1", night: 2 }],
      prelude: true,
    });
    const next = createGame(s.config, seededRandom(11));
    expect(next.players.map((p) => p.name)).toEqual(
      s.players.map((p) => p.name),
    );
    expect(next.players.map((p) => p.seat)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(next).toMatchObject({
      charmed: [],
      lastHost: null,
      revenge: [],
      prelude: false,
      theft: null,
    });
  });

  it("Bluff-Hinweis nennt nur eine wirklich fehlende Dorfrolle", () => {
    const c = setup(9, {
      wolfCount: 2,
      specialRoles: ["seer", "witch", "jester", "urwolf", "piper"],
      omitCount: 3,
      packHint: true,
    });
    const hints = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const d = createDeal(c, seededRandom(seed));
      hints.add(String(d.hintRole));
      if (d.hintRole) expect(d.omittedRoles).toContain(d.hintRole);
      else
        expect(d.omittedRoles.some((r) => r === "seer" || r === "witch")).toBe(
          false,
        );
    }
    expect([...hints].sort()).toEqual(["null", "seer", "witch"]);
    expect(
      createDeal({ ...c, packHint: false }, seededRandom(1)).hintRole,
    ).toBe(null);
  });

  it("Neue Runden lassen nichts weg und haben keine Reserve", () => {
    expect(laptopConfig(8)).toMatchObject({
      omitCount: 0,
      thiefMode: "steal",
      piperMode: "silent",
    });
    const c = setup(8);
    expect(roleCard("thief", c).description).toContain(
      "Du übernimmst ihre Rolle",
    );
    expect(
      roleCard("thief", { ...c, thiefMode: "reserve" }).description,
    ).toContain("zwei übrige Karten");
    expect(roleCard("piper", c).description).toContain("erfährt nichts davon");
    expect(
      roleCard("piper", { ...c, piperMode: "classic" }).description,
    ).toContain("zwei andere Personen");
  });
});

describe("Ältere Partien", () => {
  it("behalten Reserve-Dieb, klassischen Flötenspieler und ihre Auslassung", () => {
    const s = JSON.parse(
      JSON.stringify(table(["thief", "piper", "werewolf", "seer", "villager"])),
    );
    for (const key of [
      "omitCount",
      "lockedRoles",
      "thiefMode",
      "piperMode",
      "wolfCubCount",
      "knightMode",
      "openStart",
      "packHint",
    ])
      delete s.config[key];
    for (const key of [
      "omittedRoles",
      "prelude",
      "theft",
      "lastHost",
      "revenge",
      "hintRole",
      "luck",
    ])
      delete s[key];
    delete s.nightDraft.visitTarget;
    delete s.nightDraft.bonusTarget;
    s.config.omitOneSpecial = true;
    s.config.specialRoles.push("sister", "witch");
    s.omittedRole = "witch";
    // Früher konnte genau eine Schwester in der Reserve landen.
    s.reserveCards = ["sister", "villager"];
    s.players[4].role = "sister";
    s.undoHistory = [structuredClone({ ...s, undoHistory: undefined })];
    const game = parseGame(JSON.stringify(s));
    for (const state of [game, ...game.undoHistory]) {
      expect(state.config).toMatchObject({
        omitCount: 1,
        thiefMode: "reserve",
        piperMode: "classic",
        lockedRoles: [],
      });
      expect(state.omittedRoles).toEqual(["witch"]);
      expect(state.reserveCards).toEqual(["sister", "villager"]);
      expect(state.revenge).toEqual([]);
    }
    const night = act(game, { type: "BEGIN_NIGHT" });
    expect(getNightSchedule(night).map((x) => x.step)).not.toContain("stolen");
    expect(getNightSchedule(night).at(-1)!.step).toBe("charmed");
    const kept = act(night, { type: "NIGHT_ACTION", step: "thief" });
    expect(roleOf(kept, "0")).toBe("thief");
  });
});
