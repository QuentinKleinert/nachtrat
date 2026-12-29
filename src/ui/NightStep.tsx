import { useEffect, useState } from "react";
export const AUTO_READ_KEY = "nachtrat.autoRead";
export const autoRead = () => localStorage.getItem(AUTO_READ_KEY) === "on";
import { Eye, Info, Volume2 } from "lucide-react";
import type { Action, GameState } from "../game/types";
import {
  foxInformation,
  getLegalTargets,
  getNightSchedule,
  pack,
  pairTeam,
  seerInformation,
  witchInformation,
} from "../game/rules";
import { roleInfo, nightNames, calls } from "../content/roles";
import { Eyebrow, RoleIcon } from "./common";
import { ConfirmButton, PickButtons, TargetPicker, togglePair } from "./Pick";
import { speak as say, stopSpeaking } from "./voice";
import type { ShowPrivate } from "./ModeratorScreen";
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
  const [infect, setInfect] = useState(false);
  const actors =
    step === "werewolf"
      ? pack(s)
      : s.players.filter(
          (p) => p.alive && p.role === (step === "sisters" ? "sister" : step),
        );
  const activeNames = new Intl.ListFormat("de", {
    style: "long",
    type: "conjunction",
  }).format(
    actors.map(
      (p) => p.name + (s.converted.includes(p.id) ? " (verwandelt)" : ""),
    ),
  );
  const pName = (id: string | null | undefined) =>
    s.players.find((p) => p.id === id)?.name ?? "niemand";
  const witch = witchInformation(s);
  const isSimple = [
    "seer",
    "bodyguard",
    "werewolf",
    "raven",
    "fox",
    "bigBadWolf",
    "whiteWolf",
    "wildChild",
  ].includes(step);
  const ready =
    item.phantom ||
    step === "lovers" ||
    step === "sisters" ||
    step === "urwolf" ||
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
      infect,
    };
    if (step === "seer" && target !== "none" && !item.phantom) {
      const info = seerInformation(s, target);
      const role = s.players.find((p) => p.id === target)!.role;
      if (send(action))
        showPrivate({
          title: "Für die Seherin",
          lead: `${pName(target)} ist`,
          big: info,
          ...(s.config.seerMode === "exact" ? { icon: role } : {}),
        });
      return;
    }
    if (step === "fox" && target !== "none" && !item.phantom) {
      const found = foxInformation(s, target);
      if (send(action))
        showPrivate({
          title: "Für den Fuchs",
          lead: `${pName(target)} und die beiden Nachbarn`,
          big: found ? "Ja, Wolf!" : "Nein",
          text: found
            ? "Unter diesen drei ist mindestens ein Werwolf."
            : "Hier ist kein Werwolf. Du verlierst deine Spürnase.",
        });
      return;
    }
    send(action);
  };
  const pair = s.lovers?.map((id) => pName(id)).join(" & ");
  const shows =
    (step === "seer" || step === "fox") &&
    !item.phantom &&
    !!target &&
    target !== "none";
  const summary = item.phantom
    ? "Kurz warten wie sonst auch, dann weiter."
    : step === "cupid"
      ? `${pName(target)} und ${pName(second)} werden verbunden.`
      : step === "thief"
        ? target === "none"
          ? "Der Dieb bleibt Dieb."
          : `Der Dieb übernimmt ${roleInfo[s.reserveCards[Number(target)]].name}.`
        : step === "witch"
          ? `Heilung: ${heal ? "einsetzen" : "behalten"}. Gift: ${poison === "none" ? "behalten" : pName(poison)}.`
          : step === "lovers"
            ? "Paar informiert? Dann schließt es die Augen."
            : step === "raven"
              ? target === "none"
                ? "Der Rabe markiert niemanden."
                : `Der Rabe markiert ${pName(target)}.`
              : step === "urwolf"
                ? infect
                  ? `${pName(s.nightDraft.wolfTarget)} wird infiziert und gehört ab jetzt zum Rudel.`
                  : "Der Urwolf infiziert diese Nacht nicht."
                : step === "sisters"
                  ? "Schwestern informiert? Dann schließen sie die Augen."
                  : step === "wildChild"
                    ? target === "none"
                      ? "Das Wilde Kind wählt kein Vorbild."
                      : `${pName(target)} wird das Vorbild des Wilden Kindes.`
                    : `Ziel: ${target === "none" ? "keine Aktion" : pName(target)}.`;
  function speak() {
    stopSpeaking();
    say(calls[step]);
  }
  // Auf Wunsch liest das Gerät jeden neuen Nachtaufruf von selbst vor.
  useEffect(() => {
    if (autoRead()) speak();
  }, []);
  return (
    <>
      <Eyebrow>
        Nacht {s.round} ·{" "}
        {getNightSchedule(s).findIndex((x) => x.step === step) + 1} /{" "}
        {getNightSchedule(s).length}
      </Eyebrow>
      <div className="phase-heading">
        <span className="phase-icon">
          <RoleIcon
            role={
              step === "lovers" ? "cupid" : step === "sisters" ? "sister" : step
            }
            size={34}
          />
        </span>
        <h1>
          {nightNames[step]}{" "}
          {["werewolf", "lovers", "sisters"].includes(step)
            ? "erwachen"
            : "erwacht"}
          .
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
                  step as
                    | "seer"
                    | "bodyguard"
                    | "werewolf"
                    | "raven"
                    | "fox"
                    | "bigBadWolf"
                    | "whiteWolf"
                    | "wildChild",
                )}
                value={target}
                onChange={setTarget}
                noneLabel={
                  step === "werewolf"
                    ? "Keine Einigung – kein Angriff"
                    : step === "raven"
                      ? "Niemanden markieren"
                      : step === "wildChild"
                        ? "Kein Vorbild wählen"
                        : step === "bigBadWolf" || step === "whiteWolf"
                          ? "Niemanden reißen"
                          : "Diese Nacht aussetzen"
                }
              />
            )}
            {step === "urwolf" && (
              <>
                <p>
                  Opfer des Rudels:{" "}
                  <strong>{pName(s.nightDraft.wolfTarget)}</strong>
                </p>
                <label className="toggle-row">
                  <span>
                    Infizieren statt töten
                    <small>
                      {s.nightDraft.wolfTarget
                        ? "Einmal pro Partie. Das Opfer überlebt und erwacht ab der nächsten Nacht mit dem Rudel."
                        : "Ohne Rudelopfer nicht möglich."}
                    </small>
                  </span>
                  <input
                    type="checkbox"
                    disabled={!s.nightDraft.wolfTarget}
                    checked={infect}
                    onChange={(e) => setInfect(e.target.checked)}
                  />
                </label>
              </>
            )}
            {step === "sisters" && (
              <button
                className="secondary"
                onClick={() =>
                  showPrivate({
                    title: "Für die Schwestern",
                    lead: actors.length > 1 ? "Ihr seid Schwestern" : "",
                    big:
                      actors.length > 1
                        ? actors.map((p) => p.name).join(" & ")
                        : "Du bist allein",
                    text:
                      actors.length > 1
                        ? "Ihr gehört beide zum Dorf."
                        : "Deine Schwester ist nicht im Spiel.",
                  })
                }
              >
                <Eye size={17} />
                Schwestern privat informieren
              </button>
            )}
            {step === "fox" && (
              <p className="small muted">
                Der Fuchs erfährt, ob die gewählte Person oder einer ihrer
                beiden lebenden Sitznachbarn ein Werwolf ist. Bei „Nein“
                verliert er seine Spürnase.
              </p>
            )}
            {step === "wildChild" && (
              <p className="small muted">
                Stirbt das Vorbild, wird das Wilde Kind heimlich zum Werwolf.
              </p>
            )}
            {step === "bigBadWolf" && (
              <p className="small muted">
                Ein zweites Opfer zusätzlich zum Rudel. Nur solange noch kein
                Wolf gestorben ist.
              </p>
            )}
            {step === "whiteWolf" && (
              <p className="small muted">
                Nur ein anderer Wolf ist ein gültiges Ziel. Der Weiße Werwolf
                spielt für sich allein.
              </p>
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
              <PickButtons
                label="Zwei Verliebte antippen"
                options={getLegalTargets(s, "cupid")}
                selected={[target, second]}
                onPick={(id) => {
                  const [a, b] = togglePair([target, second], id);
                  setTarget(a);
                  setSecond(b);
                }}
              />
            )}
            {step === "thief" && (
              <>
                <button
                  className="secondary"
                  onClick={() =>
                    showPrivate({
                      title: "Für den Dieb",
                      lead: "Wähle eine Karte oder bleib Dieb",
                      cards: s.reserveCards,
                    })
                  }
                >
                  <Eye size={17} />
                  Reserve privat zeigen
                </button>
                <PickButtons
                  label="Entscheidung des Diebes"
                  options={[
                    ...s.reserveCards.map((r, i) => ({
                      id: String(i),
                      name: `Karte ${i + 1}: ${roleInfo[r].name}`,
                    })),
                    { id: "none", name: "Dieb bleiben", quiet: true },
                  ]}
                  selected={[target]}
                  onPick={setTarget}
                />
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
                      title: "Für die Verliebten",
                      lead: "Ihr seid verliebt",
                      big: pair,
                      text: `Stirbt einer, stirbt der andere mit. ${pairTeam(s) ? "Ihr gewinnt nur, wenn ihr beide als Letzte übrig seid." : "Ihr gewinnt weiter mit euren bisherigen Teams."}`,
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
                      title: "Für die Hexe",
                      ...(witch.healAvailable
                        ? {
                            lead: "Die Wölfe greifen an",
                            big: witch.wolfTarget
                              ? pName(witch.wolfTarget)
                              : "Niemanden",
                          }
                        : {
                            lead: "Das Opfer bleibt verborgen",
                            big: "Heiltrank verbraucht",
                          }),
                      text: `Heiltrank: ${witch.healAvailable ? "verfügbar" : "verbraucht"} · Gifttrank: ${witch.poisonAvailable ? "verfügbar" : "verbraucht"}`,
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
          <p className="step-summary" aria-live="polite">
            {ready ? summary : "Tippe einen Namen an."}
            {step === "bodyguard" && target === "none" && !item.phantom && (
              <small className="warning">
                Der Schutz fällt aus, das Vorziel wird zurückgesetzt.
              </small>
            )}
          </p>
          <ConfirmButton disabled={!ready} onClick={perform}>
            {shows
              ? "Ergebnis zeigen"
              : item.phantom || step === "lovers" || step === "sisters"
                ? "Weiter"
                : "Bestätigen"}
          </ConfirmButton>
        </div>
      </section>
    </>
  );
}
