import { useEffect, type ReactNode } from "react";
import { LockKeyhole, Moon, Volume2 } from "lucide-react";
import { sleepCall } from "../laptop/moderation";
import { Eyebrow } from "./common";
import { ConfirmButton } from "./Pick";
import { speak, stopSpeaking } from "./voice";

export function PrivateLabel() {
  return (
    <span className="private-label">
      <LockKeyhole size={13} /> Nur für dich
    </span>
  );
}

export function ReadAloud({
  children,
  speech,
  label = "Vorlesen",
}: {
  children: ReactNode;
  speech?: string;
  label?: string;
}) {
  return (
    <section className="read-aloud">
      <div>
        <span className="cue-label">{label}</span>
        <div className="cue-text">{children}</div>
      </div>
      {speech && "speechSynthesis" in window && (
        <button
          type="button"
          className="icon-button"
          aria-label={label + " · Ton abspielen"}
          onClick={() => {
            stopSpeaking();
            speak(speech);
          }}
        >
          <Volume2 size={18} />
        </button>
      )}
    </section>
  );
}

// Erst nach der Rückgabe einer Ergebniskarte und der Schließansage
// darf der nächste Aufruf starten. Bei Sprachfehlern bleibt die Taste.
export function ClosingCue({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    let timer: number | undefined;
    let active = true;
    stopSpeaking();
    speak(sleepCall, () => {
      if (active) timer = window.setTimeout(onDone, 1500);
    });
    return () => {
      active = false;
      window.clearTimeout(timer);
      stopSpeaking();
    };
  }, [onDone]);
  return (
    <div className="gate-shell">
      <main className="panel closing-cue">
        <Moon size={36} className="gold" />
        <Eyebrow>Kurze Pause</Eyebrow>
        <h1>{sleepCall}</h1>
        <p>
          Nach der Ansage geht es automatisch weiter. Bleibt der Ton aus, lies
          den Satz selbst vor.
        </p>
        <ConfirmButton onClick={onDone}>Alle Augen zu · Weiter</ConfirmButton>
      </main>
    </div>
  );
}
