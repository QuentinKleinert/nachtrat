// Hält den Bildschirm während einer Partie an.
let lock: WakeLockSentinel | null = null;
export async function keepScreenOn(on: boolean) {
  try {
    if (on && !lock && "wakeLock" in navigator) {
      lock = await navigator.wakeLock.request("screen");
      lock.addEventListener("release", () => (lock = null));
    }
    if (!on && lock) {
      await lock.release();
      lock = null;
    }
  } catch {
    /* Nicht unterstützt oder abgelehnt: Dann geht er eben aus. */
  }
}
