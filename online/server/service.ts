import { createHmac, timingSafeEqual } from "node:crypto";
import process from "node:process";
import { z } from "zod";
import {
  createRoom,
  joinRoom,
  identify,
  normalizeCode,
  hash,
  applyCommand,
  advanceIfDue,
  normalizeRoom,
} from "./model";
import { snapshot, notifications } from "./views";
import type { Room, Envelope } from "./types";
import { fail } from "./types";
import type { Rpc } from "./repository";

interface Receipt {
  hash: string;
  response: { roomId: string; ok?: boolean };
}
interface Loaded {
  room: Room;
  version: number;
  now: number;
  receipt: Receipt | null;
}
interface Committed {
  status: string;
  room?: Room;
  now?: number;
  receipt?: Receipt;
  response?: { roomId: string };
}
const uuid = z.string().uuid();
const envelopeSchema = z
  .object({
    roomId: uuid,
    gameId: uuid.nullable(),
    phaseId: uuid.nullable(),
    commandId: uuid,
    commandType: z.string().min(1).max(30),
    expectedOwnActionVersion: z.number().int().nonnegative().optional(),
    payload: z.record(z.string(), z.unknown()),
  })
  .strict();
export class GameService {
  constructor(private rpc: Rpc) {}
  private token(auth: string, command: string, purpose: string) {
    const key =
      process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!key)
      fail("CONFIG", "Die Online-Datenbank ist noch nicht verbunden.", 503);
    return createHmac("sha256", key)
      .update(`${purpose}:${auth}:${command}`)
      .digest("base64url");
  }
  async limit(key: string, limit: number, seconds: number) {
    if (
      !(await this.rpc("nachtrat_rate", {
        p_key: key,
        p_limit: limit,
        p_seconds: seconds,
      }))
    )
      fail("RATE", "Zu viele Versuche. Bitte warte kurz.", 429);
  }
  private verifyReceipt(receipt: Receipt, requestHash: string) {
    if (receipt.hash !== requestHash)
      fail(
        "REPLAY",
        "Diese Befehlskennung wurde bereits für eine andere Aktion verwendet.",
      );
    return receipt.response;
  }
  private async load(
    locator: string,
    auth: string,
    command: string | null = null,
  ) {
    const r = (await this.rpc("nachtrat_load", {
      p_locator: locator,
      p_auth: auth,
      p_command: command,
    })) as Loaded | null;
    if (!r)
      fail(
        "ROOM",
        "Raum nicht gefunden oder nach 24 Stunden Inaktivität abgelaufen.",
        404,
      );
    normalizeRoom(r.room);
    return r;
  }
  async create(auth: string, name: string, command: string, spectator = false) {
    uuid.parse(command);
    const requestHash = hash(
      JSON.stringify(
        spectator ? { name, command, spectator } : { name, command },
      ),
    );
    const receipt = (await this.rpc("nachtrat_receipt", {
      p_auth: auth,
      p_command: command,
    })) as Receipt | null;
    if (receipt) return this.verifyReceipt(receipt, requestHash);
    await this.limit(`create:${auth}`, 5, 3600);
    const room = createRoom(auth, name, Date.now(), spectator);
    const c = (await this.rpc("nachtrat_create", {
      p_document: room,
      p_auth: auth,
      p_command: command,
      p_hash: requestHash,
      p_notifications: notifications(room),
    })) as Committed;
    return c.status === "duplicate"
      ? this.verifyReceipt(c.receipt!, requestHash)
      : c.response!;
  }
  async join(
    auth: string,
    inputCode: string,
    name: string,
    command: string,
    spectator = false,
  ) {
    uuid.parse(command);
    const roomCode = normalizeCode(z.string().max(20).parse(inputCode));
    if (!/^[A-Z2-9]{6}$/.test(roomCode))
      fail("CODE", "Der Raumcode besteht aus sechs Zeichen.", 400);
    await this.limit(`join:${auth}`, 20, 60);
    return this.mutate(
      roomCode,
      auth,
      command,
      hash(
        JSON.stringify(
          spectator ? { roomCode, name, spectator } : { roomCode, name },
        ),
      ),
      (r, now) => {
        joinRoom(r, auth, name, now, spectator);
        return { roomId: r.id };
      },
      "normal",
      false,
    );
  }
  private async mutate(
    locator: string,
    auth: string,
    command: string | null,
    requestHash: string,
    change: (room: Room, now: number) => Record<string, unknown>,
    gate = "normal",
    requireMember = true,
  ) {
    // A full table can submit 18 ballots at once. Spread conflicting retries
    // across the window while preserving the original command and deadline.
    for (let i = 0; i < 20; i++) {
      if (i > 0) {
        const jitter = Math.random() * Math.min(300, 30 * i);
        await new Promise((resolve) => setTimeout(resolve, jitter));
      }
      const loaded = await this.load(locator, auth, command);
      if (requireMember) identify(loaded.room, auth);
      if (loaded.receipt)
        return this.verifyReceipt(loaded.receipt, requestHash);
      const r = structuredClone(loaded.room),
        response = change(r, loaded.now);
      const c = (await this.rpc("nachtrat_commit", {
        p_room: r.id,
        p_version: loaded.version,
        p_document: r,
        p_auth: auth,
        p_command: command,
        p_hash: requestHash,
        p_response: response,
        p_gate: gate,
        p_notifications: notifications(r),
      })) as Committed;
      if (c.status === "duplicate")
        return this.verifyReceipt(c.receipt!, requestHash);
      if (c.status === "deadline")
        fail(
          "DEADLINE",
          "Die Zeit ist abgelaufen. Diese Aktion wurde nicht mehr angenommen.",
        );
      if (c.status === "gone") fail("ROOM", "Dieser Raum ist abgelaufen.", 404);
      if (c.status === "ok") return response;
    }
    fail(
      "BUSY",
      "Mehrere Aktionen treffen gleichzeitig ein. Bitte wiederhole deine Bestätigung.",
      503,
    );
  }
  async view(auth: string, roomId: string) {
    uuid.parse(roomId);
    // Exactly one phase transition per request, even after hours without a client.
    for (let i = 0; i < 8; i++) {
      const l = await this.load(roomId, auth);
      const m = identify(l.room, auth);
      // Only a live human moderator's presence can pause the game. A
      // spectator or player's refresh should never compete with their ballot.
      const heartbeat =
        m.id === l.room.moderatorId &&
        l.room.play?.window.phase !== "gameOver" &&
        l.now - m.lastSeen >= 5000;
      if (heartbeat) m.lastSeen = l.now;
      const changed = advanceIfDue(l.room, l.now);
      if (!heartbeat && !changed)
        return { ...snapshot(l.room, m), serverNow: l.now };
      const c = (await this.rpc("nachtrat_commit", {
        p_room: roomId,
        p_version: l.version,
        p_document: l.room,
        p_auth: auth,
        p_command: null,
        p_hash: "",
        p_response: {},
        p_gate: "normal",
        p_notifications: notifications(l.room),
      })) as Committed;
      if (c.status === "ok")
        return {
          ...snapshot(c.room!, identify(c.room!, auth)),
          serverNow: c.now!,
        };
    }
    fail("BUSY", "Der Raum wird gerade aktualisiert. Bitte kurz warten.", 503);
  }
  async command(auth: string, input: unknown) {
    const e = envelopeSchema.parse(input) as Envelope;
    const requestHash = hash(JSON.stringify(e));
    await this.limit(`command:${auth}`, 150, 60);
    return this.mutate(
      e.roomId,
      auth,
      e.commandId,
      requestHash,
      (r, now) => {
        const m = identify(r, auth);
        m.lastSeen = now;
        applyCommand(r, m, e, now);
        return { roomId: r.id, ok: true };
      },
      ["ACTION", "SUBSTITUTE", "PHASE_READY"].includes(e.commandType)
        ? "action"
        : "normal",
    );
  }
  async recovery(auth: string, roomId: string, command: string) {
    uuid.parse(roomId);
    uuid.parse(command);
    // Token is sent only on conscious request, never in a URL, log or shared room view.
    // A lost response can safely request a fresh token, invalidating the previous one.
    const secret = this.token(auth, command, "issue");
    await this.mutate(
      roomId,
      auth,
      command,
      hash(`recovery:${command}`),
      (r, now) => {
        identify(r, auth).recoveryHash = hash(secret);
        r.activityAt = now;
        return { roomId: r.id };
      },
    );
    return { recoveryCode: `${roomId}.${secret}` };
  }
  async recover(auth: string, token: string, command: string) {
    await this.limit(`recover:${auth}`, 10, 3600);
    uuid.parse(command);
    const [roomId, secret] = z.string().max(200).parse(token).trim().split(".");
    uuid.parse(roomId);
    if (!secret || secret.length < 30)
      fail("RECOVERY", "Dieser Wiederherstellungscode ist ungültig.", 403);
    const digest = hash(secret),
      next = this.token(auth, command, "recover");
    await this.mutate(
      roomId,
      auth,
      command,
      hash(`recover:${digest}`),
      (r, now) => {
        const m = r.members.find(
          (x) =>
            x.recoveryHash &&
            timingSafeEqual(
              Buffer.from(x.recoveryHash, "hex"),
              Buffer.from(digest, "hex"),
            ),
        );
        if (!m)
          fail(
            "RECOVERY",
            "Dieser Wiederherstellungscode ist ungültig oder wurde bereits ersetzt.",
            403,
          );
        if (r.members.some((x) => x.authId === auth && x.id !== m.id))
          fail(
            "RECOVERY",
            "Dieses Gerät gehört bereits zu einer anderen Person im Raum.",
          );
        m.authId = auth;
        m.sessionVersion++;
        m.recoveryHash = hash(next);
        m.lastSeen = now;
        r.activityAt = now;
        return { roomId: r.id };
      },
      "normal",
      false,
    );
    return { roomId, recoveryCode: `${roomId}.${next}` };
  }
}
