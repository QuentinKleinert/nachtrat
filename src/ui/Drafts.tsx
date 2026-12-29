import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

interface Fields {
  signalled: boolean;
  called: boolean;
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
}: {
  children: ReactNode;
  step: string;
}) {
  const [draft, setDraft] = useState<{ step: string; values: Draft }>({
    step,
    values: {},
  });
  if (draft.step !== step) setDraft({ step, values: {} });
  const update = (patch: Draft) =>
    setDraft((old) => ({ step, values: { ...old.values, ...patch } }));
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
