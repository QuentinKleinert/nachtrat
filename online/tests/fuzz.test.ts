import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  advanceIfDue,
  applyCommand,
  createRoom,
  joinRoom,
  taskFor,
} from "../server/model";
import type { Choice, Member, Task } from "../server/types";
import { snapshot } from "../server/views";
import { onlineSpecials, seededRandom, validateSetup } from "../src/game/setup";

/** Ganze Online-Partien mit zufälligen, unaufmerksamen Leuten am Tisch. */
it("Zufällige Online-Partien laufen ohne Fehler bis zum Ende", () => {
  const rooms = Number(process.env.FUZZ_GAMES ?? 60);
  for (let seed = 1; seed <= rooms; seed++) {
    const rng = seededRandom(seed);
    let now = 1_000_000,
      steps = 0,
      where = "";
    const n = 5 + rng(9);
    const table = rng(2) === 0;
    const room = createRoom(randomUUID(), "Host", now, table);
    for (let i = table ? 0 : 1; i < n; i++)
      joinRoom(room, randomUUID(), `P${i}`, now);
    for (;;) {
      Object.assign(room.settings, {
        mode: "auto",
        pace: rng(2) ? "relaxed" : "timed",
        wolfCount: 1 + rng(Math.floor((n - 1) / 2)),
        specialRoles: onlineSpecials.filter(() => rng(100) < 40),
        omitOneSpecial: rng(2) === 0,
        mayorEnabled: rng(2) === 0,
        mayorVote: rng(2) ? "tiebreak" : "double",
        wolfWin: rng(2) ? "last" : "early",
        cupidMode: rng(2) ? "mixed" : "linked",
      });
      const config = {
        ...room.settings,
        names: Array.from({ length: n }, (_, i) => `P${i}`),
        moderator: "",
        moderatorPin: "",
      };
      if (!validateSetup(config).errors.length) break;
    }
    room.members.forEach((m) => (m.ready = true));
    const command = (
      m: Member,
      type: string,
      payload: Record<string, unknown> = {},
    ) =>
      applyCommand(
        room,
        m,
        {
          roomId: room.id,
          gameId: room.play?.game.gameId ?? null,
          phaseId: room.play?.window.id ?? null,
          commandId: randomUUID(),
          commandType: type,
          expectedOwnActionVersion:
            room.play?.window.actions[m.id]?.version ?? 0,
          payload,
        },
        now,
      );
    const choose = (t: Task): Choice => {
      const any = () =>
        t.targets.length && rng(7) ? t.targets[rng(t.targets.length)].id : null;
      switch (t.kind) {
        case "ack":
        case "lovers":
        case "sisters":
          return {};
        case "thief":
          return { reserveIndex: rng(3) ? rng(2) : null };
        case "urwolf":
          return { infect: !!t.wolfTarget && rng(2) === 0 };
        case "witch":
          return {
            heal: !!t.healAvailable && !!t.wolfTarget && rng(3) === 0,
            poisonTarget: t.poisonAvailable && rng(4) === 0 ? any() : null,
          };
        case "cupid": {
          const a = rng(t.targets.length);
          const b = (a + 1 + rng(t.targets.length - 1)) % t.targets.length;
          return { target: t.targets[a].id, secondTarget: t.targets[b].id };
        }
        default:
          return { target: any() };
      }
    };
    const host = room.members[0];
    try {
      command(host, "START");
      while (room.play!.window.phase !== "gameOver") {
        if (++steps > 3000) throw Error("Die Partie findet kein Ende.");
        const w = room.play!.window;
        where = `${w.phase}/${w.step}`;
        if (w.phase === "dayDiscussion") {
          command(host, "START_VOTE");
          continue;
        }
        for (const m of room.members) {
          // Manche passen gerade nicht auf.
          if (rng(12) === 0) continue;
          const t = taskFor(room, m);
          if (t) command(m, "ACTION", { choice: choose(t) });
          else if (
            w.phase === "night" &&
            room.play!.game.players.some((p) => p.id === m.playerId && p.alive)
          )
            command(m, "PHASE_READY");
        }
        // Alle rufen ab: erst Bedenkzeit, dann Auswertung oder Zeitende.
        for (let i = 0; i < 3 && room.play!.window === w; i++) {
          now += 16000;
          advanceIfDue(room, now);
        }
        if (room.play!.window === w && w.deadlineAt !== null) {
          now = Math.max(now, w.deadlineAt);
          advanceIfDue(room, now);
        }
        if (room.play!.window === w) {
          now = Math.max(now, w.startedAt + 31000);
          command(host, "DEFAULTS", { confirm: true });
        }
        for (const m of room.members) snapshot(room, m);
      }
    } catch (e) {
      throw Error(
        `Seed ${seed}, Schritt ${steps}, ${where}: ${(e as Error).message}\n${JSON.stringify(room.settings)}`,
      );
    }
    expect(room.play!.game.result).not.toBeNull();
  }
}, 600000);
