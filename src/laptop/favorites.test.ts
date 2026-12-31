// Nachtlänge beim Aufbau und Auslosen aus Favoriten.
import { describe, expect, it } from "vitest";
import {
  houseRules,
  seededRandom,
  specials,
  validateSetup,
} from "../game/setup";
import { getNightSchedule, nightCalls } from "../game/rules";
import type { Config, SpecialRole } from "../game/types";
import { act, at, kill, setup, table } from "../../tests/testkit";
import { announcement } from "./announce";
import { drawFavorites, regularCalls, roleCalls } from "./favorites";

const calls = (
  n: number,
  specialRoles: SpecialRole[],
  c: Partial<Config> = {},
) => nightCalls(setup(n, { specialRoles, ...c }));

describe("Aufrufe pro Nacht", () => {
  it("nennt die Zahlen aus dem Praxistest", () => {
    const base: SpecialRole[] = [
      "urwolf",
      "seer",
      "witch",
      "hunter",
      "cupid",
      "wildChild",
      "bearTamer",
    ];
    const classic = { piperMode: "classic" as const };
    expect(
      calls(12, [...base, "bodyguard", "fox", "raven", "piper"], classic),
    ).toMatchObject({ first: 12, even: 9, odd: 9 });
    expect(
      calls(12, [...base, "bodyguard", "elder", "idiot", "knight"]),
    ).toMatchObject({ first: 8, even: 5, odd: 5 });
    // Die Empfehlung für zwölf Personen.
    expect(calls(12, [...base, "idiot"], { wolfCount: 3 })).toEqual({
      prelude: 0,
      first: 7,
      even: 4,
      odd: 4,
    });
  });
  it("zählt Gruppen und Sonderfälle richtig", () => {
    expect(calls(8, [])).toEqual({ prelude: 0, first: 1, even: 1, odd: 1 });
    expect(calls(8, ["cupid"]).first).toBe(3);
    expect(calls(8, ["whiteWolf"])).toMatchObject({
      first: 1,
      even: 2,
      odd: 1,
    });
    expect(calls(8, ["piper"], { piperMode: "classic" }).even).toBe(3);
    expect(calls(8, ["piper"]).even).toBe(2);
    expect(calls(8, ["thief", "angel"])).toMatchObject({
      prelude: 2,
      first: 1,
    });
    expect(calls(8, ["gravedigger"])).toMatchObject({ first: 1, even: 2 });
  });
  it("bleibt gleich, auch wenn Rollen fehlen oder tot sind", () => {
    const s = kill(
      table(["seer", "witch", "werewolf", "villager", "villager"]),
      "0",
    );
    s.omittedRoles = ["fox"];
    s.config.specialRoles.push("fox");
    expect(getNightSchedule(at(s, null, 2))).toHaveLength(
      nightCalls(s.config).even,
    );
  });
  it("jede Rolle kostet unabhängig von den anderen gleich viel", () => {
    const rng = seededRandom(5);
    for (let i = 0; i < 300; i++) {
      const c = setup(18, {
        specialRoles: specials.filter(() => rng(2)),
        piperMode: rng(2) ? "silent" : "classic",
        thiefMode: rng(2) ? "steal" : "reserve",
      });
      const sum = (key: "even" | "odd") =>
        c.specialRoles.reduce((n, r) => n + roleCalls(c, r)[key], 1);
      expect(nightCalls(c)).toMatchObject({
        even: sum("even"),
        odd: sum("odd"),
      });
    }
  });
});

describe("Aus Favoriten auslosen", () => {
  const pool: SpecialRole[] = [
    "seer",
    "witch",
    "hunter",
    "cupid",
    "fox",
    "raven",
    "bodyguard",
    "elder",
    "idiot",
    "bearTamer",
    "sister",
    "knight",
    "urwolf",
    "whiteWolf",
    "actor",
  ];
  it("zieht nur verträgliche Runden und hält die Obergrenze in jeder Nacht", () => {
    const rng = seededRandom(1);
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const n = 8 + rng(11);
      const c = setup(n, {
        specialRoles: pool,
        wolfCount: 2,
        omitCount: rng(3),
      });
      const size = 4 + rng(3);
      const limit = 4 + rng(3);
      const drawn = drawFavorites(c, size, limit, rng);
      if (!drawn.roles) throw Error(drawn.reason);
      const next = {
        ...c,
        specialRoles: drawn.roles,
        omitCount: drawn.omitCount,
      };
      expect(drawn.roles).toHaveLength(size);
      expect(validateSetup(next).errors).toEqual([]);
      expect(regularCalls(next)).toBeLessThanOrEqual(limit);
      expect(houseRules(next).omit).toBe(c.omitCount);
      drawn.roles.forEach((r) => seen.add(r));
    }
    // Jeder Favorit kommt vor.
    expect([...seen].sort()).toEqual([...pool].sort());
  });
  it("jede passende Auswahl ist gleich wahrscheinlich", () => {
    const rng = seededRandom(9);
    const c = setup(8, { specialRoles: ["seer", "witch", "hunter", "fox"] });
    const hits = new Map<string, number>();
    for (let i = 0; i < 6000; i++) {
      const key = drawFavorites(c, 2, null, rng).roles!.join();
      hits.set(key, (hits.get(key) ?? 0) + 1);
    }
    expect(hits.size).toBe(6);
    for (const n of hits.values()) expect(Math.abs(n - 1000)).toBeLessThan(130);
  });
  it("Rollen mit Stecknadel sind immer dabei", () => {
    const rng = seededRandom(3);
    const c = setup(10, {
      specialRoles: pool,
      lockedRoles: ["witch", "bearTamer"],
      omitCount: 1,
    });
    for (let i = 0; i < 100; i++)
      expect(drawFavorites(c, 4, null, rng).roles).toEqual(
        expect.arrayContaining(["witch", "bearTamer"]),
      );
    expect(drawFavorites(c, 1, null, rng)).toEqual({
      roles: null,
      reason: "2 Rollen sind mit der Stecknadel festgesetzt.",
      fix: { size: 2 },
    });
  });
  it("nennt bei Unmöglichem den Grund und eine Änderung, die hilft", () => {
    const rng = seededRandom(4);
    const night = setup(12, {
      specialRoles: ["seer", "witch", "fox", "raven", "bodyguard"],
    });
    const tooLong = drawFavorites(night, 5, 4, rng);
    expect(tooLong).toEqual({
      roles: null,
      reason: "5 dieser Rollen brauchen mindestens 6 Aufrufe pro Nacht.",
      fix: { limit: 6 },
    });
    expect(drawFavorites(night, 5, 6, rng).roles).toHaveLength(5);
    expect(drawFavorites(night, 9, null, rng)).toEqual({
      roles: null,
      reason: "Es sind nur 5 Rollen markiert.",
      fix: { size: 5 },
    });
    const small = setup(5, { specialRoles: pool, wolfCount: 1 });
    const crowded = drawFavorites(small, 9, null, rng);
    expect(crowded.roles).toBeNull();
    expect(crowded).toMatchObject({
      reason: "Für 9 Rollen reichen Plätze oder Wölfe nicht.",
      fix: { size: 5 },
    });
    expect(drawFavorites(small, 5, null, rng).roles).toHaveLength(5);
  });
  it("rechnet auch mit allen Rollen als Favoriten schnell", () => {
    const rng = seededRandom(2);
    const slow: string[] = [];
    for (const n of [5, 12, 18])
      for (const wolfCount of n === 5 ? [1, 2] : [1, 4])
        for (const size of [1, 9, 20, 28])
          for (const limit of [null, 1, 5])
            for (const omitCount of [0, 2, 6]) {
              const c = setup(n, {
                specialRoles: specials,
                omitCount,
                wolfCount,
                wolfCubCount: 2,
              });
              const start = performance.now();
              const result = drawFavorites(c, size, limit, rng);
              const ms = performance.now() - start;
              const what = JSON.stringify({
                n,
                wolfCount,
                size,
                limit,
                omitCount,
              });
              if (ms > 1500) slow.push(`${Math.round(ms)} ms ${what}`);
              // Der angebotene Ausweg funktioniert immer.
              if (!result.roles && result.fix)
                expect(
                  "size" in result.fix
                    ? drawFavorites(c, result.fix.size, limit, rng).roles
                    : drawFavorites(c, size, result.fix.limit, rng).roles,
                  what,
                ).not.toBeNull();
            }
    expect(slow).toEqual([]);
  }, 60000);
  it("sagt den gezogenen Kreis an, aber nicht, was darin fehlt", () => {
    const c = setup(9, {
      specialRoles: ["seer", "witch", "hunter", "fox", "bearTamer"],
      omitCount: 1,
    });
    expect(announcement(c)[1]).toBe(
      "Zur Auswahl stehen Seherin, Hexe, Jäger, Fuchs und Bärenführer. Davon kommen vier ins Spiel. Welche fehlt, bleibt geheim.",
    );
  });
  it("die ausgelassene Rolle bleibt im Nachtplan", () => {
    const s = table(["seer", "werewolf", "villager", "villager", "villager"], {
      specialRoles: ["seer", "piper"],
      omitCount: 1,
    });
    s.omittedRoles = ["piper"];
    const night = act(s, { type: "BEGIN_NIGHT" });
    expect(getNightSchedule(night).map((x) => [x.step, x.phantom])).toEqual([
      ["seer", false],
      ["piper", true],
      ["werewolf", false],
    ]);
  });
});
