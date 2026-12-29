import { useEffect } from "react";
import { useDraft } from "./Drafts";
import { getLegalTargets } from "../laptop/game";
import { thiefCard } from "../laptop/cards";
export const AUTO_READ_KEY = "nachtrat.autoRead";
export const autoRead = () => localStorage.getItem(AUTO_READ_KEY) === "on";
import { Eye, Info, Hand, Check } from "lucide-react";
import type { Action, GameState, Role } from "../game/types";
import {
  foxInformation,
  pairTeam,
  seerInformation,
  uncharmed,
  witchInformation,
} from "../game/rules";
import { actorCard, nightNames, roleInfo } from "../content/roles";
import {
  atSeat,
  needsSignal,
  nightGuide,
  sleepCall,
  wakeCalls,
} from "../laptop/moderation";
import { ReadAloud, PrivateLabel } from "./Cues";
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
  const { item, actors, reason, number, total, next } = nightGuide(s);
  const [signalled, setSignalled] = useDraft("signalled", false);
  const [informed, setInformed] = useDraft("informed", []);
  const [called, setCalled] = useDraft("called", false);
  const preparing = needsSignal(step) && !signalled;
  const pairPending = step === "lovers" && !item.phantom && !informed.length;
  const wake = wakeCalls[step];
  const automatic = autoRead() && "speechSynthesis" in window;
  useEffect(() => {
    if (preparing || called) return;
    setCalled(true);
    if (automatic) {
      stopSpeaking();
      say(wake);
    }
  }, [preparing, called, automatic, wake, setCalled]);
  const options =
    step === "seer" ||
    step === "bodyguard" ||
    step === "werewolf" ||
    step === "raven" ||
    step === "fox" ||
    step === "bigBadWolf" ||
    step === "whiteWolf" ||
    step === "wildChild"
      ? getLegalTargets(s, step)
      : null;
  const [target, setTarget] = useDraft(
    "target",
    options?.length === 0 ? "none" : "",
  );
  const [second, setSecond] = useDraft("second", "");
  const [heal, setHeal] = useDraft("heal", false);
  const [poison, setPoison] = useDraft("poison", "none");
  const [infect, setInfect] = useDraft("infect", false);
  // Gaukler: erst die Karte, dann bei manchen Karten noch ein Ziel.
  const [card, setCard] = useDraft("card", "");
  const aimed = ["seer", "fox", "bodyguard", "raven"].includes(card)
    ? (card as "seer" | "fox" | "bodyguard" | "raven")
    : null;
  /** Der Flötenspieler wählt zwei, am Ende vielleicht nur noch eine Person. */
  const charms = Math.min(2, uncharmed(s).length);
  const pName = (id: string | null | undefined) =>
    s.players.find((p) => p.id === id)?.name ?? "niemand";
  const names = (ids: string[]) =>
    new Intl.ListFormat("de", { type: "conjunction" }).format(ids.map(pName));
  const witch = witchInformation(s);
  const emptyWitch =
    step === "witch" && !witch.healAvailable && !witch.poisonAvailable;
  const ready =
    item.phantom ||
    step === "lovers" ||
    step === "sisters" ||
    step === "urwolf" ||
    step === "judge" ||
    step === "charmed" ||
    (step === "wolfHound" && !!target) ||
    (step === "actor" && !!card && (!aimed || !!target)) ||
    (step === "piper" && (charms === 1 ? !!target : !!target && !!second)) ||
    (step === "witch" && !!poison) ||
    (step === "thief" && !!target) ||
    (step === "cupid" && !!target && !!second && target !== second) ||
    (options !== null && !!target);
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
      join: step === "wolfHound" && target === "wolves",
      card: card && card !== "none" ? (card as Role) : null,
    };
    if (step === "wolfHound") action.target = null;
    const asActor = step === "actor";
    if (
      (step === "seer" || (asActor && card === "seer")) &&
      target &&
      target !== "none" &&
      !item.phantom
    ) {
      const info = seerInformation(s, target);
      const role = s.players.find((p) => p.id === target)!.role;
      if (send(action))
        showPrivate({
          title: asActor ? "Für den Gaukler" : "Für die Seherin",
          lead: `${pName(target)} ist`,
          big: info,
          ...(s.config.seerMode === "exact" ? { icon: role } : {}),
        });
      return;
    }
    if (
      (step === "fox" || (asActor && card === "fox")) &&
      target &&
      target !== "none" &&
      !item.phantom
    ) {
      const found = foxInformation(s, target);
      if (send(action))
        showPrivate({
          title: asActor ? "Für den Gaukler" : "Für den Fuchs",
          lead: `${pName(target)} und die beiden Nachbarn`,
          big: found ? "Ja, Wolf!" : "Nein",
          text: found
            ? "Unter diesen drei ist mindestens ein Werwolf."
            : asActor
              ? "Hier ist kein Werwolf."
              : "Hier ist kein Werwolf. Du verlierst deine Spürnase.",
        });
      return;
    }
    send(action);
  };
  // Als Wolf muss das Mädchen nicht mehr blinzeln.
  const girl = s.players.find(
    (p) => p.alive && p.role === "girl" && !s.converted.includes(p.id),
  );
  const pair = s.lovers?.map((id) => pName(id)).join(" & ");
  const shows =
    (step === "seer" || step === "fox" || card === "seer" || card === "fox") &&
    !item.phantom &&
    !!target &&
    target !== "none";
  function summary() {
    if (item.phantom) return "Wie üblich warten, dann weiter.";
    if (options?.length === 0)
      return "Kein gültiges Ziel übrig. Diese Nacht aussetzen.";
    switch (step) {
      case "cupid":
        return `${pName(target)} und ${pName(second)} werden verbunden.`;
      case "thief":
        return target === "none"
          ? "Der Dieb bleibt Dieb."
          : `Der Dieb übernimmt ${roleInfo[s.reserveCards[Number(target)]].name}.`;
      case "witch": {
        if (emptyWitch)
          return "Beide Tränke verbraucht. Keine Entscheidung nötig.";
        const healing = !witch.healAvailable
          ? "verbraucht"
          : heal
            ? "einsetzen"
            : "behalten";
        const poisoning = !witch.poisonAvailable
          ? "verbraucht"
          : poison === "none"
            ? "behalten"
            : pName(poison);
        return `Heiltrank: ${healing}. Gifttrank: ${poisoning}.`;
      }
      case "lovers":
        return pairPending
          ? "Zeige dem Paar zuerst sein Siegziel."
          : "Beide kennen ihr gemeinsames Ziel.";
      case "raven":
        return target === "none"
          ? "Der Rabe markiert niemanden."
          : `Der Rabe markiert ${pName(target)}.`;
      case "urwolf":
        return infect
          ? `Infektionsversuch bei ${pName(s.nightDraft.wolfTarget)}. Der Leibwächter kann ihn verhindern.`
          : "Der Urwolf infiziert diese Nacht nicht.";
      case "sisters":
        return actors.length > 1
          ? "Warte, bis die Schwestern sich erkannt haben."
          : "Zeige der Schwester, dass sie allein ist.";
      case "wildChild":
        return target === "none"
          ? "Das Wilde Kind wählt kein Vorbild."
          : `${pName(target)} wird das Vorbild des Wilden Kindes.`;
      case "wolfHound":
        return target === "wolves"
          ? "Der Wolfshund jagt ab sofort mit den Wölfen."
          : "Der Wolfshund bleibt beim Dorf.";
      case "judge":
        return "Merke dir das geheime Zeichen.";
      case "charmed":
        return "Warte, bis sich alle umgesehen haben.";
      case "piper":
        return `${names([target, second].filter(Boolean))} ${charms === 1 ? "wird" : "werden"} verzaubert.`;
      case "actor":
        return card === "none"
          ? "Der Gaukler spielt heute keine Karte."
          : `Der Gaukler spielt ${roleInfo[card as Role].name}${aimed ? ` mit Ziel ${target === "none" ? "niemand" : pName(target)}` : ""}.`;
      default:
        return target === "none" ? "Keine Aktion." : `Ziel: ${pName(target)}.`;
    }
  }
  const progress = (
    <Eyebrow>
      Nacht {s.round} · {number} / {total}
    </Eyebrow>
  );
  if (preparing)
    return (
      <>
        {progress}
        <div className="phase-heading">
          <span className="phase-icon">
            <Hand size={28} />
          </span>
          <h1>Alle Augen bleiben zu.</h1>
        </div>
        <section className="action-panel signal-panel">
          <PrivateLabel />
          {item.phantom ? (
            <>
              <h2>Scheinaufruf</h2>
              <p>{reason} Geh wie gewohnt herum und tippe niemanden an.</p>
            </>
          ) : (
            <>
              <h2>
                {step === "lovers" ? "Beide Verliebten" : "Alle Verzauberten"}{" "}
                still antippen
              </h2>
              <div className="actor-chips">
                {actors.map((p) => (
                  <span key={p.id}>
                    {atSeat(p)}
                    {step === "charmed" &&
                    s.nightDraft.piperTargets.includes(p.id)
                      ? " · neu"
                      : ""}
                  </span>
                ))}
              </div>
              <p>
                Gib jeder angezeigten Person einzeln das vereinbarte Zeichen.
                Niemand öffnet schon die Augen.
              </p>
            </>
          )}
          <div className="action-footer">
            <p>
              {automatic
                ? "Nach dem Klick liest die Stimme den Aufruf vor."
                : "Danach kommt der Satz zum Vorlesen."}
            </p>
            <ConfirmButton
              onClick={() => {
                setSignalled(true);
                window.scrollTo(0, 0);
              }}
            >
              {item.phantom ? "Jetzt aufrufen" : "Zeichen gegeben"}
            </ConfirmButton>
          </div>
        </section>
      </>
    );
  return (
    <>
      {progress}
      <div className="phase-heading">
        <span className="phase-icon">
          <RoleIcon
            role={
              step === "lovers"
                ? "cupid"
                : step === "sisters"
                  ? "sister"
                  : step === "charmed"
                    ? "piper"
                    : step
            }
            size={29}
          />
        </span>
        <h1>
          {nightNames[step]}{" "}
          {["werewolf", "lovers", "sisters", "charmed"].includes(step)
            ? "erwachen"
            : "erwacht"}
          .
        </h1>
      </div>
      <ReadAloud
        speech={wake}
        label={automatic ? "Automatischer Aufruf" : "Vorlesen"}
      >
        {wake}
      </ReadAloud>
      <section className="action-panel night-task">
        <div className="actor-line">
          <PrivateLabel />
          {item.phantom ? (
            <h2>Scheinaufruf</h2>
          ) : (
            <div className="actor-chips">
              {actors.map((p) => (
                <span key={p.id}>
                  {atSeat(p)}
                  {step !== "charmed" && s.converted.includes(p.id)
                    ? p.role === "wolfHound"
                      ? " · Wolfshund"
                      : " · verwandelt"
                    : ""}
                </span>
              ))}
            </div>
          )}
        </div>
        {item.phantom ? (
          <p className="notice">
            <Info size={18} />
            <span>
              <strong>{reason}</strong> Niemanden antippen. Keine Aktion
              eintragen. Der Aufruf und die Wartezeit bleiben gleich.
            </span>
          </p>
        ) : (
          <>
            {options && (
              <TargetPicker
                players={options}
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
            {step === "werewolf" && girl && (
              <p className="notice">
                <Info size={18} />
                <span>
                  <strong>{atSeat(girl)}</strong> ist das Kleine Mädchen und
                  darf jetzt blinzeln. Erwischen die Wölfe es, können sie es
                  statt ihres Opfers nehmen: Dann hier antippen.
                </span>
              </p>
            )}
            {step === "wolfHound" && (
              <PickButtons
                label="Entscheidung des Wolfshunds"
                options={[
                  { id: "village", name: "Dorf (Daumen hoch)" },
                  { id: "wolves", name: "Wölfe (Daumen runter)" },
                ]}
                selected={[target]}
                onPick={setTarget}
              />
            )}
            {step === "judge" && (
              <p>
                Lass dir ein <strong>geheimes Zeichen</strong> zeigen und merk
                es dir, zum Beispiel ein Griff ans Ohr. Macht der Richter es
                nach einer Abstimmung, tippst du auf „Zweite Abstimmung“. Das
                geht einmal in der Partie.
              </p>
            )}
            {step === "piper" && (
              <>
                <PickButtons
                  label={
                    charms === 1
                      ? "Die letzte Person verzaubern"
                      : "Zwei Personen verzaubern"
                  }
                  options={getLegalTargets(s, "piper")}
                  selected={[target, second]}
                  onPick={(id) => {
                    if (charms === 1) {
                      setTarget(id);
                      return;
                    }
                    const [a, b] = togglePair([target, second], id);
                    setTarget(a);
                    setSecond(b);
                  }}
                />
                {s.charmed.length > 0 && (
                  <p className="small muted">
                    Schon verzaubert:{" "}
                    {names(
                      s.charmed.filter((id) =>
                        s.players.some((p) => p.id === id && p.alive),
                      ),
                    ) || "niemand mehr am Leben"}
                    .
                  </p>
                )}
              </>
            )}
            {step === "charmed" && (
              <p>
                Nur die gerade angetippten Personen sehen sich um. Verrate weder
                Rollen noch den Flötenspieler.
              </p>
            )}
            {step === "actor" && (
              <>
                <button
                  className="secondary"
                  onClick={() =>
                    showPrivate({
                      title: "Für den Gaukler",
                      lead: "Spiele eine Karte oder keine",
                      cards: s.actorCards.map((role) => ({
                        role,
                        text: actorCard(role, s.config),
                      })),
                    })
                  }
                >
                  <Eye size={17} />
                  Karten privat zeigen
                </button>
                <PickButtons
                  label="Karte des Gauklers"
                  options={[
                    ...s.actorCards.map((r, i) => ({
                      id: r,
                      name: `Karte ${i + 1}: ${roleInfo[r].name}`,
                    })),
                    { id: "none", name: "Keine Karte spielen", quiet: true },
                  ]}
                  selected={[card]}
                  onPick={(id) => {
                    setCard(id);
                    setTarget("");
                  }}
                />
                {aimed && (
                  <TargetPicker
                    key={aimed}
                    label={`Ziel als ${roleInfo[aimed].name}`}
                    players={getLegalTargets(s, aimed, item.actorId!)}
                    value={target}
                    onChange={setTarget}
                    noneLabel="Kein Ziel"
                  />
                )}
                {card && card !== "none" && !aimed && (
                  <p className="small muted">
                    {roleInfo[card as Role].name} wirkt von selbst bis zur
                    nächsten Nacht. Du musst dir nichts merken.
                  </p>
                )}
              </>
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
                        ? "Einmal pro Partie. Bei Erfolg jagt die Person ab der nächsten Nacht mit dem Rudel."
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
                        ? "Merkt euch, wer eure Schwester ist. Eure persönlichen Siegziele bleiben bestehen."
                        : "Heute ist keine weitere Schwester wach.",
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
                Wähle ein anderes Opfer als das Rudel. Das geht nur, solange
                noch kein Wolf gestorben ist.
              </p>
            )}
            {step === "whiteWolf" && (
              <p className="small muted">
                Nur ein anderer Wolf ist ein gültiges Ziel. Ein Liebespartner
                ist geschützt.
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
                      cards: s.reserveCards.map((role) => ({
                        role,
                        ...thiefCard(role, s.config),
                      })),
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
                  Zeige beiden nur die Namen und das gemeinsame Siegziel. Die
                  Rollen bleiben geheim.
                </p>
                <button
                  className="secondary"
                  onClick={() =>
                    showPrivate({
                      onDismiss: () => setInformed(actors.map((p) => p.id)),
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
                {pairPending ? (
                  <button
                    className="text-button small"
                    onClick={() => setInformed(actors.map((p) => p.id))}
                  >
                    Paar schon persönlich informiert
                  </button>
                ) : (
                  <span className="informed">
                    <Check size={16} /> Paar informiert
                  </span>
                )}
              </>
            )}
            {step === "witch" && emptyWitch && (
              <p>
                Gib der Hexe kein Wolfsziel bekannt. Warte wie bei einer
                normalen Entscheidung.
              </p>
            )}
            {step === "witch" && !emptyWitch && (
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
                {witch.healAvailable && witch.poisonAvailable && (
                  <p className="small muted">
                    Beide Tränke dürfen gleichzeitig eingesetzt werden. Heilung
                    blockiert nur den Wolfsangriff.
                  </p>
                )}
              </>
            )}
          </>
        )}
        <div className="action-footer">
          <div className="night-summary">
            <p className="step-summary" aria-live="polite">
              {ready
                ? summary()
                : step === "cupid" || (step === "piper" && charms === 2)
                  ? target
                    ? `${pName(target)} gewählt. Noch einen Namen antippen.`
                    : "Tippe zwei Namen an."
                  : step === "wolfHound"
                    ? "Tippe die gewählte Seite an."
                    : (step === "actor" && !card) || step === "thief"
                      ? "Tippe eine Karte an."
                      : "Tippe einen Namen an."}
              {step === "bodyguard" && target === "none" && !item.phantom && (
                <small className="warning">
                  Der Schutz fällt aus, das Vorziel wird zurückgesetzt.
                </small>
              )}
            </p>
            {ready && !pairPending && (
              <ReadAloud
                label={
                  automatic
                    ? "Danach automatisch"
                    : shows
                      ? "Nach der Ergebniskarte vorlesen"
                      : "Zum Abschluss vorlesen"
                }
                speech={!automatic && !shows ? sleepCall : undefined}
              >
                {sleepCall}
              </ReadAloud>
            )}
          </div>
          <ConfirmButton disabled={!ready || pairPending} onClick={perform}>
            {shows
              ? "Ergebnis zeigen"
              : item.phantom ||
                  ["lovers", "sisters", "judge", "charmed"].includes(step)
                ? "Weiter"
                : "Bestätigen"}
          </ConfirmButton>
        </div>
      </section>
      <div className="next-call">
        <PrivateLabel /> Danach · {next ? nightNames[next] : "Nacht prüfen"}
      </div>
    </>
  );
}
