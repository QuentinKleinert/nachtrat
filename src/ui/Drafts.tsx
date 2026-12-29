import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

interface Fields {
  informed: string[];
  target: string;
  second: string;
  heal: boolean;
  poison: string;
  infect: boolean;
  card: string;
  mode: "count" | "each";
  ballots: Record<string, string>;
  counts: Record<string, number>;
  mayorChoice: string;
}
type Draft = Partial<Fields>;
const Context = createContext<{
  values: Draft;
  update: (patch: Draft) => void;
} | null>(null);

// Bleibt beim Wechsel zur Einzelkarte oder öffentlichen Ansicht erhalten.
// Im DOM liegt nur die aktuelle Ansicht, im Spielstand nur Bestätigtes.
export function DraftProvider({
  children,
  step,
  night,
  slot,
}: {
  children: ReactNode;
  step: string;
  /** Laufende Nacht: Beim Wechsel wird alles Gemerkte vergessen. */
  night: string;
  /** Nachtschritt, dessen Auswahl nach „Zurück“ wieder dastehen soll. */
  slot: string;
}) {
  const [draft, setDraft] = useState<{
    step: string;
    night: string;
    slot: string;
    values: Draft;
    kept: Record<string, Draft>;
  }>({ step, night, slot, values: {}, kept: {} });
  if (draft.step !== step) {
    const kept =
      draft.night === night
        ? { ...draft.kept, [draft.slot]: draft.values }
        : {};
    setDraft({ step, night, slot, kept, values: (slot && kept[slot]) || {} });
  }
  const update = (patch: Draft) =>
    setDraft((old) => ({ ...old, values: { ...old.values, ...patch } }));
  return (
    <Context.Provider value={{ values: draft.values, update }}>
      {children}
    </Context.Provider>
  );
}
export function useDraft<K extends keyof Fields>(key: K, initial: Fields[K]) {
  const context = useContext(Context)!;
  return [
    context.values[key] ?? initial,
    (value: Fields[K]) => context.update({ [key]: value }),
  ] as const;
}
