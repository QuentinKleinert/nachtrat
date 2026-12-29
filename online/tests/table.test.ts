import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { advanceIfDue, joinRoom } from "../server/model";
import { snapshot } from "../server/views";
import { narration } from "../src/ui/Cues";
import { calls } from "../src/content/roles";
import { setup } from "./room";

describe("Tischgerät", () => {
  it("gründet den Raum, spielt nicht mit und sieht nichts Privates", () => {
    const t = setup(
      ["werewolf", "seer", "villager", "villager", "villager"],
      {},
      { table: true },
    );
    const table = t.host;
    expect(table.spectator).toBe(true);
    expect(table.playerId).toBeNull();
    expect(t.room.play!.game.players).toHaveLength(5);
    expect(t.room.play!.game.players.map((p) => p.name)).not.toContain("Tisch");
    const view = snapshot(t.room, table);
    expect(view.private).toBeNull();
    expect(view.task).toBeNull();
    expect(view.self.organizer).toBe(true);
    expect(view.public.members.find((m) => m.id === table.id)?.spectator).toBe(
      true,
    );
    // Die Kartenausgabe wartet nicht auf das Tischgerät.
    t.ackAll();
    expect(t.room.play!.window.phase).toBe("night");
  });
  it("Ein Tischgerät kann auch später einem Raum beitreten", () => {
    const t = setup([
      "werewolf",
      "villager",
      "villager",
      "villager",
      "villager",
    ]);
    expect(t.room.play).not.toBeNull();
    t.room.play = null;
    const m = joinRoom(t.room, randomUUID(), "Box", t.clock.now, true);
    expect(m).toMatchObject({ spectator: true, ready: true });
    // Neue Einstellungen setzen die Bereitschaft zurück, nur nicht beim Tischgerät.
    t.command(t.host, "SETTINGS", {
      settings: t.room.settings,
      moderatorId: null,
    });
    expect(m.ready).toBe(true);
    expect(t.room.members.find((x) => x.id === t.host.id)!.ready).toBe(false);
  });
});

describe("Sofort nochmal", () => {
  it("teilt mit gleichen Leuten und Regeln direkt neu aus", () => {
    const t = setup(
      ["werewolf", "seer", "villager", "villager", "villager"],
      { discussionSeconds: 0, wolfWin: "early" },
      { table: true },
    );
    const before = structuredClone(t.room.settings);
    const firstId = t.room.play!.game.gameId;
    expect(() => t.command(t.host, "REMATCH")).toThrow(/laufende Partie/);
    t.command(t.host, "ABORT", { reason: "Neue Runde" });
    const player = t.room.members[1];
    expect(() => t.command(player, "REMATCH")).toThrow(/Organisation/);
    t.command(t.host, "REMATCH");
    const g = t.room.play!.game;
    expect(g.gameId).not.toBe(firstId);
    expect(g.players.map((p) => p.name)).toEqual(
      t.room.members.filter((m) => !m.spectator).map((m) => m.name),
    );
    expect(t.room.settings).toEqual(before);
    expect(g).toMatchObject({ phase: "deal", round: 0, result: null });
    // Alte Hinweise und Aktionen sind weg, das Tischgerät bleibt ohne Rolle.
    expect(t.room.play!.hints).toEqual({});
    expect(t.host.playerId).toBeNull();
    expect(snapshot(t.room, player).task?.kind).toBe("ack");
  });
});

describe("Erzähler", () => {
  it("führt durch Nacht und Morgen und nennt nur Öffentliches", () => {
    const t = setup(
      ["werewolf", "seer", "villager", "villager", "villager"],
      {},
      { table: true },
    );
    const table = t.host;
    const seen = () => {
      const v = snapshot(t.room, table).public;
      return { phaseId: v.phaseId, phase: v.phase, step: v.step };
    };
    const view = () => ({ ...snapshot(t.room, table), serverNow: t.clock.now });
    let prev = seen();
    t.ackAll();
    const night = narration(prev, view());
    expect(night).toEqual([
      "Die Nacht bricht herein. Das ganze Dorf schläft ein.",
      calls.seer,
    ]);
    prev = seen();
    t.command(t.by("seer")[0], "ACTION", { choice: { target: null } });
    t.readyAll();
    t.clock.now = t.room.play!.window.earliestAt!;
    advanceIfDue(t.room, t.clock.now);
    expect(narration(prev, view())).toEqual([
      "Die Seherin schläft wieder ein.",
      calls.werewolf,
    ]);
    prev = seen();
    const victim = t.room.play!.game.players[2];
    t.command(t.by("werewolf")[0], "ACTION", {
      choice: { target: victim.id },
    });
    t.readyAll();
    t.clock.now = t.room.play!.window.earliestAt!;
    advanceIfDue(t.room, t.clock.now);
    const morning = narration(prev, view());
    expect(morning.slice(0, 3)).toEqual([
      "Die Wölfe schlafen wieder ein.",
      "Es wird Tag. Das Dorf erwacht.",
      `Heute Nacht: ${victim.name} (Dorfbewohner).`,
    ]);
    expect(morning.at(-1)).toMatch(/Minuten Zeit zu diskutieren/);
    // Keine Namen von Rollen, die noch leben.
    const seer = t.room.play!.game.players.find((p) => p.role === "seer")!;
    expect(morning.join(" ")).not.toContain(seer.name);
  });
});
