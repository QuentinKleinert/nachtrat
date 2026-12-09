import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { database } from "./database";
import { GameService } from "../server/service";
import { settingsSchema, defaultSettings } from "../server/model";
import type { Snapshot } from "../server/views";
let storage: Awaited<ReturnType<typeof database>>, service: GameService;
const accounts = Array.from({ length: 8 }, () => randomUUID());
let roomId: string, roomCode: string;
beforeAll(async () => {
  process.env.SUPABASE_SECRET_KEY = "local-test-key";
  storage = await database();
  service = new GameService(storage.rpc);
});
afterAll(async () => {
  await storage.db.close();
});
async function send(
  user: string,
  type: string,
  payload: Record<string, unknown> = {},
  view?: Snapshot,
  id = randomUUID(),
) {
  const v = view ?? (await service.view(user, roomId));
  return service.command(user, {
    roomId,
    gameId: v.public.gameId,
    phaseId: v.public.phaseId,
    commandId: id,
    commandType: type,
    payload,
  });
}
describe("Postgres authority and privacy", () => {
  it("N01/N02 creates and joins eight independent accounts with normalized code", async () => {
    const r = await service.create(accounts[0], "Dustin", randomUUID());
    roomId = r.roomId;
    const v = await service.view(accounts[0], roomId);
    roomCode = v.public.code;
    for (let i = 1; i < 8; i++)
      await service.join(
        accounts[i],
        ` ${roomCode.toLowerCase()} `,
        ["", "Loris", "Mara", "Nora", "Timo", "Ben", "Lea", "Alex"][i],
        randomUUID(),
      );
    expect(
      (await service.view(accounts[0], roomId)).public.members,
    ).toHaveLength(8);
  });
  it("N03/N06 does not duplicate a returning account or accept spoofed user IDs", async () => {
    await service.join(accounts[1], roomCode, "Unbekannt", randomUUID());
    expect((await service.view(accounts[1], roomId)).self.name).toBe("Loris");
    const v = await service.view(accounts[0], roomId);
    await expect(
      service.command(accounts[0], {
        roomId,
        gameId: null,
        phaseId: null,
        commandId: randomUUID(),
        commandType: "READY",
        payload: { ready: true },
        userId: accounts[1],
      }),
    ).rejects.toThrow();
    expect(v.public.members).toHaveLength(8);
  });
  it("N04 atomically starts only one game during concurrent requests", async () => {
    await send(accounts[0], "SETTINGS", {
      settings: settingsSchema.parse({
        ...defaultSettings(),
        mayorEnabled: false,
      }),
      moderatorId: null,
    });
    for (const a of accounts) await send(a, "READY", { ready: true });
    const lobby = await service.view(accounts[0], roomId);
    const results = await Promise.allSettled([
      send(accounts[0], "START", {}, lobby),
      send(accounts[0], "START", {}, lobby),
    ]);
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(
      (await service.view(accounts[0], roomId)).public.players,
    ).toHaveLength(8);
  });
  it("N05/N08/A17/A18 rejects joins, cross-room views, player moderator access", async () => {
    await expect(
      service.join(randomUUID(), roomCode, "Intruder", randomUUID()),
    ).rejects.toThrow(/bereits/);
    await expect(service.view(randomUUID(), roomId)).rejects.toThrow(/gehört/);
    const host = await service.view(accounts[0], roomId);
    expect(host.moderator).toBeNull();
    await expect(
      send(accounts[0], "UNDO", { reason: "Spoofing" }),
    ).rejects.toThrow(/Spielleitung/);
    expect(JSON.stringify(host)).not.toContain("recoveryHash");
    expect(JSON.stringify(host)).not.toContain(accounts[1]);
  });
  it("N09 same command retries once; changed payload is rejected", async () => {
    const v = await service.view(accounts[0], roomId),
      id = randomUUID();
    const e = {
      roomId,
      gameId: v.public.gameId,
      phaseId: v.public.phaseId,
      commandId: id,
      commandType: "ACTION",
      expectedOwnActionVersion: 0,
      payload: { choice: {} },
    };
    await Promise.all([
      service.command(accounts[0], e),
      service.command(accounts[0], e),
    ]);
    expect((await service.view(accounts[0], roomId)).ownAction?.version).toBe(
      1,
    );
    await expect(
      service.command(accounts[0], {
        ...e,
        payload: { choice: { target: randomUUID() } },
      }),
    ).rejects.toThrow(/Befehlskennung/);
  });
  it("A19 private confirmations do not change public projection", async () => {
    const a = await service.view(accounts[1], roomId),
      b = await service.view(accounts[2], roomId);
    await service.command(accounts[1], {
      roomId,
      gameId: a.public.gameId,
      phaseId: a.public.phaseId,
      commandId: randomUUID(),
      commandType: "ACTION",
      expectedOwnActionVersion: 0,
      payload: { choice: {} },
    });
    const c = await service.view(accounts[2], roomId);
    // Während der Kartenausgabe zählt nur der öffentliche Fortschritt mit.
    const strip = (x: Snapshot) => ({
      ...x,
      viewRevision: null,
      serverNow: 0,
      public: { ...x.public, publicRevision: null, progress: null },
    });
    expect(c.public.progress!.done).toBe(b.public.progress!.done + 1);
    expect(strip(c)).toEqual(strip(b));
  });
  it("A16 recovery rotates the credential and revokes old account access", async () => {
    const issued = await service.recovery(accounts[1], roomId, randomUUID());
    const newAuth = randomUUID();
    const recovered = await service.recover(
      newAuth,
      issued.recoveryCode,
      randomUUID(),
    );
    expect((await service.view(newAuth, roomId)).self.name).toBe("Loris");
    await expect(service.view(accounts[1], roomId)).rejects.toThrow(/gehört/);
    await expect(
      service.recover(randomUUID(), issued.recoveryCode, randomUUID()),
    ).rejects.toThrow(/ungültig/);
    expect(recovered.recoveryCode).not.toBe(issued.recoveryCode);
  });
  it("A17 direct SQL roles cannot access private state or privileged functions", async () => {
    await storage.db.exec("set role authenticated");
    await expect(
      storage.db.query("select * from nachtrat_private.rooms"),
    ).rejects.toThrow(/permission/);
    await expect(
      storage.db.query("select public.nachtrat_load($1,$2,null)", [
        roomId,
        accounts[0],
      ]),
    ).rejects.toThrow(/permission/);
    await storage.db.query(
      "select set_config('request.jwt.claim.sub',$1,false)",
      [accounts[0]],
    );
    const own = await storage.db.query<{ auth_id: string }>(
      "select * from public.nachtrat_notifications",
    );
    expect(own.rows.length).toBe(1);
    expect(own.rows[0].auth_id).toBe(accounts[0]);
    await storage.db.exec("reset role");
  });
});

it("nimmt die gleichzeitigen Bestätigungen einer vollen Runde an", async () => {
  const people = Array.from({ length: 18 }, () => randomUUID());
  const host = people[0];
  const { roomId: id } = await service.create(host, "Person 1", randomUUID());
  const lobby = await service.view(host, id);
  for (const [index, person] of people.entries()) {
    if (index)
      await service.join(
        person,
        lobby.public.code,
        "Person " + (index + 1),
        randomUUID(),
      );
  }
  const inLobby = { roomId: id, gameId: null, phaseId: null };
  await Promise.all(
    people.map((person) =>
      service.command(person, {
        ...inLobby,
        commandId: randomUUID(),
        commandType: "READY",
        payload: { ready: true },
      }),
    ),
  );
  await service.command(host, {
    ...inLobby,
    commandId: randomUUID(),
    commandType: "START",
    payload: {},
  });
  const started = await service.view(host, id);
  await Promise.all(
    people.map((person) =>
      service.command(person, {
        roomId: id,
        gameId: started.public.gameId,
        phaseId: started.public.phaseId,
        commandId: randomUUID(),
        commandType: "ACTION",
        expectedOwnActionVersion: 0,
        payload: { choice: {} },
      }),
    ),
  );
  const views = await Promise.all(
    people.map((person) => service.view(person, id)),
  );
  expect(views).toHaveLength(18);
  // Die Kartenausgabe endet erst, wenn wirklich alle 18 bestätigt haben.
  for (const view of views) expect(view.public.phase).not.toBe("deal");
});
