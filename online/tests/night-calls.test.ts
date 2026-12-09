import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { calls } from "../src/content/roles";
import {
  advanceIfDue,
  applyCommand,
  createRoom,
  joinRoom,
} from "../server/model";
import type { Member } from "../server/types";
import { snapshot } from "../server/views";

for (const mode of ["moderated", "auto"] as const) {
  it.each(["aktiv", "ausgeschieden", "ausgelassen"] as const)(
    mode + " ruft die Seherin öffentlich gleich auf (%s)",
    (status) => {
      let now = 100000;
      const room = createRoom(randomUUID(), "Alex", now);
      const host = room.members[0];
      for (const name of ["Kim", "Toni", "Jule", "Lea", "Mara", "Loris"])
        joinRoom(room, randomUUID(), name, now);
      Object.assign(room.settings, {
        mode,
        pace: "timed",
        specialRoles: ["seer"],
        omitOneSpecial: status === "ausgelassen",
        mayorEnabled: false,
        wolfCount: 1,
      });
      if (mode === "moderated") room.moderatorId = host.id;
      room.members.forEach((m) => {
        m.ready = true;
      });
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
            expectedOwnActionVersion: 0,
            payload,
          },
          now,
        );
      command(host, "START");
      const play = room.play!;
      for (const m of room.members.filter((m) => m.playerId))
        command(m, "ACTION", { choice: {} });
      const seer = play.game.players.find((p) => p.role === "seer");
      if (status === "ausgeschieden") seer!.alive = false;
      if (mode === "moderated") {
        command(host, "NEXT");
        command(host, "NEXT");
      } else {
        now = play.window.deadlineAt!;
        expect(advanceIfDue(room, now)).toBe(true);
      }
      const views = room.members.map((m) => snapshot(room, m));
      for (const view of views) {
        expect(view.public.step).toBe("seer");
        expect(view.public.call).toBe(calls.seer);
        expect(
          view.public.clock!.deadlineAt! - view.public.clock!.startedAt,
        ).toBe(room.settings.nightSeconds * 1000);
        if (!view.self.moderator) expect(view.moderator).toBeNull();
      }
      if (mode === "moderated")
        expect(views[0].moderator!.phantom).toBe(status !== "aktiv");
      const active = room.members.filter(
        (m) => snapshot(room, m).task?.kind === "seer",
      );
      expect(active).toHaveLength(status === "aktiv" ? 1 : 0);
      if (active.length)
        command(active[0], "ACTION", { choice: { target: null } });
      if (mode === "moderated") command(host, "NEXT");
      else {
        for (const m of room.members.filter((m) =>
          play.game.players.some((p) => p.id === m.playerId && p.alive),
        ))
          command(m, "PHASE_READY");
        expect(advanceIfDue(room, play.window.deadlineAt! - 1)).toBe(false);
        expect(advanceIfDue(room, play.window.deadlineAt!)).toBe(true);
      }
      expect(play.window.step).toBe("werewolf");
      expect(play.game.nightDraft.seerTarget).toBeNull();
    },
  );
}
