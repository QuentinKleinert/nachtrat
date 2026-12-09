// Device-only seats. Secrets stay encrypted at rest; the unlock key lives in memory.
export type Seat = { id: string; label: string; salt: string; check: string };
const listKey = "nachtrat-device-seats";
export const seats = (): Seat[] =>
  JSON.parse(localStorage.getItem(listKey) ?? "[]");
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const base64 = (a: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(a)));
async function derive(pin: string, salt: string) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: bytes(salt), iterations: 250000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function encrypt(key: CryptoKey, value: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const result = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(value),
  );
  return base64(iv) + "." + base64(result);
}
async function decrypt(key: CryptoKey, value: string) {
  const [iv, body] = value.split(".");
  return new TextDecoder().decode(
    await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes(iv) },
      key,
      bytes(body),
    ),
  );
}
let active: { seat: Seat; key: CryptoKey } | undefined;
export async function newSeat(label: string, pin: string) {
  const all = seats();
  if (
    all.length >= 18 ||
    !label.trim() ||
    all.some((s) => s.label.toLowerCase() === label.trim().toLowerCase())
  )
    throw Error("Wähle einen freien Namen für diesen Platz.");
  if (!/^\d{6}$/.test(pin))
    throw Error("Wähle eine sechsstellige persönliche PIN.");
  const salt = base64(crypto.getRandomValues(new Uint8Array(16))),
    key = await derive(pin, salt),
    id = crypto.randomUUID();
  const seat = { id, label: label.trim(), salt, check: await encrypt(key, id) };
  localStorage.setItem(listKey, JSON.stringify([...all, seat]));
  active = { key, seat };
}
export async function unlockSeat(seat: Seat, pin: string) {
  const key = await derive(pin, seat.salt);
  try {
    if ((await decrypt(key, seat.check)) !== seat.id) throw Error();
  } catch {
    throw Error("Die PIN passt nicht zu diesem Platz.");
  }
  active = { key, seat };
}
export const seatLabel = () => active?.seat.label;
export const roomKey = () =>
  active ? "nachtrat-seat-room-" + active.seat.id : "nachtrat-online-room";
export function authOptions() {
  if (!active) return { storageKey: "nachtrat-online-auth-v1" };
  const { seat, key } = active;
  return {
    storageKey: "nachtrat-auth-" + seat.id,
    storage: {
      async getItem(k: string) {
        const cipher = localStorage.getItem(k);
        return cipher ? decrypt(key, cipher) : null;
      },
      async setItem(k: string, v: string) {
        localStorage.setItem(k, await encrypt(key, v));
      },
      async removeItem(k: string) {
        localStorage.removeItem(k);
      },
    },
  };
}
