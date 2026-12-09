import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import {
  advanceIfDue,
  applyCommand,
  createRoom,
  joinRoom,
} from "../server/model";
import type { Member, Settings } from "../server/types";
import type { Role, SpecialRole } from "../src/game/types";
import { isWolfRole } from "../src/game/setup";

/** Ein Raum mit festen Rollen in Sitzreihenfolge, bereit nach dem Start. */
const names = ["Kim", "Toni", "Jule", "Lea", "Mara", "Loris", "Ben", "Nora"];

export function setup(
  roles: Role[],
  settings: Partial<Settings> = {},
  opts: { table?: boolean } = {},
) {
  const clock = { now: 100000 };
  // Mit Tischgerät: Es gründet den Raum und spielt nicht mit.
  const room = opts.table
    ? createRoom(randomUUID(), "Tisch", clock.now, true)
    : createRoom(randomUUID(), "Alex", clock.now);
  const joiners = opts.table
    ? ["Alex", ...names].slice(0, roles.length)
    : names.slice(0, roles.length - 1);
  for (const name of joiners) joinRoom(room, randomUUID(), name, clock.now);
  Object.assign(room.settings, {
    mode: "auto",
    pace: "relaxed",
    wolfCount: roles.filter(isWolfRole).length,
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
    for (const m of room.members.filter((x) => x.playerId))
      command(m, "ACTION", { choice: {} });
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
