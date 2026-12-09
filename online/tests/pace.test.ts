import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  advanceIfDue,
  applyCommand,
  canSkip,
  createRoom,
  joinRoom,
  normalizeRoom,
  RELAXED_STEP_MS,
  VOTE_GRACE_MS,
} from "../server/model";
import type { Member, Room, Settings } from "../server/types";
import { snapshot } from "../server/views";
import type { Role, SpecialRole } from "../src/game/types";

const names = ["Kim", "Toni", "Jule", "Lea", "Mara", "Loris", "Ben", "Nora"];

function setup(roles: Role[], settings: Partial<Settings> = {}) {
  const clock = { now: 100000 };
  const room = createRoom(randomUUID(), "Alex", clock.now);
  for (const name of names.slice(0, roles.length - 1))
    joinRoom(room, randomUUID(), name, clock.now);
  Object.assign(room.settings, {
    mode: "auto",
    pace: "relaxed",
    wolfCount: roles.filter((r) => r === "werewolf").length,
    specialRoles: [
      ...new Set(roles.filter((r) => r !== "werewolf" && r !== "villager")),
    ] as SpecialRole[],
    omitOneSpecial: false,
    mayorEnabled: false,
    ...settings,
  });
  room.members.forEach((m) => (m.ready = true));
  const command = (
    member: Member,
    type: string,
    payload: Record<string, unknown> = {},
  ) =>
    applyCommand(
      room,
      member,
      {
        roomId: room.id,
        gameId: room.play?.game.gameId ?? null,
        phaseId: room.play?.window.id ?? null,
        commandId: randomUUID(),
        commandType: type,
        expectedOwnActionVersion:
          room.play?.window.actions[member.id]?.version ?? 0,
        payload,
      },
      clock.now,
    );
  command(room.members[0], "START");
  room.play!.game.players.forEach((p, i) => {
    p.role = roles[i];
    p.initialRole = roles[i];
  });
  room.play!.game.reserveCards = [];
  const host = room.members[0];
  const by = (role: Role) =>
    room.members.filter((m) =>
      room.play!.game.players.some(
        (p) => p.id === m.playerId && p.role === role && p.alive,
      ),
    );
  const ackAll = () => {
    for (const m of room.members) command(m, "ACTION", { choice: {} });
    expect(advanceIfDue(room, clock.now)).toBe(true);
  };
  const readyAll = () => {
    for (const m of room.members.filter((m) =>
      room.play!.game.players.some((p) => p.id === m.playerId && p.alive),
    ))
      if (!room.play!.window.ready.includes(m.id)) command(m, "PHASE_READY");
  };
  return { room, clock, command, host, by, ackAll, readyAll };
}

describe("Ohne Zeitlimit", () => {
  it("Kartenausgabe wartet ohne Frist und endet sofort, wenn alle bestätigt haben", () => {
    const t = setup(["werewolf", "seer", "villager", "villager", "villager"]);
    expect(t.room.play!.window.deadlineAt).toBeNull();
    for (const m of t.room.members.slice(1))
      t.command(m, "ACTION", { choice: {} });
    t.clock.now += 30 * 60 * 1000;
    expect(advanceIfDue(t.room, t.clock.now)).toBe(false);
    expect(snapshot(t.room, t.host).public.progress).toEqual({
      done: 4,
      total: 5,
    });
    t.command(t.host, "ACTION", { choice: {} });
    expect(advanceIfDue(t.room, t.clock.now)).toBe(true);
    expect(t.room.play!.window.phase).toBe("night");
  });
  it("Nachtschritt endet erst, wenn alle bereit sind, und nie vor der Mindestzeit", () => {
    const t = setup(["werewolf", "seer", "villager", "villager", "villager"]);
    t.ackAll();
    const w = t.room.play!.window;
    expect(w.step).toBe("seer");
    expect(w.deadlineAt).toBeNull();
    const [lo, hi] = RELAXED_STEP_MS;
    expect(w.earliestAt! - w.startedAt).toBeGreaterThanOrEqual(lo);
    expect(w.earliestAt! - w.startedAt).toBeLessThanOrEqual(hi);
    for (const m of t.room.members.filter((m) => !t.by("seer").includes(m)))
      t.command(m, "PHASE_READY");
    t.clock.now += 10 * 60 * 1000;
    expect(advanceIfDue(t.room, t.clock.now)).toBe(false);
    t.command(t.by("seer")[0], "ACTION", { choice: { target: null } });
    expect(advanceIfDue(t.room, t.clock.now)).toBe(true);
    expect(t.room.play!.window.step).toBe("werewolf");
    // Auch ein schnell bestätigter Schritt wartet die Mindestzeit ab.
    t.readyAll();
    t.command(t.by("werewolf")[0], "ACTION", { choice: { target: null } });
    expect(advanceIfDue(t.room, t.room.play!.window.startedAt + lo - 1)).toBe(
      false,
    );
    expect(advanceIfDue(t.room, t.room.play!.window.earliestAt!)).toBe(true);
  });
  it("Nachts verraten Bestätigungen öffentlich nichts", () => {
    const t = setup(["werewolf", "seer", "villager", "villager", "villager"]);
    t.ackAll();
    const watcher = t.room.members.find(
      (m) => !t.by("seer").includes(m) && !t.by("werewolf").includes(m),
    )!;
    const before = snapshot(t.room, watcher).public;
    expect(before.clock!.pending).toBeNull();
    t.readyAll();
    t.command(t.by("seer")[0], "ACTION", { choice: { target: null } });
    expect(snapshot(t.room, watcher).public.publicRevision).toBe(
      before.publicRevision,
    );
  });
  it("Abstimmung: kurze Bedenkzeit nach der letzten Stimme, Änderungen verlängern sie", () => {
    const t = setup([
      "werewolf",
      "villager",
      "villager",
      "villager",
      "villager",
    ]);
    t.ackAll();
    for (const step of ["werewolf"]) {
      expect(t.room.play!.window.step).toBe(step);
      t.readyAll();
      t.command(t.by("werewolf")[0], "ACTION", { choice: { target: null } });
      t.clock.now = t.room.play!.window.earliestAt!;
      expect(advanceIfDue(t.room, t.clock.now)).toBe(true);
    }
    expect(t.room.play!.window.phase).toBe("dayDiscussion");
    t.command(t.host, "START_VOTE");
    const w = () => t.room.play!.window;
    expect(w().phase).toBe("dayVote");
    expect(w().deadlineAt).toBeNull();
    const target = t.room.play!.game.players[1].id;
    for (const m of t.room.members.slice(0, 4))
      t.command(m, "ACTION", {
        choice: { target: m.playerId === target ? null : target },
      });
    expect(advanceIfDue(t.room, t.clock.now)).toBe(false);
    expect(snapshot(t.room, t.host).public.clock!.pending).toBe(true);
    t.command(t.room.members[4], "ACTION", { choice: { target } });
    expect(advanceIfDue(t.room, t.clock.now)).toBe(true);
    expect(w().closingAt).toBe(t.clock.now + VOTE_GRACE_MS);
    t.clock.now += 3000;
    t.command(t.room.members[4], "ACTION", { choice: { target: null } });
    expect(w().closingAt).toBe(t.clock.now + VOTE_GRACE_MS);
    t.clock.now += VOTE_GRACE_MS - 1;
    expect(advanceIfDue(t.room, t.clock.now)).toBe(false);
    t.clock.now += 1;
    expect(advanceIfDue(t.room, t.clock.now)).toBe(true);
    expect(t.room.play!.game.players[1].alive).toBe(false);
  });
  it("Nicht mehr warten: tagsüber nach kurzer Zeit, nachts erst nach 30 Sekunden", () => {
    const t = setup(["werewolf", "seer", "villager", "villager", "villager"]);
    t.command(t.host, "ACTION", { choice: {} });
    expect(canSkip(t.room, t.clock.now + 9999)).toBe(false);
    expect(canSkip(t.room, t.clock.now + 10000)).toBe(true);
    t.clock.now += 10000;
    t.command(t.host, "DEFAULTS", { confirm: true });
    expect(t.room.play!.window.phase).toBe("night");
    const start = t.room.play!.window.startedAt;
    expect(canSkip(t.room, start + 29999)).toBe(false);
    expect(canSkip(t.room, start + 30000)).toBe(true);
    expect(() => t.command(t.host, "EXTEND")).toThrow(/kein Zeitlimit/);
  });
  it("Wölfe: Es zählt die Mehrheit der bestätigten Wölfe", () => {
    const t = setup([
      "werewolf",
      "werewolf",
      "werewolf",
      "villager",
      "villager",
      "villager",
      "villager",
    ]);
    t.ackAll();
    const [a, b, c] = t.by("werewolf");
    const [v1, v2] = t.room.play!.game.players.slice(3);
    t.readyAll();
    t.command(a, "ACTION", { choice: { target: v1.id } });
    t.command(b, "ACTION", { choice: { target: v2.id } });
    t.command(c, "ACTION", { choice: { target: v1.id } });
    // Uneinig: ohne Zeitlimit wartet das Rudel auf Einigung …
    t.clock.now = t.room.play!.window.earliestAt!;
    expect(advanceIfDue(t.room, t.clock.now)).toBe(false);
    // … oder die Organisation schließt nach 30 Sekunden mit Mehrheit.
    t.clock.now = t.room.play!.window.startedAt + 30000;
    t.command(t.host, "DEFAULTS", { confirm: true });
    expect(t.room.play!.game.players.find((p) => p.id === v1.id)!.alive).toBe(
      false,
    );
  });
  it("Wölfe im Gleichstand greifen niemanden an", () => {
    const t = setup([
      "werewolf",
      "werewolf",
      "villager",
      "villager",
      "villager",
      "villager",
    ]);
    t.ackAll();
    const [a, b] = t.by("werewolf");
    const [v1, v2] = t.room.play!.game.players.slice(2);
    t.readyAll();
    t.command(a, "ACTION", { choice: { target: v1.id } });
    t.command(b, "ACTION", { choice: { target: v2.id } });
    t.clock.now = t.room.play!.window.startedAt + 30000;
    t.command(t.host, "DEFAULTS", { confirm: true });
    expect(t.room.play!.game.players.every((p) => p.alive)).toBe(true);
  });
});

describe("Mit Zeitlimit", () => {
  it("Nacht endet am Zeitende ohne Pause, fehlende Aktionen verfallen", () => {
    const t = setup(["werewolf", "seer", "villager", "villager", "villager"], {
      pace: "timed",
      nightSeconds: 30,
    });
    expect(t.room.play!.window.deadlineAt).toBeNull();
    t.ackAll();
    const w = t.room.play!.window;
    expect(w.deadlineAt! - w.startedAt).toBe(30000);
    t.command(t.by("seer")[0], "ACTION", { choice: { target: null } });
    expect(advanceIfDue(t.room, w.deadlineAt! - 1)).toBe(false);
    expect(advanceIfDue(t.room, w.deadlineAt!)).toBe(true);
    expect(t.room.play!.window.paused).toBeNull();
    expect(t.room.play!.window.step).toBe("werewolf");
  });
  it("Abstimmung endet früher, wenn alle abgestimmt haben, sonst als Enthaltung", () => {
    const t = setup(
      ["werewolf", "villager", "villager", "villager", "villager"],
      {
        pace: "timed",
        voteSeconds: 60,
      },
    );
    t.ackAll();
    t.clock.now = t.room.play!.window.deadlineAt!;
    expect(advanceIfDue(t.room, t.clock.now)).toBe(true);
    t.command(t.host, "START_VOTE");
    const deadline = t.room.play!.window.deadlineAt!;
    t.command(t.host, "ACTION", { choice: { target: null } });
    expect(advanceIfDue(t.room, deadline)).toBe(true);
    expect(t.room.play!.game.lastVote).toEqual([]);
    expect(t.room.play!.window.paused).toBeNull();
  });
});

describe("Neue Rollen online", () => {
  it("Rabe markiert nachts, der Morgen nennt die Person öffentlich", () => {
    const t = setup(["werewolf", "raven", "villager", "villager", "villager"]);
    t.ackAll();
    t.readyAll();
    t.command(t.by("werewolf")[0], "ACTION", { choice: { target: null } });
    t.clock.now = t.room.play!.window.earliestAt!;
    advanceIfDue(t.room, t.clock.now);
    expect(t.room.play!.window.step).toBe("raven");
    const raven = t.by("raven")[0];
    const task = snapshot(t.room, raven).task!;
    expect(task.kind).toBe("raven");
    expect(task.targets.map((x) => x.id)).not.toContain(raven.playerId);
    const target = t.room.play!.game.players[3].id;
    t.readyAll();
    t.command(raven, "ACTION", { choice: { target } });
    t.clock.now = t.room.play!.window.earliestAt!;
    advanceIfDue(t.room, t.clock.now);
    expect(t.room.play!.window.phase).toBe("dayDiscussion");
    expect(snapshot(t.room, t.host).public.morning.ravenMark).toBe(target);
  });
  it("Enthüllter Dorfdepp hat keine Stimmaufgabe mehr", () => {
    const t = setup(["werewolf", "idiot", "villager", "villager", "villager"]);
    t.ackAll();
    const g = t.room.play!.game;
    const idiot = t.by("idiot")[0];
    g.idiotRevealed = idiot.playerId;
    t.readyAll();
    t.command(t.by("werewolf")[0], "ACTION", { choice: { target: null } });
    t.clock.now = t.room.play!.window.earliestAt!;
    advanceIfDue(t.room, t.clock.now);
    t.command(t.host, "START_VOTE");
    expect(snapshot(t.room, idiot).task).toBeNull();
    const pub = snapshot(t.room, t.host).public;
    expect(pub.players.find((p) => p.id === idiot.playerId)).toMatchObject({
      silenced: true,
      revealedRole: "idiot",
    });
    expect(pub.progress!.total).toBe(4);
  });
  it("Dorfältester erfährt privat, dass sein Extraleben verbraucht ist", () => {
    const t = setup(["werewolf", "elder", "villager", "villager", "villager"]);
    t.ackAll();
    const elder = t.by("elder")[0];
    t.readyAll();
    t.command(t.by("werewolf")[0], "ACTION", {
      choice: { target: elder.playerId },
    });
    t.clock.now = t.room.play!.window.earliestAt!;
    advanceIfDue(t.room, t.clock.now);
    expect(
      t.room.play!.game.players.find((p) => p.id === elder.playerId)!.alive,
    ).toBe(true);
    expect(snapshot(t.room, elder).private!.hints.at(-1)!.text).toMatch(
      /Extraleben/,
    );
    expect(snapshot(t.room, t.host).private!.hints).toEqual([]);
  });
});

it("Räume aus der Vorversion erhalten die neuen Einstellungen", () => {
  const room = createRoom(randomUUID(), "Alex", 1) as Room;
  const old = structuredClone(room) as unknown as {
    settings: Record<string, unknown>;
  };
  for (const key of ["pace", "mayorVote", "wolfWin", "cupidSelf"])
    delete old.settings[key];
  const fixed = normalizeRoom(old as unknown as Room);
  expect(fixed.settings).toMatchObject({
    pace: "relaxed",
    mayorVote: "tiebreak",
    wolfWin: "last",
    cupidSelf: true,
  });
});
