import { useState } from "react";
import { Eye, ArrowRight, Info, Volume2 } from "lucide-react";
import type { Action, GameState, Player } from "../game/types";
import {
  getLegalTargets,
  getNightSchedule,
  pairTeam,
  seerInformation,
  witchInformation,
} from "../game/rules";
import { roleInfo, nightNames, calls } from "../content/roles";
import { Dialog, Eyebrow, RoleIcon } from "./common";
import type { ShowPrivate } from "./ModeratorScreen";
export function TargetPicker({
  players,
  value,
  onChange,
  label = "Ziel wählen",
  allowNone = true,
  noneLabel = "Aussetzen / kein Ziel",
}: {
  players: Player[];
  value: string;
  onChange: (v: string) => void;
  label?: string;
  allowNone?: boolean;
  noneLabel?: string;
}) {
  return (
    <label>
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Bitte wählen …</option>
        {players.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
        {allowNone && <option value="none">{noneLabel}</option>}
      </select>
    </label>
  );
}
export function NightStepPanel({
  s,
  send,
  showPrivate,
}: {
  s: GameState;
  send: (a: Action) => boolean;
  showPrivate: ShowPrivate;
}) {
  const step = s.nightStep!;
  const item = getNightSchedule(s).find((x) => x.step === step)!;
  const [target, setTarget] = useState("");
  const [second, setSecond] = useState("");
  const [heal, setHeal] = useState(false);
  const [poison, setPoison] = useState("none");
  const [confirm, setConfirm] = useState(false);
  const activeNames = new Intl.ListFormat("de", {
    style: "long",
    type: "conjunction",
  }).format(
    s.players.filter((p) => p.alive && p.role === step).map((p) => p.name),
  );
  const pName = (id: string | null | undefined) =>
    s.players.find((p) => p.id === id)?.name ?? "niemand";
  const witch = witchInformation(s);
  const isSimple = ["seer", "bodyguard", "werewolf", "raven"].includes(step);
  const ready =
    item.phantom ||
    step === "lovers" ||
    (step === "witch" && !!poison) ||
    (step === "thief" && !!target) ||
    (step === "cupid" && !!target && !!second && target !== second) ||
    (isSimple && !!target);
  const perform = () => {
    const action: Action = {
      type: "NIGHT_ACTION",
      step,
      target: target === "none" ? null : target || null,
      secondTarget: second || null,
      reserveIndex: target === "none" ? null : Number(target),
      heal,
      poisonTarget: poison === "none" ? null : poison || null,
    };
    if (step === "seer" && target !== "none" && !item.phantom) {
      const info = seerInformation(s, target);
      if (send(action))
        showPrivate({
          title: `Für die Seherin · ${pName(target)}`,
          text: info,
        });
      return;
    }
    send(action);
  };
  const pair = s.lovers?.map((id) => pName(id)).join(" & ");
  function speak() {
    if ("speechSynthesis" in window) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(calls[step]);
      u.lang = "de-DE";
      speechSynthesis.speak(u);
    }
  }
  return (
    <>
      <Eyebrow>
        Nacht {s.round} ·{" "}
        {getNightSchedule(s).findIndex((x) => x.step === step) + 1} /{" "}
        {getNightSchedule(s).length}
      </Eyebrow>
      <div className="phase-heading">
        <span className="phase-icon">
          {step === "lovers" ? (
            <RoleIcon role="cupid" size={34} />
          ) : (
            <RoleIcon role={step} size={34} />
          )}
        </span>
        <h1>
          {nightNames[step]}{" "}
          {step === "werewolf" || step === "lovers" ? "erwachen" : "erwacht"}.
        </h1>
      </div>
      <blockquote>{calls[step]}</blockquote>
      <button className="text-button small" onClick={speak}>
        <Volume2 size={15} />
        Öffentlichen Satz vorlesen
      </button>
      <section className="action-panel">
        <div className="section-heading">
          <h2>
            {item.phantom
              ? "Scheinaufruf"
              : step === "lovers"
                ? "Zwei verbundene Schicksale"
                : `Private Aktion${activeNames ? ` · ${activeNames}` : ""}`}
          </h2>
          <span className="private-label">Nur Moderator</span>
        </div>
        {item.phantom ? (
          <p className="notice">
            <Info size={18} />
            Kein aktiver Spieler. Verwende denselben Aufruf und warte ein
            vergleichbares Zeitfenster. Es wird keine Fähigkeit ausgeführt.
          </p>
        ) : (
          <>
            {isSimple && (
              <TargetPicker
                players={getLegalTargets(
                  s,
                  step as "seer" | "bodyguard" | "werewolf" | "raven",
                )}
                value={target}
                onChange={setTarget}
                noneLabel={
                  step === "werewolf"
                    ? "Keine Einigung – kein Angriff"
                    : step === "raven"
                      ? "Niemanden markieren"
                      : "Diese Nacht aussetzen"
                }
              />
            )}
            {step === "raven" && (
              <p className="small muted">
                Die markierte Person wird am Morgen öffentlich genannt und
                bekommt in der ersten Runde der nächsten Abstimmung zwei
                zusätzliche Stimmen.
              </p>
            )}
            {step === "bodyguard" && (
              <p className="small muted">
                Schützt nur vor Wölfen. Letzte Nacht:{" "}
                {pName(s.guardPreviousTarget)}. Aussetzen setzt das Vorziel
                zurück.
              </p>
            )}
            {step === "cupid" && (
              <div className="form-grid">
                <TargetPicker
                  label="Erste Person"
                  players={getLegalTargets(s, "cupid")}
                  value={target}
                  onChange={setTarget}
                  allowNone={false}
                />
                <TargetPicker
                  label="Zweite Person"
                  players={getLegalTargets(s, "cupid").filter(
                    (p) => p.id !== target,
                  )}
                  value={second}
                  onChange={setSecond}
                  allowNone={false}
                />
              </div>
            )}
            {step === "thief" && (
              <>
                <button
                  className="secondary"
                  onClick={() =>
                    showPrivate({
                      title: "Die Reserve · nur für den Dieb",
                      text: s.reserveCards
                        .map(
                          (r, i) =>
                            `Karte ${i + 1}: ${roleInfo[r].name}. ${roleInfo[r].description}`,
                        )
                        .join("\n\n"),
                    })
                  }
                >
                  <Eye size={17} />
                  Reserve privat zeigen
                </button>
                <label>
                  Entscheidung des Diebes
                  <select
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                  >
                    <option value="">Bitte wählen …</option>
                    {s.reserveCards.map((r, i) => (
                      <option value={i} key={i}>
                        Karte {i + 1}: {roleInfo[r].name} übernehmen
                      </option>
                    ))}
                    <option value="none">Dieb bleiben</option>
                  </select>
                </label>
              </>
            )}
            {step === "lovers" && (
              <>
                <p>
                  Das Paar darf nur Partneridentität und gemeinsames Siegziel
                  erfahren.
                </p>
                <button
                  className="secondary"
                  onClick={() =>
                    showPrivate({
                      title: "Nur für die Verliebten",
                      text: `${pair}\n\n${pairTeam(s) ? "Ihr seid ein eigenständiges Paar-Team. Ihr gewinnt ausschließlich, wenn ihr beide als einzige Personen lebt. Ein Jester-Soloziel ist dadurch ersetzt." : "Ihr behaltet eure bisherigen Siegziele. Ein Jester behält seinen Solosieg durch direkte Tagesabwahl."}\n\nStirbt einer, stirbt der andere mit. Keine Tagesabwahl, Giftwahl oder Jägerwahl gegen den Partner.`,
                    })
                  }
                >
                  <Eye size={17} />
                  Paar privat informieren
                </button>
              </>
            )}
            {step === "witch" && (
              <>
                <button
                  className="secondary"
                  onClick={() =>
                    showPrivate({
                      title: "Nur für die Hexe",
                      text: `${witch.healAvailable ? (witch.wolfTarget ? `Vorgesehenes Wolfsopfer: ${pName(witch.wolfTarget)}. Das ist noch kein endgültiger Tod.` : "Kein Wolfsangriff. Heilung ist nicht möglich.") : "Dein Heiltrank ist verbraucht. Das Wolfsziel bleibt verborgen."}\n\nGifttrank: ${witch.poisonAvailable ? "verfügbar" : "verbraucht"}. Du erfährst keinen Leibwächterschutz.`,
                    })
                  }
                >
                  <Eye size={17} />
                  Hexeninformation privat zeigen
                </button>
                <label className="toggle-row">
                  <span>
                    Heiltrank einsetzen
                    <small>
                      {!witch.healAvailable
                        ? "Bereits verbraucht"
                        : witch.wolfTarget
                          ? `Vorgesehenes Wolfsopfer: ${pName(witch.wolfTarget)}`
                          : "Ohne Wolfsziel nicht verfügbar"}
                    </small>
                  </span>
                  <input
                    type="checkbox"
                    disabled={!witch.healAvailable || !witch.wolfTarget}
                    checked={heal}
                    onChange={(e) => setHeal(e.target.checked)}
                  />
                </label>
                {witch.poisonAvailable ? (
                  <TargetPicker
                    label="Gifttrank"
                    players={getLegalTargets(s, "witch")}
                    value={poison}
                    onChange={setPoison}
                    noneLabel="Gifttrank behalten"
                  />
                ) : (
                  <p>Der Gifttrank ist bereits verbraucht.</p>
                )}
                <p className="small muted">
                  Beide Tränke dürfen gleichzeitig eingesetzt werden. Heilung
                  blockiert nur den Wolfsangriff.
                </p>
              </>
            )}
          </>
        )}
        <div className="action-footer">
          <p className="small muted">
            Auswahl bleibt bis zur Bestätigung ein Entwurf.
          </p>
          <button
            className="primary"
            disabled={!ready}
            onClick={() => setConfirm(true)}
          >
            Entscheidung prüfen
            <ArrowRight size={18} />
          </button>
        </div>
      </section>
      {confirm && (
        <Dialog
          title="Nachtschritt bestätigen"
          onClose={() => setConfirm(false)}
        >
          <p>
            {item.phantom
              ? "Scheinaufruf beenden, nachdem ihr ausreichend gewartet habt."
              : step === "cupid"
                ? `${pName(target)} und ${pName(second)} werden verbunden.`
                : step === "thief"
                  ? target === "none"
                    ? "Der Dieb bleibt Dieb."
                    : `Der Dieb übernimmt ${roleInfo[s.reserveCards[Number(target)]].name}.`
                  : step === "witch"
                    ? `Heilung: ${heal ? "einsetzen" : "behalten"}. Gift: ${poison === "none" ? "behalten" : pName(poison)}.`
                    : step === "lovers"
                      ? "Das Paar wurde privat informiert und schließt die Augen."
                      : step === "raven"
                        ? target === "none"
                          ? "Der Rabe markiert niemanden."
                          : `Der Rabe markiert ${pName(target)}.`
                        : `Ziel: ${target === "none" ? "keine Aktion" : pName(target)}.`}
          </p>
          {step === "bodyguard" && target === "none" && !item.phantom && (
            <p className="warning">
              Du überspringst eine verfügbare Schutzaktion. Das Vorziel wird
              zurückgesetzt.
            </p>
          )}
          <p className="small muted">Danach schläft diese Rolle wieder ein.</p>
          <button className="primary" onClick={perform}>
            Verbindlich bestätigen
          </button>
        </Dialog>
      )}
    </>
  );
}
