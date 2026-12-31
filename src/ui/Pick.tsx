// Antippen statt Listen: Namen als große Knöpfe und ein Bestätigen-Knopf.
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

type PickOption = {
  id: string;
  name: string;
  quiet?: boolean;
  disabled?: boolean;
};
/** Alle an festen Plätzen, nicht erlaubte Ziele gesperrt. */
export const seated = (
  everyone: { id: string; name: string }[],
  allowed: { id: string }[],
): PickOption[] =>
  everyone.map(({ id, name }) => ({
    id,
    name,
    disabled: !allowed.some((p) => p.id === id),
  }));
export function PickButtons({
  label,
  options,
  selected,
  onPick,
}: {
  label: string;
  options: PickOption[];
  selected: string[];
  onPick: (id: string) => void;
}) {
  // Der zweite Klick eines Doppelklicks darf hier niemanden auswählen.
  const guard = useClickGuard();
  const button = (o: PickOption) => (
    <button
      type="button"
      key={o.id}
      className={`pick-option ${o.quiet ? "quiet" : ""}`}
      aria-pressed={selected.includes(o.id)}
      disabled={o.disabled}
      {...guard(() => onPick(o.id))}
    >
      {o.name}
    </button>
  );
  return (
    <div className="pick" role="group" aria-label={label}>
      {/* Verzichten steht abseits der Namen, damit es niemand versehentlich trifft. */}
      <div className="pick-head">
        <span className="pick-label">{label}</span>
        {options.filter((o) => o.quiet).map(button)}
      </div>
      <div className="pick-grid">
        {options.filter((o) => !o.quiet).map(button)}
      </div>
    </div>
  );
}
/**
 * Zwei Personen auswählen: Nochmal antippen löst die Wahl, eine dritte Person
 * ersetzt die zuerst gewählte.
 */
export function togglePair([a, b]: [string, string], id: string) {
  if (id === a) return [b, ""] as const;
  if (id === b) return [a, ""] as const;
  return !a
    ? ([id, ""] as const)
    : !b
      ? ([a, id] as const)
      : ([b, id] as const);
}
export function TargetPicker({
  players,
  everyone = players,
  value,
  onChange,
  label = "Ziel wählen",
  allowNone = true,
  noneLabel = "Aussetzen / kein Ziel",
}: {
  players: { id: string; name: string }[];
  /** Wer dasteht, auch wenn die Person gerade nicht wählbar ist. */
  everyone?: { id: string; name: string }[];
  value: string;
  onChange: (v: string) => void;
  label?: string;
  allowNone?: boolean;
  noneLabel?: string;
}) {
  return (
    <PickButtons
      label={label}
      options={[
        ...seated(everyone, players),
        ...(allowNone ? [{ id: "none", name: noneLabel, quiet: true }] : []),
      ]}
      selected={[value]}
      onPick={onChange}
    />
  );
}
/**
 * Fängt nur den zweiten Klick eines Doppelklicks ab, der sonst schon auf der
 * nächsten Ansicht landet. Der Knopf sieht dabei sofort bereit aus: Wer erst
 * liest und dann klickt, merkt davon nichts.
 */
export function useClickGuard(ms = 350) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setOpen(true), ms);
    return () => clearTimeout(id);
  }, [ms]);
  return (run: () => void) => ({
    "aria-disabled": open ? undefined : true,
    onClick: () => {
      if (open) run();
    },
  });
}
/** Ein Klick genügt, denn „Rückgängig“ gibt es immer. */
export function ConfirmButton({
  children,
  disabled = false,
  onClick,
}: {
  children: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  const guard = useClickGuard();
  return (
    <button
      type="button"
      className="primary confirm-step"
      disabled={disabled}
      {...guard(onClick)}
    >
      {children}
      <ArrowRight size={18} />
    </button>
  );
}
/** Einen Schritt zurück, falls etwas falsch eingetippt wurde. */
export function BackButton({
  disabled,
  onClick,
}: {
  disabled: boolean;
  onClick: () => void;
}) {
  const guard = useClickGuard();
  return (
    <button
      type="button"
      className="secondary back-step"
      disabled={disabled}
      {...guard(onClick)}
    >
      <ArrowLeft size={17} />
      Zurück
    </button>
  );
}
