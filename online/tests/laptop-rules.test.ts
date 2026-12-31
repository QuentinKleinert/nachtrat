// Neue Laptop-Regeln dürfen die Online-Version nicht still verändern.
import { describe, expect, it } from "vitest";
import {
  defaultSettings,
  settingsSchema,
  validateChoice,
} from "../server/model";
import { getNightSchedule } from "../src/game/rules";
import { houseRules, laptopOnly } from "../src/game/setup";
import { setup } from "./room";

const laptopRules = {
  omitCount: 2,
  lockedRoles: ["seer"],
  thiefMode: "steal",
  piperMode: "silent",
  wolfCubCount: 2,
  knightMode: "random",
  openStart: true,
  packHint: true,
};

describe("Online behält seine Regeln", () => {
  it("weist jede Laptop-Rolle auf dem Server ab", () => {
    expect(laptopOnly).toEqual(expect.arrayContaining(["wolfCub", "guest"]));
    for (const role of laptopOnly)
      expect(
        settingsSchema.safeParse({ ...defaultSettings(), specialRoles: [role] })
          .success,
        role,
      ).toBe(false);
  });
  it("kennt keine Laptop-Hausregeln, auch nicht untergeschoben", () => {
    const plain = defaultSettings();
    for (const [key, value] of Object.entries(laptopRules)) {
      expect(plain).not.toHaveProperty(key);
      const tried = settingsSchema.safeParse({ ...plain, [key]: value });
      if (tried.success) expect(tried.data).not.toHaveProperty(key);
    }
  });
  it("startet weiter mit Reserve-Dieb und ohne neue Nachtschritte", () => {
    const { room } = setup([
      "werewolf",
      "thief",
      "seer",
      "villager",
      "villager",
    ]);
    const game = room.play!.game;
    expect(houseRules(game.config)).toMatchObject({
      thief: "reserve",
      piper: "classic",
      omit: 0,
    });
    game.round = 1;
    const steps = getNightSchedule(game).map((x) => x.step);
    expect(steps[0]).toBe("thief");
    expect(steps).not.toContain("stolen");
    expect(game.prelude).toBe(false);
  });
  it("nimmt für neue Nachtschritte keine Eingaben an", () => {
    for (const kind of ["stolen", "guest"] as const)
      expect(() =>
        validateChoice({ kind, targets: [] } as never, { target: "x" }),
      ).toThrow();
  });
});
