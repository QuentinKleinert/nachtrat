import type { Room, Member } from "./types";
import { hash, moderator, organizer, playerSecret, taskFor } from "./model";
import { calls } from "../src/content/roles";

export function publicView(r: Room) {
  const p = r.play,
    g = p?.game,
    w = p?.window;
  const content = {
    roomId: r.id,
    code: r.code,
    hostId: r.hostId,
    moderatorId: r.moderatorId,
    deputyId: r.deputyId,
    settings: r.settings,
    members: [...r.members]
      .sort((a, b) => a.seat - b.seat)
      .map((m) => ({
        id: m.id,
        name: m.name,
        seat: m.seat,
        ready: p ? undefined : m.ready,
        playerId: m.playerId,
      })),
    gameId: g?.gameId ?? null,
    phaseId: w?.id ?? null,
    phase: w?.phase ?? "lobby",
    step: w?.step ?? null,
    call: w?.step ? calls[w.step] : null,
    round: g?.round ?? 0,
    clock: w
      ? {
          startedAt: w.startedAt,
          deadlineAt: w.deadlineAt,
          remainingMs: w.remainingMs,
          paused: w.paused,
        }
      : null,
    players:
      g?.players.map((x) => ({
        id: x.id,
        name: x.name,
        seat: x.seat,
        alive: x.alive,
        mayor: g.mayorId === x.id,
        ...(!x.alive && g.config.revealRoleOnDeath
          ? { revealedRole: x.role }
          : {}),
      })) ?? [],
    lastVote: g?.lastVote ?? [],
    deaths: g?.resolution?.announced ? g.resolution.deaths : [],
    result:
      g?.phase === "gameOver"
        ? {
            ...g.result!,
            players: g.players.map((x) => ({
              id: x.id,
              name: x.name,
              role: x.role,
              initialRole: x.initialRole,
              alive: x.alive,
            })),
            lovers: g.lovers,
            omittedRole: g.omittedRole,
            reserveCards: g.reserveCards,
          }
        : null,
  };
  return { ...content, publicRevision: hash(JSON.stringify(content)) };
}
export function snapshot(r: Room, m: Member) {
  const p = r.play,
    g = p?.game,
    w = p?.window;
  const a = g?.players.find((x) => x.id === m.playerId);
  const content = {
    public: publicView(r),
    self: {
      id: m.id,
      name: m.name,
      playerId: m.playerId,
      organizer: organizer(r, m),
      moderator: moderator(r, m),
      sessionVersion: m.sessionVersion,
      hasRecovery: !!m.recoveryHash,
    },
    private: playerSecret(r, m),
    task: taskFor(r, m),
    ownAction: w?.actions[m.id] ?? null,
    phaseReady: w?.ready.includes(m.id) ?? false,
    wolves:
      a?.alive &&
      a.role === "werewolf" &&
      w?.phase === "night" &&
      w.step === "werewolf"
        ? r.members
            .filter((x) =>
              g!.players.some(
                (y) => y.id === x.playerId && y.alive && y.role === "werewolf",
              ),
            )
            .map((x) => ({
              id: x.id,
              name: x.name,
              proposal: w.actions[x.id]?.choice.target ?? null,
              confirmed: w.actions[x.id]?.confirmed ?? false,
            }))
        : null,
    moderator:
      moderator(r, m) && p
        ? {
            phantom:
              w!.phase === "night" &&
              !r.members.some((person) => taskFor(r, person)),
            players: g!.players,
            reserveCards: g!.reserveCards,
            omittedRole: g!.omittedRole,
            nightDraft: g!.nightDraft,
            potions: g!.potions,
            lovers: g!.lovers,
            actions: r.members
              .filter((x) => x.playerId)
              .map((x) => ({
                id: x.id,
                name: x.name,
                task: taskFor(r, x),
                action: w!.actions[x.id] ?? null,
                ready: w!.ready.includes(x.id),
              })),
            eventLog: g!.eventLog,
            audit: p.audit,
            canUndo: p.history.length > 0,
          }
        : null,
  };
  return { ...content, viewRevision: hash(JSON.stringify(content)) };
}
export type Snapshot = ReturnType<typeof snapshot>;
export function notifications(r: Room) {
  return r.members.map((m) => ({
    auth_id: m.authId,
    member_id: m.id,
    room_id: r.id,
    view_revision: snapshot(r, m).viewRevision,
  }));
}
