import { describe, expect, it } from "vitest";
import { advanceIfDue } from "../server/model";
import { snapshot } from "../server/views";
import { setup } from "./room";

/** Schließt einen entspannten Nachtschritt, nachdem alle bereit sind. */
function next(t: ReturnType<typeof setup>) {
  t.readyAll();
  t.clock.now = Math.max(t.clock.now, t.room.play!.window.earliestAt ?? 0);
  expect(advanceIfDue(t.room, t.clock.now)).toBe(true);
}

describe("Weitere Rollen online", () => {
  it("Urwolf infiziert: Das Opfer erfährt es privat und jagt danach mit dem Rudel", () => {
    const t = setup([
      "werewolf",
      "urwolf",
      "seer",
      "villager",
      "villager",
      "villager",
    ]);
    t.ackAll();
    expect(t.room.play!.window.step).toBe("seer");
    t.command(t.by("seer")[0], "ACTION", { choice: { target: null } });
    next(t);
    const pack = t.room.members.filter((m) =>
      ["werewolf", "urwolf"].includes(
        t.room.play!.game.players.find((p) => p.id === m.playerId)!.role,
      ),
    );
    const seer = t.by("seer")[0];
    expect(
      snapshot(t.room, pack[1])
        .wolves?.map((w) => w.id)
        .sort(),
    ).toEqual(pack.map((m) => m.id).sort());
    for (const w of pack)
      t.command(w, "ACTION", { choice: { target: seer.playerId } });
    next(t);
    expect(t.room.play!.window.step).toBe("urwolf");
    const task = snapshot(t.room, pack[1]).task!;
    expect(task).toMatchObject({ kind: "urwolf", wolfTarget: seer.playerId });
    t.command(pack[1], "ACTION", { choice: { infect: true } });
    next(t);
    const g = t.room.play!.game;
    expect(g.players.find((p) => p.id === seer.playerId)!.alive).toBe(true);
    expect(g.converted).toEqual([seer.playerId]);
    const secret = snapshot(t.room, seer).private!;
    expect(secret.converted).toBe(true);
    expect(secret.hints.at(-1)!.text).toMatch(/Urwolf hat dich infiziert/);
    expect(snapshot(t.room, t.by("villager")[0]).private!.converted).toBe(
      false,
    );
    // Nächste Nacht: Die infizierte Seherin prüft weiter und jagt mit dem Rudel.
    t.command(t.host, "START_VOTE");
    for (const m of t.room.members) t.command(m, "ACTION", { choice: {} });
    advanceIfDue(t.room, t.clock.now);
    t.clock.now += 5000;
    advanceIfDue(t.room, t.clock.now);
    expect(t.room.play!.window.step).toBe("seer");
    expect(snapshot(t.room, seer).task?.kind).toBe("seer");
    t.command(seer, "ACTION", { choice: { target: null } });
    next(t);
    expect(t.room.play!.window.step).toBe("werewolf");
    expect(snapshot(t.room, seer).task?.kind).toBe("werewolf");
    expect(snapshot(t.room, seer).wolves).toHaveLength(3);
  });
  it("Schwestern kennen sich privat, sonst niemand", () => {
    const t = setup(["werewolf", "sister", "sister", "villager", "villager"]);
    t.ackAll();
    expect(t.room.play!.window.step).toBe("sisters");
    const [a, b] = t.by("sister");
    expect(snapshot(t.room, a).task?.kind).toBe("sisters");
    expect(snapshot(t.room, a).private!.sister).toBe(
      t.room.members.find((m) => m.id === b.id)!.name,
    );
    expect(snapshot(t.room, t.host).private!.sister).toBeNull();
    expect(
      snapshot(t.room, t.host).public.players.every((p) => !p.revealedRole),
    ).toBe(true);
  });
  it("Fuchs bekommt sein Ergebnis privat und verliert die Spürnase", () => {
    const t = setup(["villager", "fox", "villager", "villager", "werewolf"]);
    t.ackAll();
    const fox = t.by("fox")[0];
    t.command(fox, "ACTION", {
      choice: { target: t.room.play!.game.players[2].id },
    });
    next(t);
    expect(snapshot(t.room, fox).private!.hints.at(-1)!.text).toMatch(
      /Kein Werwolf/,
    );
    expect(t.room.play!.game.foxPower).toBe(false);
  });
  it("Weißer Werwolf hat nur in geraden Nächten eine Aufgabe, nur gegen Wölfe", () => {
    const t = setup([
      "werewolf",
      "whiteWolf",
      "villager",
      "villager",
      "villager",
      "villager",
    ]);
    t.ackAll();
    expect(t.room.play!.window.step).toBe("werewolf");
    const white = t.by("whiteWolf")[0];
    expect(snapshot(t.room, white).task?.kind).toBe("werewolf");
    t.room.play!.game.round = 2;
    t.room.play!.window.step = "whiteWolf";
    const task = snapshot(t.room, white).task!;
    expect(task.kind).toBe("whiteWolf");
    expect(task.targets.map((x) => x.id)).toEqual([
      t.room.play!.game.players[0].id,
    ]);
  });
});
