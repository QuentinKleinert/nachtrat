// Sitzkreis: Wer sitzt neben wem? Bär, Fuchs und Ritter hängen davon ab.
import { useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { FlipHorizontal2 } from "lucide-react";
import type { Config } from "../game/types";
import { freeActorPowers, houseRules } from "../game/setup";

/** Braucht diese Runde die Sitzordnung? Auch der Gaukler kann sie nutzen. */
export function seatsMatter(c: Config) {
  const powers = [
    ...c.specialRoles,
    ...(c.specialRoles.includes("actor") ? freeActorPowers(c) : []),
  ];
  return (
    powers.includes("bearTamer") ||
    powers.includes("fox") ||
    (powers.includes("knight") && houseRules(c).knight === "seat")
  );
}
export function SeatCircle({
  names,
  onChange,
}: {
  names: string[];
  onChange: (names: string[]) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const seats = useRef<(HTMLButtonElement | null)[]>([]);
  const n = names.length;
  const swap = (a: number, b: number) => {
    const next = [...names];
    [next[a], next[b]] = [next[b], next[a]];
    onChange(next);
  };
  const tap = (i: number) => {
    if (picked === null) setPicked(i);
    else {
      if (picked !== i) swap(picked, i);
      setPicked(null);
    }
  };
  const arrow = (e: KeyboardEvent, i: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
      e.key
    ];
    if (!step) return;
    e.preventDefault();
    const to = (i + step + n) % n;
    swap(i, to);
    setPicked(null);
    seats.current[to]?.focus();
  };
  return (
    <div className="seat-circle">
      <div
        className="seat-ring"
        role="group"
        aria-label="Sitzkreis"
        style={{ "--ring": `${Math.max(430, n * 34)}px` } as CSSProperties}
      >
        <p className="seat-hint" aria-live="polite">
          {picked === null
            ? "Im Uhrzeigersinn ab Platz 1"
            : `${names[picked] || `Platz ${picked + 1}`} tauschen mit …`}
        </p>
        {names.map((name, i) => {
          const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
          return (
            <button
              type="button"
              key={i}
              ref={(el) => {
                seats.current[i] = el;
              }}
              className="seat-chip"
              aria-pressed={picked === i}
              aria-label={`Platz ${i + 1}: ${name || "noch leer"}`}
              style={{
                left: `${50 + 43 * Math.cos(angle)}%`,
                top: `${50 + 43 * Math.sin(angle)}%`,
              }}
              onClick={() => tap(i)}
              onKeyDown={(e) => arrow(e, i)}
            >
              <small>{i + 1}</small>
              {name || "–"}
            </button>
          );
        })}
      </div>
      <p className="small muted">
        Tippe zwei Plätze an, um sie zu tauschen. Mit den Pfeiltasten rückt der
        gewählte Platz weiter.
      </p>
      <button
        type="button"
        className="secondary"
        onClick={() => {
          setPicked(null);
          onChange([names[0], ...names.slice(1).reverse()]);
        }}
      >
        <FlipHorizontal2 size={16} />
        Richtung umdrehen
      </button>
    </div>
  );
}
