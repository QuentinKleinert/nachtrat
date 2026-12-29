import { useState } from "react";
import { Check, ShieldCheck } from "lucide-react";
import type { Task, Choice, Submission } from "../../server/types";
import { roleInfo } from "../content/roles";
import { PickButtons, togglePair } from "./Pick";

export function ActionForm({
  task,
  action,
  busy,
  disabled,
  onConfirm,
}: {
  task: Task;
  action: Submission | null;
  busy: boolean;
  disabled: boolean;
  onConfirm: (choice: Choice, version: number) => void;
}) {
  const [target, setTarget] = useState(action?.choice.target ?? "");
  const [second, setSecond] = useState(action?.choice.secondTarget ?? "");
  const [reserve, setReserve] = useState(
    action?.choice.reserveIndex?.toString() ?? "",
  );
  const [heal, setHeal] = useState(action?.choice.heal ?? false);
  const [infect, setInfect] = useState(action?.choice.infect ?? false);
  const [poison, setPoison] = useState(action?.choice.poisonTarget ?? "");
  const [changed, setChanged] = useState(false);
  const select = (
    value: string,
    set: (s: string) => void,
    label: string,
    empty = "Verzichten",
  ) => (
    <PickButtons
      label={label}
      options={[
        ...task.targets,
        // Leer heißt verzichten; das ist vorausgewählt.
        { id: "", name: empty, quiet: true },
      ]}
      selected={[value]}
      onPick={(id) => {
        set(id);
        setChanged(true);
      }}
    />
  );
  const choice = (): Choice =>
    task.kind === "thief"
      ? { reserveIndex: reserve === "" ? null : Number(reserve) }
      : task.kind === "witch"
        ? { heal, poisonTarget: poison || null }
        : task.kind === "cupid"
          ? { target: target || null, secondTarget: second || null }
          : task.kind === "urwolf"
            ? { infect }
            : ["ack", "lovers", "sisters"].includes(task.kind)
              ? {}
              : { target: target || null };
  return (
    <form
      className="action-form"
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm(choice(), action?.version ?? 0);
        setChanged(false);
      }}
    >
      {task.kind === "ack" ? (
        <p>Lies deine Rolle in Ruhe. Bestätige erst, wenn du bereit bist.</p>
      ) : task.kind === "lovers" ? (
        <p>Merke dir deinen Partner und euer gemeinsames Ziel.</p>
      ) : task.kind === "sisters" ? (
        <p>Merke dir deine Schwester. Ihr gehört beide zum Dorf.</p>
      ) : task.kind === "urwolf" ? (
        <>
          <div className="notice">
            {task.targets[0]
              ? `Das Rudel greift ${task.targets[0].name} an.`
              : "Das Rudel greift diese Nacht niemanden an."}
          </div>
          <label className="check-line">
            <input
              type="checkbox"
              checked={infect}
              disabled={!task.wolfTarget}
              onChange={(e) => {
                setInfect(e.target.checked);
                setChanged(true);
              }}
            />{" "}
            Infizieren statt töten (einmal pro Partie)
          </label>
        </>
      ) : task.kind === "thief" ? (
        <label>
          Deine Wahl
          <select
            value={reserve}
            onChange={(e) => {
              setReserve(e.target.value);
              setChanged(true);
            }}
          >
            <option value="">Dieb bleiben</option>
            {task.reserve?.map((role, i) => (
              <option key={i} value={i}>
                Karte {i + 1}: {roleInfo[role].name}
              </option>
            ))}
          </select>
        </label>
      ) : task.kind === "witch" ? (
        <>
          <div className="notice">
            {task.healAvailable
              ? task.wolfTarget
                ? "Die Wölfe greifen " +
                  (task.targets.find((x) => x.id === task.wolfTarget)?.name ??
                    "eine Person") +
                  " an."
                : "Die Wölfe greifen niemanden an."
              : "Dein Heiltrank ist verbraucht; du erfährst kein Wolfsziel mehr."}
          </div>
          <label className="check-line">
            <input
              type="checkbox"
              checked={heal}
              disabled={!task.healAvailable || !task.wolfTarget}
              onChange={(e) => {
                setHeal(e.target.checked);
                setChanged(true);
              }}
            />{" "}
            Heiltrank einsetzen
          </label>
          {task.poisonAvailable ? (
            select(poison, setPoison, "Gifttrank", "Keinen Gifttrank einsetzen")
          ) : (
            <p className="muted">Dein Gifttrank ist verbraucht.</p>
          )}
        </>
      ) : (
        <>
          {task.kind === "cupid" ? (
            <PickButtons
              label="Zwei Verliebte antippen"
              options={task.targets}
              selected={[target, second]}
              onPick={(id) => {
                const [a, b] = togglePair([target, second], id);
                setTarget(a);
                setSecond(b);
                setChanged(true);
              }}
            />
          ) : (
            select(
              target,
              setTarget,
              task.kind === "vote" ? "Deine Stimme" : "Deine Auswahl",
              task.kind === "vote"
                ? "Enthaltung"
                : task.kind === "wildChild"
                  ? "Kein Vorbild"
                  : task.kind === "bigBadWolf" || task.kind === "whiteWolf"
                    ? "Niemanden reißen"
                    : "Verzichten",
            )
          )}
        </>
      )}
      <button
        className="primary full"
        disabled={
          busy ||
          disabled ||
          (task.kind === "cupid" && (!target || !second || target === second))
        }
      >
        <Check size={18} />
        {busy
          ? "Wird gespeichert …"
          : action && !changed
            ? "Erneut bestätigen"
            : action
              ? "Auswahl ändern & bestätigen"
              : "Verbindlich bestätigen"}
      </button>
      {action && (
        <p className="saved">
          <ShieldCheck size={16} /> Vom Server bestätigt
          {changed ? " · neue Auswahl noch nicht gesendet" : ""}
        </p>
      )}
      {!action && (
        <p className="small muted">
          Erst die Serverbestätigung zählt. Du kannst bis zum Zeitende ändern.
        </p>
      )}
    </form>
  );
}
