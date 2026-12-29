import { useState } from "react";
import {
  Moon,
  Sun,
  Eye,
  Undo2,
  Menu,
  Crown,
  ArrowRight,
  LockKeyhole,
  Download,
  Trash2,
  Flag,
  RefreshCw,
  Play,
  Pause,
  Plus,
  Square,
  Heart,
  VolumeX,
  Volume2,
  ShieldCheck,
  Minus,
  Info,
  Gavel,
  PawPrint,
  Bird,
} from "lucide-react";
import type { Action, GameState, NightStep, Player } from "../game/types";
import {
  alive,
  dayNumber,
  getLegalTargets,
  getNightSchedule,
  isWolf,
  pairTeam,
  partner,
  teamOf,
  voters,
} from "../game/rules";
import { canJudge } from "../game/reducer";
import { roleInfo, nightNames, seerModes } from "../content/roles";
import { Brand, Eyebrow, RoleIcon, Dialog } from "./common";
import { AUTO_READ_KEY, autoRead, NightStepPanel } from "./NightStep";
import { ConfirmButton, TargetPicker } from "./Pick";
import type { PrivateMessage } from "./PrivateScreen";
import { TimerDisplay } from "./PublicScreen";
import { downloadFile } from "../storage/store";
import { VoicePicker } from "./voice";
export type ShowPrivate = (message: PrivateMessage) => void;
export function ModeratorScreen({
  s,
  send,
  onPublic,
  onHome,
  onDelete,
  showPrivate,
}: {
  s: GameState;
  send: (a: Action) => boolean;
  onPublic: () => void;
  onHome: () => void;
  onDelete: () => void;
  showPrivate: ShowPrivate;
}) {
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState<{
    title: string;
    text: string;
    action: Action;
  } | null>(null);
  const [correction, setCorrection] = useState(false);
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");
  const [abort, setAbort] = useState(false);
  const [readAloud, setReadAloud] = useState(autoRead);
  const name = (id: string | null) =>
    s.players.find((p) => p.id === id)?.name ?? "Niemand";
  const ask = (title: string, text: string, action: Action) =>
    setConfirm({ title, text, action });
  const inNight = (step: NightStep) =>
    getNightSchedule(s).some((x) => x.step === step);
  const phaseLabel =
    s.phase === "night"
      ? nightNames[s.nightStep!]
      : {
          deal: "Verteilung",
          mayorElection: "Bürgermeisterwahl",
          nightIntro: "Die Nacht beginnt",
          nightReview: "Nacht auswerten",
          resolution: "Todesfolgen",
          dayDiscussion: "Diskussion",
          dayVote: "Abstimmung",
          mayorDecision: "Stichentscheid",
          succession: "Nachfolge",
          gameOver: "Spielende",
        }[s.phase];
  return (
    <div className="game-shell">
      <header className="topbar">
        <Brand />
        <div className="top-actions">
          <span className="saved">
            <ShieldCheck size={13} /> Lokal gespeichert
          </span>
          <button className="secondary" onClick={onPublic}>
            <Eye size={16} />
            Öffentliche Ansicht
          </button>
          <button
            className="icon-button"
            aria-label="Moderator-Menü"
            onClick={() => setMenu(true)}
          >
            <Menu size={21} />
          </button>
        </div>
      </header>
      <div className="game-layout">
        <aside className="roster">
          <div className="roster-heading">
            <Eyebrow>Dein Dorf</Eyebrow>
            <span>
              {alive(s).length}/{s.players.length} leben
            </span>
          </div>
          <p className="private-roster">
            <LockKeyhole size={12} />
            Private Moderatoransicht
          </p>
          <div className="roster-list">
            {s.players.map((p) => (
              <div
                className={`roster-person ${p.alive ? "" : "dead"}`}
                key={p.id}
              >
                <span className={`avatar ${isWolf(s, p) ? "wolf" : ""}`}>
                  <RoleIcon role={p.role} size={19} />
                </span>
                <div>
                  <strong>
                    {p.name}
                    {s.mayorId === p.id && <Crown size={13} />}{" "}
                    {s.lovers?.includes(p.id) && <Heart size={12} />}
                  </strong>
                  <span>
                    {roleInfo[p.role].name}
                    {!p.alive ? " · ausgeschieden" : ""}
                    {p.id === s.idiotRevealed ? " · enttarnt" : ""}
                    {s.converted.includes(p.id) ? " · jetzt Wolf" : ""}
                    {p.role === "angel" && s.round > 0 && !s.angelActive
                      ? " · jetzt Dorf"
                      : ""}
                    {p.alive && p.role === "actor" && s.actorRole
                      ? ` · spielt ${roleInfo[s.actorRole].name}`
                      : ""}
                    {p.alive && s.charmed.includes(p.id) ? " · verzaubert" : ""}
                    {p.alive && p.id === s.rustTarget
                      ? " · stirbt nächste Nacht am Rost"
                      : ""}
                    {p.alive && p.role === "judge" && s.judgeUsed
                      ? " · Zeichen verbraucht"
                      : ""}
                    {p.id === s.wildModel ? " · Vorbild" : ""}
                    {p.alive && p.role === "elder" && s.elderHit
                      ? " · Leben verbraucht"
                      : ""}
                  </span>
                </div>
              </div>
            ))}
          </div>
          <div className="roster-bottom">
            {s.config.specialRoles.includes("witch") && (
              <>
                <span>
                  Heiltrank <b>{s.potions.heal ? "bereit" : "verbraucht"}</b>
                </span>
                <span>
                  Gifttrank <b>{s.potions.poison ? "bereit" : "verbraucht"}</b>
                </span>
              </>
            )}
            <span>
              Ausgelassen{" "}
              <b>
                {s.omittedRole ? roleInfo[s.omittedRole].name : "keine Rolle"}
              </b>
            </span>
          </div>
        </aside>
        <main
          className="game-main"
          key={`${s.phase}-${s.nightStep}-${s.vote?.runoff}-${s.resolution?.hunters[0] ?? ""}`}
        >
          {s.phase === "night" && (
            <NightStepPanel s={s} send={send} showPrivate={showPrivate} />
          )}
          {s.phase === "nightIntro" && (
            <>
              <Eyebrow>Bereit für Nacht {s.round + 1}</Eyebrow>
              <span className="phase-icon">
                <Moon size={36} />
              </span>
              <h1>Alle schließen die Augen.</h1>
              <p className="lead">
                Das Dorf wird still. Du führst die Runde Schritt für Schritt
                durch die Nacht.
              </p>
              {canJudge(s) && (
                <div className="notice judge-offer">
                  <Gavel size={20} />
                  <div>
                    <strong>
                      Hat {s.players.find((p) => p.role === "judge")!.name} das
                      Richter-Zeichen gegeben?
                    </strong>
                    <p>Dann stimmt das Dorf sofort noch einmal ab.</p>
                    <button
                      className="secondary"
                      onClick={() => send({ type: "SECOND_VOTE" })}
                    >
                      Zweite Abstimmung
                    </button>
                  </div>
                </div>
              )}
              <section className="action-panel">
                <h2>Bevor die Nacht beginnt</h2>
                <p>
                  Alle kennen ihre Rolle. Die öffentlichen Hausregeln stehen
                  fest. Lege das Gerät so hin, dass nur du die privaten
                  Entscheidungen siehst.
                </p>
                <div className="chips">
                  {s.config.specialRoles.includes("seer") && (
                    <span>Seherin: {seerModes[s.config.seerMode]}</span>
                  )}
                  <span>
                    {s.config.revealRoleOnDeath
                      ? "Rollen beim Tod offen"
                      : "Rollen beim Tod verdeckt"}
                  </span>
                  {s.config.specialRoles.includes("cupid") && (
                    <span>
                      {s.config.cupidMode === "mixed"
                        ? "Gemischtes Paar-Team"
                        : "Paar nur verbunden"}
                    </span>
                  )}
                  <span>
                    {s.config.wolfWin === "early"
                      ? "Wölfe gewinnen vorzeitig"
                      : "Wölfe gewinnen als Letzte"}
                  </span>
                  {s.config.mayorEnabled && (
                    <span>
                      {s.config.mayorVote === "double"
                        ? "Bürgermeister: doppelte Stimme"
                        : "Bürgermeister: Stichentscheid"}
                    </span>
                  )}
                </div>
                {s.config.mayorEnabled && !s.mayorId && (
                  <button
                    className="secondary"
                    onClick={() => send({ type: "ELECT_MAYOR" })}
                  >
                    <Crown size={17} />
                    Bürgermeister erneut wählen
                  </button>
                )}
                <div className="action-footer">
                  <p className="small muted">
                    Aufrufe enthalten keine geheimen Namen.
                  </p>
                  <button
                    className="primary"
                    onClick={() => send({ type: "BEGIN_NIGHT" })}
                  >
                    Nacht {s.round + 1} beginnen
                    <ArrowRight size={18} />
                  </button>
                </div>
              </section>
            </>
          )}
          {s.phase === "nightReview" && (
            <>
              <Eyebrow>Nacht {s.round} · Private Prüfung</Eyebrow>
              <h1>Bevor das Dorf erwacht.</h1>
              <p className="lead">
                Prüfe die gesammelten Entscheidungen. Noch ist niemand
                ausgeschieden.
              </p>
              <section className="action-panel">
                <div className="review-grid">
                  <div>
                    <span>Wolfsangriff</span>
                    <strong>{name(s.nightDraft.wolfTarget)}</strong>
                  </div>
                  {(inNight("bodyguard") || s.actorRole === "bodyguard") && (
                    <div>
                      <span>Leibwächterschutz</span>
                      <strong>{name(s.nightDraft.guardTarget)}</strong>
                    </div>
                  )}
                  {inNight("witch") && (
                    <>
                      <div>
                        <span>Heiltrank</span>
                        <strong>
                          {s.nightDraft.heal
                            ? "Eingesetzt"
                            : "Nicht eingesetzt"}
                        </strong>
                      </div>
                      <div>
                        <span>Gifttrank</span>
                        <strong>{name(s.nightDraft.poisonTarget)}</strong>
                      </div>
                    </>
                  )}
                  {s.actorRole && (
                    <div>
                      <span>Gaukler spielt</span>
                      <strong>{roleInfo[s.actorRole].name}</strong>
                    </div>
                  )}
                  {s.nightDraft.piperTargets.length > 0 && (
                    <div>
                      <span>Neu verzaubert</span>
                      <strong>
                        {s.nightDraft.piperTargets.map(name).join(" & ")}
                      </strong>
                    </div>
                  )}
                  {alive(s).some((p) => p.id === s.rustTarget) && (
                    <div>
                      <span>Rostige Klinge</span>
                      <strong>{name(s.rustTarget)} stirbt</strong>
                    </div>
                  )}
                  {(inNight("raven") || s.actorRole === "raven") && (
                    <div>
                      <span>Rabe markiert</span>
                      <strong>{name(s.nightDraft.ravenTarget)}</strong>
                    </div>
                  )}
                  {s.nightDraft.infect && (
                    <div>
                      <span>Urwolf infiziert</span>
                      <strong>{name(s.nightDraft.wolfTarget)}</strong>
                    </div>
                  )}
                  {inNight("bigBadWolf") && (
                    <div>
                      <span>Großer böser Wolf</span>
                      <strong>{name(s.nightDraft.bigWolfTarget)}</strong>
                    </div>
                  )}
                  {inNight("whiteWolf") && (
                    <div>
                      <span>Weißer Werwolf</span>
                      <strong>{name(s.nightDraft.whiteTarget)}</strong>
                    </div>
                  )}
                </div>
                {s.players.find((p) => p.id === s.nightDraft.wolfTarget)
                  ?.role === "elder" &&
                  !s.elderHit &&
                  !s.nightDraft.heal &&
                  s.nightDraft.guardTarget !== s.nightDraft.wolfTarget && (
                    <p className="notice">
                      <Info size={17} />
                      Der Dorfälteste übersteht diesen ersten Angriff still. Er
                      verliert dabei sein Extraleben.
                    </p>
                  )}
                <p className="small muted">
                  Für eine Korrektur mit „Rückgängig“ bis zum betreffenden
                  Schritt zurückgehen. Spätere Entscheidungen werden dabei
                  vollständig verworfen.
                </p>
                <ConfirmButton onClick={() => send({ type: "CONFIRM_NIGHT" })}>
                  Morgen auswerten
                </ConfirmButton>
              </section>
            </>
          )}
          {s.phase === "resolution" && (
            <>
              <Eyebrow>
                {s.resolution!.source === "night"
                  ? "Das Dorf erwacht"
                  : "Die Entscheidung steht"}
              </Eyebrow>
              <h1>
                {!s.resolution!.announced
                  ? "Ein neuer Morgen."
                  : s.resolution!.hunters.length
                    ? "Ein letzter Schuss."
                    : "Alle Folgen sind geklärt."}
              </h1>
              <section className="action-panel">
                {!s.resolution!.announced ? (
                  <>
                    <h2>Öffentliche Ansage</h2>
                    <p className="lead">
                      {s.resolution!.spared
                        ? `${name(s.resolution!.spared)} ist der Dorfdepp! ${name(s.resolution!.spared)} bleibt am Leben, darf aber nicht mehr abstimmen.`
                        : deathList(s)}
                    </p>
                    {s.resolution!.source === "night" && <MorningNews s={s} />}
                    {s.newlyConverted.length > 0 && (
                      <div className="notice">
                        <Info size={17} />
                        <div>
                          <strong>Nur für dich als Moderator</strong>
                          <p>
                            {s.newlyConverted.map(name).join(", ")} gehört ab
                            jetzt heimlich zum Rudel und erwacht ab der nächsten
                            Nacht mit den Wölfen. Nicht laut ansagen.
                          </p>
                          <button
                            className="secondary"
                            onClick={() =>
                              showPrivate({
                                title: `Für ${s.newlyConverted.map(name).join(" & ")}`,
                                lead: "Du bist jetzt",
                                big: "Werwolf",
                                icon: "werewolf",
                                text: `Du behältst deine Fähigkeit und erwachst ab der nächsten Nacht mit den Wölfen. ${
                                  pairTeam(s) &&
                                  s.newlyConverted.some((id) =>
                                    s.lovers?.includes(id),
                                  )
                                    ? "Du bist verliebt und gewinnst nur noch mit deinem Partner, als letzte zwei Überlebende."
                                    : "Du gewinnst ab jetzt mit dem Rudel."
                                }`,
                              })
                            }
                          >
                            <Eye size={16} />
                            Privat zeigen
                          </button>
                          {s.config.cupidMode === "mixed" &&
                            s.newlyConverted
                              .map((id) => partner(s, id))
                              .filter(
                                (id): id is string =>
                                  !!id &&
                                  !s.newlyConverted.includes(id) &&
                                  alive(s).some((p) => p.id === id),
                              )
                              .map((id) => (
                                <button
                                  key={id}
                                  className="secondary"
                                  onClick={() =>
                                    showPrivate({
                                      title: `Für ${name(id)}`,
                                      lead: "Euer Liebespaar hat ein",
                                      big: "Neues Ziel",
                                      text: pairTeam(s)
                                        ? "Ihr gehört jetzt zu verschiedenen Teams. Ihr gewinnt nur noch zu zweit, als letzte zwei Überlebende."
                                        : "Ihr gehört jetzt beide zu den Wölfen und gewinnt mit dem Rudel.",
                                    })
                                  }
                                >
                                  <Heart size={16} />
                                  Neues Paar-Ziel {name(id)} zeigen
                                </button>
                              ))}
                        </div>
                      </div>
                    )}
                    <p className="small muted">
                      Keine Todesursachen, verbrauchten Tränke oder Beziehungen
                      ansagen.
                    </p>
                    <div className="button-row">
                      <button className="secondary" onClick={onPublic}>
                        <Eye size={16} />
                        Öffentlich zeigen
                      </button>
                      <ConfirmButton onClick={() => send({ type: "ANNOUNCE" })}>
                        Ansage erfolgt
                      </ConfirmButton>
                    </div>
                  </>
                ) : s.resolution!.hunters.length ? (
                  <HunterChoice s={s} send={send} />
                ) : (
                  <>
                    <h2>Insgesamt ausgeschieden</h2>
                    <p className="lead">{deathList(s)}</p>
                    <ConfirmButton
                      onClick={() => send({ type: "FINISH_RESOLUTION" })}
                    >
                      Weiter
                    </ConfirmButton>
                  </>
                )}
              </section>
            </>
          )}
          {s.phase === "dayDiscussion" && (
            <>
              <Eyebrow>Tag {dayNumber(s)} · Der Dorfrat</Eyebrow>
              <span className="phase-icon">
                <Sun size={35} />
              </span>
              <h1>Die Wahrheit sitzt mit am Tisch.</h1>
              <p className="lead">
                {s.mayorId
                  ? `${name(s.mayorId)} führt als Bürgermeister durch das Gespräch.`
                  : "Lasst alle zu Wort kommen. Eine gute Frage verändert alles."}
              </p>
              {s.round === 0 && (
                <p className="notice">
                  <Info size={18} />
                  <span>
                    Mit dem Engel in der Auswahl beginnt die Partie mit einem
                    Tag. Diskutiert und stimmt ab, danach kommt die erste Nacht.
                  </span>
                </p>
              )}
              <section className="action-panel discussion">
                {s.news?.source === "night" && (
                  <p className="night-news">
                    Heute Nacht:{" "}
                    <strong>
                      {s.news.deaths.map(name).join(", ") ||
                        "niemand gestorben"}
                    </strong>
                  </p>
                )}
                <MorningNews s={s} />
                {s.config.discussionSeconds > 0 && (
                  <>
                    <TimerDisplay timer={s.timer} />
                    <div className="timer-actions">
                      <button
                        className="secondary"
                        onClick={() =>
                          send({
                            type: "TIMER",
                            operation:
                              s.timer.endsAt === null ? "start" : "pause",
                            now: Date.now(),
                          })
                        }
                      >
                        {s.timer.endsAt === null ? (
                          <Play size={16} />
                        ) : (
                          <Pause size={16} />
                        )}{" "}
                        {s.timer.endsAt === null
                          ? "Start / Fortsetzen"
                          : "Pause"}
                      </button>
                      <button
                        className="secondary"
                        onClick={() =>
                          send({
                            type: "TIMER",
                            operation: "add",
                            now: Date.now(),
                          })
                        }
                      >
                        <Plus size={16} />1 Minute
                      </button>
                      <button
                        className="text-button"
                        onClick={() =>
                          send({
                            type: "TIMER",
                            operation: "end",
                            now: Date.now(),
                          })
                        }
                      >
                        <Square size={14} />
                        Timer beenden
                      </button>
                    </div>
                    <p className="small muted">
                      Der Timer löst keine Abstimmung und keinen Tod aus.
                    </p>
                  </>
                )}
                <div className="action-footer">
                  <span>{voters(s).length} Stimmen im Dorf</span>
                  <button
                    className="primary"
                    onClick={() => send({ type: "START_VOTE" })}
                  >
                    Zur Abstimmung
                    <ArrowRight size={18} />
                  </button>
                </div>
              </section>
            </>
          )}
          {(s.phase === "dayVote" || s.phase === "mayorElection") && (
            <VotePanel s={s} send={send} />
          )}
          {s.phase === "mayorDecision" && (
            <ChoicePanel
              title="Eine Stimme entscheidet."
              eyebrow="Gleichstand · Bürgermeister"
              description={`${name(s.mayorId)} darf einen zulässigen führenden Kandidaten bestimmen oder verzichten. Bei Verzicht folgt ${s.vote!.runoff ? "kein Tagesopfer" : "eine Stichwahl"}.`}
              players={getLegalTargets(
                s,
                "mayorDecision",
                s.mayorId!,
                s.vote!.leaders,
              )}
              noneLabel="Auf Stichentscheid verzichten"
              onSubmit={(target) => send({ type: "MAYOR_DECISION", target })}
            />
          )}
          {s.phase === "succession" && (
            <ChoicePanel
              title="Das Amt wird weitergegeben."
              eyebrow="Bürgermeister-Nachfolge"
              description={`${name(s.deadMayorId)} bestimmt einen lebenden Nachfolger. Bei Verzicht bleibt das Amt vakant.`}
              players={getLegalTargets(s, "successor")}
              noneLabel="Amt vakant lassen"
              onSubmit={(target) => send({ type: "SUCCESSOR", target })}
            />
          )}
        </main>
        <aside className="phase-rail">
          <Eyebrow>Die Geschichte</Eyebrow>
          {["Rollen vergeben", "Die Nacht", "Das Erwachen", "Der Dorfrat"].map(
            (text, i) => (
              <div
                className={
                  (i === 1 && s.phase.startsWith("night")) ||
                  (i === 2 && s.phase === "resolution") ||
                  (i === 3 &&
                    ["dayDiscussion", "dayVote", "mayorDecision"].includes(
                      s.phase,
                    ))
                    ? "active"
                    : ""
                }
                key={text}
              >
                <span>{String(i + 1).padStart(2, "0")}</span>
                {text}
              </div>
            ),
          )}
          <div className="rail-note">
            <Moon size={24} />
            <p>
              Vertraue deinem Gefühl.
              <br />
              Aber nicht jedem Gesicht.
            </p>
          </div>
        </aside>
      </div>
      <footer className="game-footer">
        <span>
          {phaseLabel} · Runde {s.round || 1}
        </span>
        <button
          className="text-button"
          disabled={!s.undoHistory.length}
          onClick={() =>
            ask(
              "Letzte Entscheidung rückgängig?",
              "Der vorherige Zustand wird vollständig wiederhergestellt. Die Anzeige wird korrigiert; bereits erfahrene Informationen bleiben bekannt.",
              { type: "UNDO" },
            )
          }
        >
          <Undo2 size={16} />
          Rückgängig
        </button>
      </footer>
      {confirm && (
        <Dialog title={confirm.title} onClose={() => setConfirm(null)}>
          <p>{confirm.text}</p>
          <button
            className="primary"
            onClick={() => {
              if (send(confirm.action)) setConfirm(null);
            }}
          >
            Verbindlich bestätigen
          </button>
        </Dialog>
      )}
      {menu && (
        <Dialog title="Moderator-Menü" onClose={() => setMenu(false)}>
          <div className="menu-list">
            <button
              onClick={() => {
                downloadFile(
                  JSON.stringify(s, null, 2),
                  "nachtrat-privater-spielstand.json",
                );
              }}
            >
              <Download size={18} />
              Privaten Spielstand exportieren
            </button>
            <p className="small warning">
              Der Export enthält alle Rollen, Beziehungen und den lokalen PIN.
              Nur privat aufbewahren.
            </p>
            <button
              onClick={() => {
                setMenu(false);
                onHome();
              }}
            >
              <RefreshCw size={18} />
              Zur Startseite · Spielstand behalten
            </button>
            <button
              disabled={!["dayDiscussion", "nightIntro"].includes(s.phase)}
              onClick={() => {
                setMenu(false);
                setCorrection(true);
              }}
            >
              <ShieldCheck size={18} />
              Zustand korrigieren
            </button>
            <p className="small muted">
              Korrekturen sind an sicheren Phasengrenzen vor der Nacht und in
              der Diskussion möglich.
            </p>
            <button
              onClick={() => {
                setMenu(false);
                setAbort(true);
              }}
            >
              <Flag size={18} />
              Partie manuell abbrechen
            </button>
            <button
              aria-pressed={readAloud}
              onClick={() => {
                localStorage.setItem(AUTO_READ_KEY, readAloud ? "off" : "on");
                setReadAloud(!readAloud);
              }}
            >
              <Volume2 size={18} />
              Nachtaufrufe automatisch vorlesen: {readAloud ? "an" : "aus"}
            </button>
            <VoicePicker />
            <button
              onClick={() => {
                if ("speechSynthesis" in window) speechSynthesis.cancel();
              }}
            >
              <VolumeX size={18} />
              Vorleseton stoppen
            </button>
            <button
              className="danger-text"
              onClick={() => {
                setMenu(false);
                onDelete();
              }}
            >
              <Trash2 size={18} />
              Lokale Daten löschen
            </button>
          </div>
        </Dialog>
      )}
      {(correction || abort) && (
        <Dialog
          title={abort ? "Partie abbrechen" : "Zustand korrigieren"}
          onClose={() => {
            setCorrection(false);
            setAbort(false);
          }}
        >
          {correction && (
            <TargetPicker
              players={alive(s)}
              value={target}
              onChange={setTarget}
              label="Person entfernen"
              allowNone={false}
            />
          )}
          <label>
            Begründung
            <textarea
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
            />
          </label>
          <p className="warning">
            {abort
              ? "Dies ist ein manueller Abbruch, kein automatisch ermittelter Sieg."
              : "Liebestod und Jägerschuss folgen normal. Ein Jester gewinnt durch diese Korrektur nicht."}
          </p>
          <button
            className="danger"
            disabled={!reason.trim() || (correction && !target)}
            onClick={() => {
              if (
                send(
                  abort
                    ? { type: "ABORT", reason }
                    : { type: "CORRECT", reason, target },
                )
              ) {
                setCorrection(false);
                setAbort(false);
              }
            }}
          >
            Verbindlich bestätigen
          </button>
        </Dialog>
      )}
    </div>
  );
}
/** Wer in dieser Auflösung ausgeschieden ist, wie es öffentlich angesagt wird. */
function deathList(s: GameState) {
  return (
    s
      .resolution!.deaths.map((id) => {
        const p = s.players.find((x) => x.id === id)!;
        return `${p.name}${s.config.revealRoleOnDeath ? ` (${roleInfo[p.role].name})` : ""}`;
      })
      .join(", ") || "Niemand ist ausgeschieden."
  );
}
function MorningNews({ s }: { s: GameState }) {
  const raven = s.ravenMark
    ? s.players.find((p) => p.id === s.ravenMark)?.name
    : null;
  if (!s.bearGrowl && !raven) return null;
  return (
    <div className="morning-news">
      {s.bearGrowl && (
        <p>
          <PawPrint size={18} /> Der Bär brummt! Neben dem Bärenführer sitzt ein
          Werwolf.
        </p>
      )}
      {raven && (
        <p>
          <Bird size={18} /> Der Rabe hat {raven} markiert: 2 Zusatzstimmen in
          der ersten Runde der nächsten Abstimmung.
        </p>
      )}
    </div>
  );
}
function HunterChoice({
  s,
  send,
}: {
  s: GameState;
  send: (a: Action) => boolean;
}) {
  const id = s.resolution!.hunters[0];
  return (
    <ChoicePanel
      title={`${s.players.find((p) => p.id === id)!.name} entscheidet.`}
      description={`${s.players.find((p) => p.id === id)!.role === "actor" ? "Der Gaukler spielt heute den Jäger. Er" : "Der Jäger"} darf einmal auf eine noch lebende Person schießen oder verzichten. Danach werden weitere Todesfolgen aufgelöst.`}
      players={getLegalTargets(s, "hunter", id)}
      noneLabel="Auf den Schuss verzichten"
      onSubmit={(target) => send({ type: "HUNTER", target })}
    />
  );
}
function ChoicePanel({
  title,
  eyebrow,
  description,
  players,
  noneLabel,
  onSubmit,
}: {
  title: string;
  eyebrow?: string;
  description: string;
  players: Player[];
  noneLabel: string;
  onSubmit: (id: string | null) => boolean;
}) {
  const [target, setTarget] = useState("");
  return (
    <>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2>{title}</h2>
      <p>{description}</p>
      <TargetPicker
        players={players}
        value={target}
        onChange={setTarget}
        noneLabel={noneLabel}
      />
      <ConfirmButton
        disabled={!target}
        onClick={() => onSubmit(target === "none" ? null : target)}
      >
        Bestätigen
      </ConfirmButton>
    </>
  );
}
function VotePanel({
  s,
  send,
}: {
  s: GameState;
  send: (a: Action) => boolean;
}) {
  const [mode, setMode] = useState<"count" | "each">("count");
  const [ballots, setBallots] = useState<Record<string, string>>({});
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [mayorChoice, setMayorChoice] = useState("");
  const v = s.vote!;
  const mayor = v.kind === "mayor";
  const name = (id: string | null) =>
    s.players.find((p) => p.id === id)?.name ?? "niemand";
  const eligible = voters(s);
  const candidates = alive(s).filter((p) => v.candidates.includes(p.id));
  const double =
    !mayor &&
    s.config.mayorEnabled &&
    s.config.mayorVote === "double" &&
    !!s.mayorId;
  const raven =
    !mayor && !v.runoff && s.ravenMark && v.candidates.includes(s.ravenMark)
      ? s.ravenMark
      : null;
  const counted = Object.values(counts).reduce((a, b) => a + b, 0);
  const complete =
    mode === "each"
      ? eligible.every((p) => ballots[p.id])
      : counted <= eligible.length;
  const totals: Record<string, number> = {};
  if (mode === "each") {
    for (const id of Object.values(ballots))
      if (id && id !== "none") totals[id] = (totals[id] ?? 0) + 1;
    const own = s.mayorId ? ballots[s.mayorId] : "";
    if (double && own && own !== "none") totals[own] += 1;
  } else {
    Object.assign(totals, counts);
    if (double && mayorChoice)
      totals[mayorChoice] = (totals[mayorChoice] ?? 0) + 1;
  }
  if (raven) totals[raven] = (totals[raven] ?? 0) + 2;
  const max = Math.max(0, ...Object.values(totals));
  const leaders = Object.keys(totals).filter((id) => totals[id] === max);
  const bump = (id: string, d: number) =>
    setCounts({ ...counts, [id]: Math.max(0, (counts[id] ?? 0) + d) });
  const goat = alive(s).find((p) => p.role === "scapegoat");
  const outcome = !max
    ? "Niemand hat Stimmen. Es scheidet niemand aus."
    : leaders.length === 1
      ? mayor
        ? `${name(leaders[0])} wird Bürgermeister.`
        : `${name(leaders[0])} hat die meisten Stimmen.`
      : `Gleichstand: ${leaders.map(name).join(", ")}. ${
          !mayor && goat
            ? `Der Sündenbock ${goat.name} scheidet aus.`
            : !mayor && s.mayorId && !double
              ? `${name(s.mayorId)} entscheidet als Bürgermeister.`
              : v.runoff
                ? mayor
                  ? "Das Amt bleibt vakant."
                  : "Niemand scheidet aus."
                : "Es folgt eine Stichwahl."
        }`;
  const submit = () =>
    mode === "each"
      ? send({
          type: "SUBMIT_VOTES",
          ballots: Object.fromEntries(
            Object.entries(ballots).map(([k, x]) => [
              k,
              x === "none" ? null : x,
            ]),
          ),
        })
      : send({
          type: "SUBMIT_COUNTS",
          counts,
          mayorChoice: double ? mayorChoice || null : null,
        });
  return (
    <>
      <Eyebrow>
        {v.runoff
          ? "Stichwahl"
          : mayor
            ? "Ein Amt für das Dorf"
            : `Tag ${dayNumber(s)} · ${s.dayVotes > 1 ? "Zweite Abstimmung" : "Eine Stimme pro Person"}`}
      </Eyebrow>
      <h1>{mayor ? "Wer führt euren Dorfrat?" : "Das Dorf hat die Wahl."}</h1>
      <p className="lead">
        {mayor
          ? "Jeder hat eine Stimme. Selbstwahl und Partnerwahl sind erlaubt."
          : "Alle zeigen gleichzeitig auf eine Person oder enthalten sich."}
        {v.runoff
          ? " In dieser einzigen Stichwahl sind nur die führenden Kandidaten wählbar."
          : ""}
      </p>
      <div className="segmented" role="group" aria-label="Stimmen erfassen">
        <button
          aria-pressed={mode === "count"}
          onClick={() => setMode("count")}
        >
          Hände zählen
        </button>
        <button aria-pressed={mode === "each"} onClick={() => setMode("each")}>
          Einzeln erfassen
        </button>
      </div>
      {(raven || double || s.idiotRevealed) && (
        <div className="vote-notes">
          {raven && (
            <p className="notice">
              <Info size={17} />
              {name(raven)} hat vom Raben 2 Zusatzstimmen. Sie werden
              automatisch addiert.
            </p>
          )}
          {double && (
            <p className="notice">
              <Crown size={17} />
              Die Stimme von {name(s.mayorId)} zählt doppelt. Die Hand normal
              mitzählen und unten die Zusatzstimme wählen.
            </p>
          )}
          {s.idiotRevealed &&
            alive(s).some((p) => p.id === s.idiotRevealed) && (
              <p className="notice">
                <Info size={17} />
                {name(s.idiotRevealed)} ist als Dorfdepp enttarnt und stimmt
                nicht mit ab.
              </p>
            )}
        </div>
      )}
      <section className="action-panel">
        {mode === "count" ? (
          <>
            <div className="tally-grid">
              {candidates.map((p) => (
                <div className="tally-card" key={p.id}>
                  <button
                    className="tally-main"
                    aria-label={`Stimme für ${p.name} zählen`}
                    onClick={() => bump(p.id, 1)}
                  >
                    <span>{p.name}</span>
                    <strong>{counts[p.id] ?? 0}</strong>
                    {(totals[p.id] ?? 0) !== (counts[p.id] ?? 0) && (
                      <small>gesamt {totals[p.id] ?? 0}</small>
                    )}
                  </button>
                  <button
                    className="tally-minus"
                    aria-label={`Eine Stimme für ${p.name} abziehen`}
                    disabled={!counts[p.id]}
                    onClick={() => bump(p.id, -1)}
                  >
                    <Minus size={16} />
                  </button>
                </div>
              ))}
            </div>
            {double && (
              <TargetPicker
                label={`Zusatzstimme von ${name(s.mayorId)} geht an …`}
                players={getLegalTargets(s, "day", s.mayorId!, v.candidates)}
                value={mayorChoice}
                onChange={setMayorChoice}
                noneLabel="Enthaltung"
              />
            )}
          </>
        ) : (
          <div className="vote-grid">
            {eligible.map((p) => (
              <label className="vote-row" key={p.id}>
                <span>
                  <span className="seat">
                    {String(p.seat + 1).padStart(2, "0")}
                  </span>
                  {p.name}
                </span>
                <select
                  aria-label={`Stimme von ${p.name}`}
                  value={ballots[p.id] ?? ""}
                  onChange={(e) =>
                    setBallots({ ...ballots, [p.id]: e.target.value })
                  }
                >
                  <option value="">Stimme erfassen …</option>
                  {getLegalTargets(
                    s,
                    mayor ? "mayor" : "day",
                    p.id,
                    v.candidates,
                  ).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                  <option value="none">Enthaltung</option>
                </select>
              </label>
            ))}
          </div>
        )}
        <div className="action-footer">
          <div className="step-summary" aria-live="polite">
            {complete ? outcome : null}
            <small className={counted > eligible.length ? "error" : "muted"}>
              {mode === "count"
                ? counted > eligible.length
                  ? `${counted} Stimmen, aber nur ${eligible.length} Personen dürfen abstimmen.`
                  : counted
                    ? `${counted} von ${eligible.length} Stimmen gezählt · Rest enthält sich`
                    : "Tippe pro Hand einmal auf die Person. Ist es eindeutig, reicht ein Tipp."
                : `${Object.keys(ballots).filter((id) => ballots[id]).length} / ${eligible.length} Stimmen erfasst`}
            </small>
          </div>
          <ConfirmButton disabled={!complete} onClick={submit}>
            {max ? "Auswerten" : "Ohne Stimmen weiter"}
          </ConfirmButton>
        </div>
      </section>
    </>
  );
}
export function ResultScreen({
  s,
  onRematch,
  onNew,
  onHome,
}: {
  s: GameState;
  onRematch: () => void;
  onNew: () => void;
  onHome: () => void;
}) {
  const r = s.result!;
  const titles = {
    village: "Das Dorf sieht den Morgen.",
    wolves: "Die Nacht gehört den Wölfen.",
    lovers: "Zwei Herzen. Ein Sieg.",
    jester: "Der letzte Lacher gehört dir.",
    white: "Der Weiße Werwolf steht allein.",
    piper: "Alle tanzen nach seiner Flöte.",
    angel: "Der Engel hat bekommen, was er wollte.",
    draw: "Niemand gewinnt diese Nacht.",
    aborted: "Diese Geschichte endet hier.",
  };
  return (
    <div className="result-shell">
      <header className="topbar">
        <Brand />
        <button className="text-button" onClick={onHome}>
          Zur Startseite
        </button>
      </header>
      <main className="result-main">
        <span className="result-emblem">
          <Moon size={48} />
        </span>
        <Eyebrow>
          Das letzte Kapitel · {s.round} {s.round === 1 ? "Nacht" : "Nächte"}
        </Eyebrow>
        <h1>{titles[r.kind]}</h1>
        <p className="lead">{r.reason}</p>
        {r.winners.length > 0 && (
          <div className="winner-names">
            {s.players
              .filter((p) => r.winners.includes(p.id))
              .map((p) => p.name)
              .join(" · ")}
          </div>
        )}
        <div className="button-row center">
          <button className="primary" onClick={onRematch}>
            <RefreshCw size={18} />
            Sofort nochmal, alles gleich
          </button>
          <button className="secondary" onClick={onNew}>
            Gleiche Namen, Rollen anpassen
          </button>
          <button
            className="text-button"
            onClick={() =>
              downloadFile(
                JSON.stringify(s, null, 2),
                "nachtrat-ergebnis-privat.json",
              )
            }
          >
            Partie exportieren
          </button>
        </div>
        <section className="panel result-roles">
          <h2>Jetzt darf alles ans Licht.</h2>
          <div className="result-grid">
            {s.players.map((p) => (
              <div key={p.id}>
                <RoleIcon role={p.role} />
                <div>
                  <strong>
                    {p.name}
                    {s.lovers?.includes(p.id) && <Heart size={14} />}
                  </strong>
                  <span>
                    {roleInfo[p.role].name} ·{" "}
                    {teamOf(s, p) === "lovers"
                      ? "Paar-Team"
                      : s.converted.includes(p.id)
                        ? "zum Wolf geworden"
                        : roleInfo[p.role].team}
                  </span>
                  {p.initialRole !== p.role && (
                    <small>Als Dieb gestartet</small>
                  )}
                </div>
                {r.winners.includes(p.id) && (
                  <Crown className="gold" size={20} />
                )}
              </div>
            ))}
          </div>
          <p>
            Ausgelassene Rolle:{" "}
            {s.omittedRole ? roleInfo[s.omittedRole].name : "keine"}. Reserve:{" "}
            {s.reserveCards.length
              ? s.reserveCards.map((r) => roleInfo[r].name).join(", ")
              : "keine"}
            .
          </p>
          {s.lovers && (
            <p>
              Verliebt:{" "}
              {s.lovers
                .map((id) => s.players.find((p) => p.id === id)!.name)
                .join(" & ")}
              .
            </p>
          )}
          <details>
            <summary>Der Verlauf eurer Geschichte</summary>
            <ol>
              {s.eventLog.map((e, i) => (
                <li key={i}>
                  Runde {e.round}: {e.text}
                </li>
              ))}
            </ol>
          </details>
        </section>
      </main>
    </div>
  );
}
