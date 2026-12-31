import { useDraft } from "./Drafts";
import { getLegalTargets } from "../laptop/game";
import { newCard, thiefCard } from "../laptop/cards";
import { houseRules, thiefSteals } from "../game/setup";
import { Eye } from "lucide-react";
import type { Action, GameState, Player, Role } from "../game/types";
import {
  alive,
  foxInformation,
  hasBonusBite,
  newlyDead,
  pairTeam,
  seerInformation,
  uncharmed,
  witchInformation,
} from "../game/rules";
import { actorCard, nightNames, roleInfo } from "../content/roles";
import {
  loveHint,
  needsSignal,
  nightGuide,
  sleepCall,
  verb,
  wakeCall,
} from "../laptop/moderation";
import { ReadAloud, PrivateLabel } from "./Cues";
import { Eyebrow, RoleIcon } from "./common";
import {
  BackButton,
  ConfirmButton,
  PickButtons,
  TargetPicker,
  seated,
  togglePair,
} from "./Pick";
import type { ShowPrivate } from "./ModeratorScreen";
import type { PrivateMessage } from "./PrivateScreen";
import { Recipients } from "./Recipients";
export function NightStepPanel({
  s,
  send,
  showPrivate,
  quick = false,
}: {
  s: GameState;
  send: (a: Action) => boolean;
  showPrivate: ShowPrivate;
  /** Schnellwahl: Ein Tipp auf den Namen löst die Aktion schon aus. */
  quick?: boolean;
}) {
  const step = s.nightStep!;
  const { item, actors, reason, number, total, previous } = nightGuide(s);
  const signal = needsSignal(step);
  const steals = step === "thief" && thiefSteals(s.config);
  const silent = step === "piper" && houseRules(s.config).piper === "silent";
  /** Das Rudel rächt ein Wolfsjunges und darf zwei Häuser angreifen. */
  const bonus = step === "werewolf" && hasBonusBite(s);
  /** Paare, Tränke, Infektion und zwei Angriffe werden immer bestätigt. */
  const direct =
    quick &&
    !item.phantom &&
    !bonus &&
    ["wildChild", "bodyguard", "werewolf", "raven"].includes(step);
  const everyone = alive(s);
  const wake = wakeCall(s.config, step);
  const options =
    step === "seer" ||
    step === "bodyguard" ||
    step === "werewolf" ||
    step === "raven" ||
    step === "fox" ||
    step === "bigBadWolf" ||
    step === "whiteWolf" ||
    step === "wildChild" ||
    step === "guest"
      ? getLegalTargets(s, step)
      : steals || silent
        ? getLegalTargets(s, step as "thief" | "piper", item.actorId!)
        : null;
  const [chosen, setTarget] = useDraft(
    "target",
    options?.length === 0 ? "none" : "",
  );
  const [other, setSecond] = useDraft("second", "");
  const [healing, setHeal] = useDraft("heal", false);
  const [poisoned, setPoison] = useDraft("poison", "none");
  const [infecting, setInfect] = useDraft("infect", false);
  // Gaukler: erst die Karte, dann bei manchen Karten noch ein Ziel.
  const [played, setCard] = useDraft("card", "");
  // Nach „Zurück“ steht die alte Auswahl wieder da. Was durch eine geänderte
  // frühere Entscheidung nicht mehr geht, zählt als nicht gewählt.
  const card =
    played === "none" || s.actorCards.includes(played as Role) ? played : "";
  const aimed = ["seer", "fox", "bodyguard", "raven"].includes(card)
    ? (card as "seer" | "fox" | "bodyguard" | "raven")
    : null;
  const allowed =
    options ??
    (step === "cupid" || step === "piper"
      ? getLegalTargets(s, step)
      : aimed
        ? getLegalTargets(s, aimed, item.actorId!)
        : null);
  const still = (id: string) =>
    !allowed || id === "none" || allowed.some((p) => p.id === id) ? id : "";
  const target = still(chosen);
  const second =
    bonus && (target === "none" || other === target) ? "" : still(other);
  const [informed, setInformed] = useDraft("informed", []);
  const witch = witchInformation(s);
  const heal = healing && !!witch.wolfTarget;
  const poison =
    witch.poisonAvailable &&
    getLegalTargets(s, "witch").some((p) => p.id === poisoned)
      ? poisoned
      : "none";
  const infect = infecting && !!s.nightDraft.wolfTarget;
  /** Der Flötenspieler wählt zwei, am Ende vielleicht nur noch eine Person. */
  const charms = Math.min(2, uncharmed(s).length);
  const pName = (id: string | null | undefined) =>
    s.players.find((p) => p.id === id)?.name ?? "niemand";
  const names = (ids: string[]) =>
    new Intl.ListFormat("de", { type: "conjunction" }).format(ids.map(pName));
  const emptyWitch =
    step === "witch" && !witch.healAvailable && !witch.poisonAvailable;
  const ready =
    item.phantom ||
    step === "lovers" ||
    step === "sisters" ||
    step === "urwolf" ||
    step === "judge" ||
    step === "gravedigger" ||
    step === "charmed" ||
    (step === "stolen" &&
      [s.theft?.thief, s.theft?.target].every((id) =>
        informed.includes(id ?? ""),
      )) ||
    (step === "wolfHound" && !!target) ||
    (step === "actor" && !!card && (!aimed || !!target)) ||
    (step === "piper" &&
      !silent &&
      (charms === 1 ? !!target : !!target && !!second)) ||
    step === "witch" ||
    (step === "thief" && !steals && !!target) ||
    (step === "cupid" && !!target && !!second && target !== second) ||
    (options !== null && !!target && (!bonus || target === "none" || !!second));
  const perform = (target: string) => {
    const action: Action = {
      type: "NIGHT_ACTION",
      step,
      target: target === "none" ? null : target || null,
      secondTarget: second === "none" ? null : second || null,
      reserveIndex: steals || target === "none" ? null : Number(target),
      heal,
      poisonTarget: poison === "none" ? null : poison || null,
      infect,
      join: step === "wolfHound" && target === "wolves",
      card: card && card !== "none" ? (card as Role) : null,
    };
    if (step === "wolfHound") action.target = null;
    if (steals && !item.phantom) {
      // Der Dieb ist noch wach und sieht seine neue Karte sofort.
      const thief = item.actorId!;
      const role = s.players.find((p) => p.id === target)!.role;
      if (send(action))
        showPrivate({
          ...thiefMessage(s, role),
          onDismiss: () => setInformed([thief]),
        });
      return;
    }
    if (step === "gravedigger" && !item.phantom) {
      const message = burialMessage(newlyDead(s));
      if (send(action)) showPrivate(message);
      return;
    }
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
          result: true,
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
          result: true,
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
    !item.phantom &&
    (step === "gravedigger" ||
      ((step === "seer" ||
        step === "fox" ||
        card === "seer" ||
        card === "fox") &&
        !!target &&
        target !== "none"));
  function summary() {
    if (item.phantom) return "";
    if (options?.length === 0)
      return step === "guest"
        ? "Kein Haus übrig. Der Nachtgast bleibt zu Hause."
        : "Kein gültiges Ziel übrig. Diese Nacht aussetzen.";
    switch (step) {
      case "cupid":
        return `${pName(target)} und ${pName(second)} werden verbunden.`;
      case "gravedigger":
        return newlyDead(s).length
          ? `Neu gestorben: ${newlyDead(s)
              .map((p) => `${p.name} (${roleInfo[p.role].name})`)
              .join(", ")}.`
          : "Niemand Neues. Zeig ihm trotzdem die Karte.";
      case "guest":
        return `Der Nachtgast schläft heute bei ${pName(target)}.`;
      case "werewolf":
        return target === "none"
          ? "Kein Angriff."
          : !bonus
            ? `Ziel: ${pName(target)}.`
            : `Erstes Opfer: ${pName(target)}. Zweites Opfer: ${second === "none" ? "keins" : pName(second)}.`;
      case "thief":
        if (steals) return `Der Dieb bestiehlt ${pName(target)}.`;
        return target === "none"
          ? "Der Dieb bleibt Dieb."
          : `Der Dieb übernimmt ${roleInfo[s.reserveCards[Number(target)]].name}.`;
      case "witch": {
        if (emptyWitch) return "";
        const cure = !witch.healAvailable
          ? "verbraucht"
          : heal
            ? "einsetzen"
            : "behalten";
        const poisoning = !witch.poisonAvailable
          ? "verbraucht"
          : poison === "none"
            ? "behalten"
            : pName(poison);
        return `Heiltrank: ${cure}. Gifttrank: ${poisoning}.`;
      }
      case "stolen":
      case "lovers":
      case "charmed":
      case "judge":
      case "sisters":
        return "";
      case "raven":
        return target === "none"
          ? "Der Rabe markiert niemanden."
          : `Der Rabe markiert ${pName(target)}.`;
      case "urwolf":
        return infect
          ? `Infektionsversuch bei ${pName(s.nightDraft.wolfTarget)}. Der Leibwächter kann ihn verhindern.`
          : "Der Urwolf infiziert diese Nacht nicht.";
      case "wildChild":
        return target === "none"
          ? "Das Wilde Kind wählt kein Vorbild."
          : `${pName(target)} wird das Vorbild des Wilden Kindes.`;
      case "wolfHound":
        return target === "wolves"
          ? "Der Wolfshund jagt ab sofort mit den Wölfen."
          : "Der Wolfshund bleibt beim Dorf.";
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
  const people = (
    <div className="actor-chips">
      {actors.map((p) => (
        <span key={p.id}>
          {p.name}
          {step === "charmed"
            ? s.nightDraft.piperTargets.includes(p.id)
              ? " · neu"
              : ""
            : s.converted.includes(p.id)
              ? p.role === "wolfHound"
                ? " · Wolfshund"
                : " · verwandelt"
              : ""}
        </span>
      ))}
    </div>
  );
  const sleep = previous && <p className="cue-sleep">{sleepCall(previous)}</p>;
  return (
    <>
      <Eyebrow>
        {s.prelude ? "Vor dem ersten Tag" : `Nacht ${s.round}`} · {number} /{" "}
        {total}
      </Eyebrow>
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
                    : step === "stolen"
                      ? "thief"
                      : step
            }
            size={29}
          />
        </span>
        <h1>
          {nightNames[step]} {verb(step, "erwacht", "erwachen")}.
        </h1>
      </div>
      {signal ? (
        // Erst antippen, dann rufen: Die Ansicht steht in dieser Reihenfolge.
        <>
          {sleep && <ReadAloud>{sleep}</ReadAloud>}
          <section className="signal-panel">
            <PrivateLabel>
              {item.phantom ? "Nur für dich" : "Jetzt leise antippen"}
            </PrivateLabel>
            {item.phantom ? (
              <p>
                <strong>Scheinaufruf.</strong> {reason} Geh trotzdem kurz herum,
                aber tippe niemanden an.
              </p>
            ) : (
              people
            )}
          </section>
          <ReadAloud label="Danach vorlesen">{wake}</ReadAloud>
        </>
      ) : (
        <ReadAloud>
          {sleep}
          {wake}
        </ReadAloud>
      )}
      <section className="action-panel night-task">
        {!signal && (
          <div className="actor-line">
            <PrivateLabel />
            {item.phantom ? <h2>Scheinaufruf</h2> : people}
          </div>
        )}
        {item.phantom ? (
          !signal && (
            <p>{reason} Trotzdem vorlesen, kurz warten, dann weiter.</p>
          )
        ) : (
          <>
            {options && (
              <TargetPicker
                players={options}
                everyone={everyone}
                value={target}
                onChange={(id) => {
                  setTarget(id);
                  if (direct) perform(id);
                }}
                label={
                  steals
                    ? "Wen bestiehlt der Dieb?"
                    : step === "guest"
                      ? "Bei wem schläft der Nachtgast?"
                      : silent
                        ? "Eine Person verzaubern"
                        : bonus
                          ? "Erstes Opfer"
                          : undefined
                }
                allowNone={
                  !options.length || !(steals || silent || step === "guest")
                }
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
            {bonus && target && target !== "none" && (
              <TargetPicker
                label="Zweites Opfer"
                players={options!.filter((p) => p.id !== target)}
                everyone={everyone}
                value={second}
                onChange={setSecond}
                noneLabel="Kein zweiter Angriff"
              />
            )}
            {bonus && (
              <p className="small muted">
                Ein Wolfsjunges ist gestorben. Zeig den Wölfen zwei Finger:
                Heute dürfen sie zwei Häuser angreifen.
              </p>
            )}
            {step === "werewolf" && !bonus && houseRules(s.config).cubs > 0 && (
              <p className="small muted">
                Zeig den Wölfen einen Finger: Heute gibt es einen Angriff.
              </p>
            )}
            {step === "werewolf" &&
              s.round === 1 &&
              houseRules(s.config).packHint && (
                <button
                  className="secondary"
                  onClick={() =>
                    showPrivate({
                      title: "Für das Rudel",
                      ...(s.hintRole
                        ? {
                            lead: "Diese Rolle fehlt heute",
                            big: roleInfo[s.hintRole].name,
                            icon: s.hintRole,
                            text: "Niemand hat diese Karte. Ihr könnt sie gefahrlos behaupten.",
                          }
                        : {
                            lead: "Heute gibt es",
                            big: "Keinen Hinweis",
                            text: "Es fehlt keine passende Dorfrolle.",
                          }),
                    })
                  }
                >
                  <Eye size={17} />
                  Dem Rudel die fehlende Rolle zeigen
                </button>
              )}
            {step === "guest" && s.lastHost && (
              <p className="small muted">
                {pName(s.lastHost)} war letzte Nacht dran und geht heute nicht.
              </p>
            )}
            {silent && s.charmed.length > 0 && (
              <p className="small muted">
                Schon verzaubert: {names(s.charmed)}. Niemand erfährt davon.
              </p>
            )}
            {step === "stolen" && (
              <Recipients showPrivate={showPrivate} notices={theftNotices(s)} />
            )}
            {step === "werewolf" && loveHint(s) && (
              <p className="small muted">{loveHint(s)}</p>
            )}
            {step === "werewolf" && girl && (
              <p className="small muted">
                {girl.name} ist das Kleine Mädchen und darf blinzeln. Wird es
                erwischt, kann das Rudel es stattdessen nehmen.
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
                Lass dir ein geheimes Zeichen zeigen, zum Beispiel einen Griff
                ans Ohr. Macht der Richter es später nach einer Abstimmung, wird
                sofort noch einmal abgestimmt.
              </p>
            )}
            {step === "piper" && !silent && (
              <>
                <PickButtons
                  label={
                    charms === 1
                      ? "Die letzte Person verzaubern"
                      : "Zwei Personen verzaubern"
                  }
                  options={seated(everyone, getLegalTargets(s, "piper"))}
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
                    everyone={everyone}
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
                Er erfährt, ob diese Person oder einer der beiden Nachbarn ein
                Wolf ist. Bei „Nein“ verliert er die Fähigkeit.
              </p>
            )}
            {step === "wildChild" && (
              <p className="small muted">
                Stirbt das Vorbild, wird das Wilde Kind heimlich zum Werwolf.
              </p>
            )}
            {step === "bigBadWolf" && (
              <p className="small muted">
                Ein zweites Opfer, zusätzlich zu dem des Rudels.
              </p>
            )}
            {step === "whiteWolf" && (
              <p className="small muted">
                Er darf heute einen anderen Wolf töten.
              </p>
            )}
            {step === "raven" && (
              <p className="small muted">
                Diese Person startet morgen mit zwei Stimmen gegen sich.
              </p>
            )}
            {step === "bodyguard" && (
              <p className="small muted">
                Schützt vor den Wölfen.
                {s.guardPreviousTarget &&
                  ` ${pName(s.guardPreviousTarget)} war letzte Nacht dran und geht heute nicht.`}
              </p>
            )}
            {step === "cupid" && (
              <PickButtons
                label="Zwei Verliebte antippen"
                options={seated(everyone, getLegalTargets(s, "cupid"))}
                selected={[target, second]}
                onPick={(id) => {
                  const [a, b] = togglePair([target, second], id);
                  setTarget(a);
                  setSecond(b);
                }}
              />
            )}
            {step === "thief" && !steals && (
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
                  Dem Paar sein Ziel zeigen
                </button>
              </>
            )}
            {step === "witch" && !witch.healAvailable && (
              <p>
                {emptyWitch ? "Beide Tränke sind" : "Der Heiltrank ist"}{" "}
                verbraucht. Stell trotzdem beide Fragen, damit es niemand merkt.
                Das Opfer zeigst du ihr nicht mehr.
              </p>
            )}
            {step === "witch" && !emptyWitch && (
              <>
                <div className="heal-row">
                  {witch.healAvailable && (
                    <button
                      className="secondary"
                      onClick={() =>
                        showPrivate({
                          title: "Für die Hexe",
                          lead: "Die Wölfe greifen an",
                          big: witch.wolfTarget
                            ? pName(witch.wolfTarget)
                            : "Niemanden",
                          text: `Heiltrank: verfügbar · Gifttrank: ${witch.poisonAvailable ? "verfügbar" : "verbraucht"}`,
                        })
                      }
                    >
                      <Eye size={17} />
                      Der Hexe das Opfer zeigen
                    </button>
                  )}
                  {witch.healAvailable && (
                    <label className="toggle-row">
                      <span>
                        Heiltrank einsetzen
                        <small>
                          {witch.wolfTarget
                            ? `Opfer der Wölfe: ${pName(witch.wolfTarget)}`
                            : "Heute gibt es kein Opfer. Frag trotzdem."}
                        </small>
                      </span>
                      <input
                        type="checkbox"
                        disabled={!witch.wolfTarget}
                        checked={heal}
                        onChange={(e) => setHeal(e.target.checked)}
                      />
                    </label>
                  )}
                </div>
                {witch.poisonAvailable ? (
                  <TargetPicker
                    label="Gifttrank"
                    players={getLegalTargets(s, "witch")}
                    everyone={everyone}
                    value={poison}
                    onChange={setPoison}
                    noneLabel="Gifttrank behalten"
                  />
                ) : (
                  <p>Der Gifttrank ist verbraucht. Frag trotzdem danach.</p>
                )}
              </>
            )}
          </>
        )}
        <div className="action-footer">
          <BackButton
            disabled={!s.undoHistory.length}
            onClick={() => send({ type: "UNDO" })}
          />
          <p className="step-summary" aria-live="polite">
            {ready
              ? summary()
              : step === "cupid" ||
                  (step === "piper" && !silent && charms === 2)
                ? target
                  ? `${pName(target)} gewählt. Noch einen Namen antippen.`
                  : "Tippe zwei Namen an."
                : step === "wolfHound"
                  ? "Tippe die gewählte Seite an."
                  : step === "stolen"
                    ? "Informiere erst beide Personen."
                    : bonus && target
                      ? "Tippe das zweite Opfer an."
                      : (step === "actor" && !card) ||
                          (step === "thief" && !steals)
                        ? "Tippe eine Karte an."
                        : direct
                          ? "Ein Tipp auf den Namen genügt."
                          : "Tippe einen Namen an."}
          </p>
          {(!direct || ready) && (
            <ConfirmButton disabled={!ready} onClick={() => perform(target)}>
              {shows
                ? "Ergebnis zeigen"
                : steals && !item.phantom
                  ? "Neue Karte zeigen"
                  : item.phantom ||
                      [
                        "stolen",
                        "lovers",
                        "sisters",
                        "judge",
                        "charmed",
                      ].includes(step)
                    ? "Weiter"
                    : "Bestätigen"}
            </ConfirmButton>
          )}
        </div>
      </section>
    </>
  );
}
/** Nur Namen und Karten: keine Ursache, kein Partner, kein Seitenwechsel. */
function burialMessage(dead: Player[]): PrivateMessage {
  const title = "Für den Totengräber";
  if (dead.length > 1)
    return {
      result: true,
      title,
      lead: "Neu gestorben",
      people: dead.map((p) => ({ name: p.name, role: p.role })),
    };
  return dead.length
    ? {
        result: true,
        title,
        lead: `${dead[0].name} war`,
        big: roleInfo[dead[0].role].name,
        icon: dead[0].role,
      }
    : { result: true, title, lead: "Neu gestorben ist", big: "Niemand" };
}
function thiefMessage(s: GameState, role: Role): PrivateMessage {
  return {
    title: "Für den Dieb",
    lead: "Deine neue Rolle",
    cards: [newCard(role, s.config, s.actorCards)],
  };
}
/** Beide erfahren nur ihre eigene neue Karte, nicht wer beteiligt war. */
function theftNotices(s: GameState) {
  if (!s.theft) return [];
  const { thief, target, role } = s.theft;
  const person = (id: string) => s.players.find((p) => p.id === id)!;
  return [
    {
      person: person(thief),
      text: `${person(thief).name} ist jetzt ${roleInfo[role].name}.`,
      button: `Neue Karte für ${person(thief).name}`,
      icon: <Eye size={16} />,
      message: thiefMessage(s, role),
    },
    {
      person: person(target),
      text: `${person(target).name} wird Dorfbewohner. Jetzt antippen und die Karte zeigen.`,
      button: `Neue Karte für ${person(target).name}`,
      icon: <Eye size={16} />,
      message: {
        title: "Für dich",
        lead: "Du bist jetzt",
        big: "Dorfbewohner",
        icon: "villager" as const,
        text: newCard("villager", s.config, []).goal,
      },
    },
  ];
}
