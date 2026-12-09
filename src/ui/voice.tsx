// Sprachausgabe für Erzähler und Vorlesen. Gleiche Datei in Laptop- und
// Online-Version (online/src/ui/voice.tsx ist eine Kopie).
import { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";

const VOICE_KEY = "nachtrat.voice";
const RATE_KEY = "nachtrat.voiceRate";
const supported = () =>
  typeof window !== "undefined" && "speechSynthesis" in window;

/** Deutsche Stimmen, die natürlichsten zuerst. */
export function germanVoices(): SpeechSynthesisVoice[] {
  if (!supported()) return [];
  const score = (v: SpeechSynthesisVoice) =>
    (/premium|enhanced|neural|natural|online/i.test(v.name) ? 4 : 0) +
    (/google/i.test(v.name) ? 2 : 0) +
    (/anna|helena|petra|katja|markus|yannick|conrad|martin/i.test(v.name)
      ? 1
      : 0);
  return speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith("de"))
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
}
export function voiceSettings() {
  const rate = Number(localStorage.getItem(RATE_KEY));
  return {
    voice: localStorage.getItem(VOICE_KEY) ?? "",
    rate: rate >= 0.7 && rate <= 1.3 ? rate : 0.95,
  };
}
export function speak(text: string) {
  if (!supported()) return;
  const { voice, rate } = voiceSettings();
  const voices = germanVoices();
  const chosen = voices.find((v) => v.name === voice) ?? voices[0];
  const u = new SpeechSynthesisUtterance(text);
  if (chosen) u.voice = chosen;
  u.lang = chosen?.lang ?? "de-DE";
  u.rate = rate;
  speechSynthesis.speak(u);
}
export function stopSpeaking() {
  if (supported()) speechSynthesis.cancel();
}

let lock: WakeLockSentinel | null = null;
/** Hält den Bildschirm an, solange das Gerät erzählt. Sonst pausiert der Browser. */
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
    /* Nicht unterstützt oder abgelehnt: Erzählen geht trotzdem. */
  }
}

/** Stimme und Tempo wählen, mit Probehören. */
export function VoicePicker() {
  const [voices, setVoices] = useState(germanVoices);
  const [settings, setSettings] = useState(voiceSettings);
  useEffect(() => {
    if (!supported()) return;
    const update = () => setVoices(germanVoices());
    speechSynthesis.addEventListener("voiceschanged", update);
    return () => speechSynthesis.removeEventListener("voiceschanged", update);
  }, []);
  const save = (next: typeof settings) => {
    localStorage.setItem(VOICE_KEY, next.voice);
    localStorage.setItem(RATE_KEY, String(next.rate));
    setSettings(next);
  };
  if (!supported())
    return (
      <p className="small muted">Dieser Browser kann leider nicht vorlesen.</p>
    );
  return (
    <div className="voice-picker">
      <label>
        Stimme
        <select
          value={settings.voice}
          onChange={(e) => save({ ...settings, voice: e.target.value })}
        >
          <option value="">Automatisch: beste deutsche Stimme</option>
          {voices.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Tempo · {settings.rate.toFixed(2).replace(".", ",")}
        <input
          type="range"
          min={0.7}
          max={1.3}
          step={0.05}
          value={settings.rate}
          onChange={(e) => save({ ...settings, rate: Number(e.target.value) })}
        />
      </label>
      <button
        type="button"
        className="secondary"
        onClick={() => {
          stopSpeaking();
          speak("Die Nacht bricht herein. Das ganze Dorf schläft ein.");
        }}
      >
        <Volume2 size={16} /> Probe hören
      </button>
      <p className="small muted">
        Am natürlichsten klingen die Premium-Stimmen. Auf dem iPhone unter
        Einstellungen, Bedienungshilfen, Gesprochene Inhalte, Stimmen, Deutsch
        laden, zum Beispiel Anna oder Helena.
      </p>
    </div>
  );
}
