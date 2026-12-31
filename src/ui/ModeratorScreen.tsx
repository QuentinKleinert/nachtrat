import { useLayoutEffect, useRef, useState } from "react";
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
  getNightSchedule,
  isWolf,
  pairTeam,
  teamOf,
  voters,
} from "../game/rules";
import { getLegalTargets, victoryTitles } from "../laptop/game";
import {
  sleepCall,
  deathGroups,
  nightGuide,
  privateNotices,
} from "../laptop/moderation";
import { ReadAloud, PrivateLabel } from "./Cues";
import { Recipients } from "./Recipients";
import { hasBonusBite } from "../game/rules";
import { startsWithDay, thiefSteals } from "../game/setup";
import { useDraft } from "./Drafts";
import { canJudge } from "../game/reducer";
import { roleInfo, nightNames, seerModes } from "../content/roles";
import { Brand, Eyebrow, RoleIcon, Dialog } from "./common";
import { NightStepPanel } from "./NightStep";
import { BackButton, ConfirmButton, TargetPicker } from "./Pick";
import type { PrivateMessage } from "./PrivateScreen";
import { TimerDisplay } from "./PublicScreen";
import { downloadFile } from "../storage/store";
import { readQuick, saveQuick } from "../storage/prefs";
export type ShowPrivate = (message: PrivateMessage) => void;
export function ModeratorScreen({
  s,
  send,
  onPublic,
  onHome,
  onDelete,
  showPrivate,
  missed,
}: {
  s: GameState;
  send: (a: Action) => boolean;
  onPublic: () => void;
  onHome: () => void;
  onDelete: () => void;
  showPrivate: ShowPrivate;
  /** Ergebniskarte, die ein Fensterwechsel verdeckt hat, bevor sie zu war. */
  missed: PrivateMessage | null;
}) {
  const [quick, setQuick] = useState(readQuick);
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
  const name = (id: string | null) =>
    s.players.find((p) => p.id === id)?.name ?? "Niemand";
  const ask = (title: string, text: string, action: Action) =>
    setConfirm({ title, text, action });
  const inNight = (step: NightStep) =>
    getNightSchedule(s).some((x) => x.step === step);
  const active =
    s.phase === "night"
      ? nightGuide(s).actors.map((p) => p.id)
      : s.phase === "resolution" && s.resolution?.announced
        ? s.resolution.hunters.slice(0, 1)
        : s.phase === "succession"
          ? [s.deadMayorId]
          : s.phase === "mayorDecision"
            ? [s.mayorId]
            : [];
  const roster = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const list = roster.current;
    const person = list?.querySelector<HTMLElement>(".acting");
    if (list && person && list.scrollHeight > list.clientHeight) {
      const row = person.getBoundingClientRect();
      const bounds = list.getBoundingClientRect();
      if (row.top < bounds.top || row.bottom > bounds.bottom)
        list.scrollTop += row.top - bounds.top - list.clientHeight / 2;
    }
  }, [s]);
  const quickToggle = (
    <label className="toggle-row">
      <span>
        Schnellwahl
        <small>
          Ein Tipp auf den Namen genügt bei Rudel, Leibwächter, Rabe und Wildem
          Kind. „Zurück“ korrigiert.
        </small>
      </span>
      <input
        type="checkbox"
        checked={quick}
        onChange={(e) => {
          setQuick(e.target.checked);
          saveQuick(e.target.checked);
        }}
      />
    </label>
  );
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
        <aside className="roster" ref={roster} aria-label="Private Sitzordnung">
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
                className={`roster-person ${p.alive ? "" : "dead"} ${active.includes(p.id) ? "acting" : ""}`}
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
                {s.omittedRoles.map((r) => roleInfo[r].name).join(", ") ||
                  "keine Rolle"}
              </b>
            </span>
          </div>
        </aside>
        <main
          className={`game-main ${s.phase === "night" ? "night-main" : ""} ${["dayVote", "mayorElection"].includes(s.phase) ? "vote-main" : ""}`}
          key={`${s.phase}-${s.nightStep}-${s.vote?.runoff}-${s.resolution?.hunters[0] ?? ""}`}
        >
          {missed && (
            <button
              className="secondary repeat-card"
              onClick={() => showPrivate(missed)}
            >
              <Eye size={17} />
              Ergebnis erneut zeigen · {missed.title}
            </button>
          )}
          {s.phase === "night" && (
            <NightStepPanel
              s={s}
              send={send}
              showPrivate={showPrivate}
              quick={quick}
            />
          )}
          {s.phase === "nightIntro" && (
            <>
              <Eyebrow>
                {s.prelude
                  ? "Vor dem ersten Tag"
                  : `Bereit für Nacht ${s.round + 1}`}
              </Eyebrow>
              <div className="phase-heading">
                <span className="phase-icon">
                  <Moon size={29} />
                </span>
                <h1>
                  {s.prelude
                    ? "Zuerst kommt der Dieb."
                    : canJudge(s)
                      ? "Vor der nächsten Nacht."
                      : "Die Nacht beginnt."}
                </h1>
              </div>
              {canJudge(s) && (
                <div className="notice judge-offer">
                  <Gavel size={20} />
                  <div>
                    <strong>
                      Hat{" "}
                      {
                        s.players.find((p) => p.alive && p.role === "judge")!
                          .name
                      }{" "}
                      das Richterzeichen gegeben?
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
              {s.config.mayorEnabled && !s.mayorId && !s.prelude && (
                <button
                  className="secondary"
                  onClick={() => send({ type: "ELECT_MAYOR" })}
                >
                  <Crown size={17} />
                  Bürgermeister erneut wählen
                </button>
              )}
              <ReadAloud
                label={canJudge(s) ? "Nur ohne Zeichen vorlesen" : "Vorlesen"}
              >
                {s.round === 0 &&
                  "Zeigt nachts lautlos auf euer Ziel. Wer ausgeschieden ist, bleibt still und gibt keine Zeichen. "}
                Das Dorf schläft ein. Alle schließen die Augen.
              </ReadAloud>
              <section className="action-panel intro-task">
                {s.round === 0 && (
                  <p>
                    <PrivateLabel /> Lies nur die blauen Texte vor. Rufe jede
                    Rolle auf, auch wenn sie schon ausgeschieden ist: So merkt
                    niemand, wer fehlt.
                  </p>
                )}
                {s.round === 0 && quickToggle}
                <details>
                  <summary>Hausregeln nachsehen</summary>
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
                </details>
                <div className="action-footer">
                  <span />
                  <button
                    className="primary"
                    onClick={() => send({ type: "BEGIN_NIGHT" })}
                  >
                    {s.prelude
                      ? "Alle Augen sind zu"
                      : `Nacht ${s.round + 1} beginnen`}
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
              <ReadAloud>
                {sleepCall(getNightSchedule(s).at(-1)!.step)}
              </ReadAloud>
              <section className="action-panel">
                <div className="review-grid">
                  <div>
                    <span>Wolfsangriff</span>
                    <strong>{name(s.nightDraft.wolfTarget)}</strong>
                  </div>
                  {hasBonusBite(s) && (
                    <div>
                      <span>Zweiter Angriff</span>
                      <strong>{name(s.nightDraft.bonusTarget)}</strong>
                    </div>
                  )}
                  {inNight("guest") && (
                    <div>
                      <span>Nachtgast schläft bei</span>
                      <strong>
                        {s.nightDraft.visitTarget
                          ? name(s.nightDraft.visitTarget)
                          : "sich zu Hause"}
                      </strong>
                    </div>
                  )}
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
                          {!s.potions.heal
                            ? "Verbraucht"
                            : s.nightDraft.heal
                              ? "Eingesetzt"
                              : "Nicht eingesetzt"}
                        </strong>
                      </div>
                      <div>
                        <span>Gifttrank</span>
                        <strong>
                          {s.potions.poison
                            ? name(s.nightDraft.poisonTarget)
                            : "Verbraucht"}
                        </strong>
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
                      <span>
                        {s.nightDraft.wolfTarget === s.nightDraft.guardTarget
                          ? "Infektion durch Schutz verhindert"
                          : "Urwolf infiziert"}
                      </span>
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
                  !s.nightDraft.infect &&
                  s.nightDraft.guardTarget !== s.nightDraft.wolfTarget && (
                    <p className="notice">
                      <Info size={17} />
                      Der Dorfälteste übersteht diesen ersten Angriff still. Er
                      verliert dabei sein Extraleben.
                    </p>
                  )}
                <div className="action-footer">
                  <BackButton
                    disabled={!s.undoHistory.length}
                    onClick={() => send({ type: "UNDO" })}
                  />
                  <p className="step-summary">
                    Stimmt alles? Noch ist niemand gestorben.
                  </p>
                  <ConfirmButton
                    onClick={() => send({ type: "CONFIRM_NIGHT" })}
                  >
                    Morgen auswerten
                  </ConfirmButton>
                </div>
              </section>
            </>
          )}
          {s.phase === "resolution" && (
            <ResolutionPanel
              s={s}
              send={send}
              showPrivate={showPrivate}
              onPublic={onPublic}
            />
          )}
          {s.phase === "dayDiscussion" && (
            <>
              <Eyebrow>Tag {dayNumber(s)} · Der Dorfrat</Eyebrow>
              <div className="phase-heading">
                <span className="phase-icon">
                  <Sun size={30} />
                </span>
                <h1>Die Wahrheit sitzt mit am Tisch.</h1>
              </div>
              <ReadAloud>
                {eyesOpen(s) && "Alle öffnen wieder die Augen. "}
                {s.mayorId
                  ? `${name(s.mayorId)} führt als Bürgermeister durch das Gespräch.`
                  : "Das Dorf berät sich. Lasst alle zu Wort kommen."}
              </ReadAloud>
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
                  <span>{voters(s).length} Stimmberechtigte</span>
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
              call={`${name(s.mayorId)}, triff den Stichentscheid oder verzichte.`}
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
              description={`${name(s.deadMayorId)} darf das Amt noch weitergeben, auch nach dem Ausscheiden.`}
              call={`${name(s.deadMayorId)}, wer übernimmt dein Amt? Du darfst auch verzichten.`}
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
            <p>
              Blau liest du laut vor.
              <br />
              Alles andere ist nur für dich.
            </p>
          </div>
        </aside>
      </div>
      <footer className="game-footer">
        <span>
          {phaseLabel} · Runde {s.round || 1}
        </span>
        {/* Nachts steht „Zurück“ direkt neben „Bestätigen“. */}
        {s.phase !== "night" && s.phase !== "nightReview" && (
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
        )}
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
            {quickToggle}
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
function deathList(s: GameState, deaths: string[]) {
  return (
    deaths
      .map((id) => {
        const p = s.players.find((x) => x.id === id)!;
        return `${p.name}${s.config.revealRoleOnDeath ? ` (${roleInfo[p.role].name})` : ""}`;
      })
      .join(", ") || "Niemand ist ausgeschieden."
  );
}
function ResolutionPanel({
  s,
  send,
  showPrivate,
  onPublic,
}: {
  s: GameState;
  send: (a: Action) => boolean;
  showPrivate: ShowPrivate;
  onPublic: () => void;
}) {
  const res = s.resolution!;
  const morning = res.source === "night" && !res.announced;
  const [informed] = useDraft("informed", []);
  const notices = privateNotices(s);
  const pending = notices.filter(({ person }) => !informed.includes(person.id));
  const { previous, fresh } = deathGroups(s);
  const spared = s.players.find((p) => p.id === res.spared);
  const sinceShot = res.announced && fresh.length > 0;
  const title = pending.length
    ? morning
      ? "Das Dorf schläft noch."
      : "Kurze Pause für das Dorf."
    : !res.announced
      ? morning
        ? "Ein neuer Morgen."
        : res.source === "day"
          ? "Das Dorf hat entschieden."
          : "Der Spielstand wurde korrigiert."
      : res.hunters.length
        ? "Ein letzter Schuss."
        : sinceShot
          ? "Nach dem Schuss."
          : "Alle Folgen sind geklärt.";
  return (
    <>
      <Eyebrow>
        {pending.length
          ? "Zuerst privat informieren"
          : morning
            ? "Das Dorf erwacht"
            : res.announced
              ? "Todesfolgen"
              : "Die Entscheidung steht"}
      </Eyebrow>
      <h1>{title}</h1>
      <section className="action-panel resolution-panel">
        {!!notices.length && (
          <details
            className="conversion-notices"
            key={pending.length ? "open" : "done"}
            open={pending.length > 0}
          >
            <summary>
              <PrivateLabel /> ·{" "}
              {pending.length ? "Einzeln informieren" : "Alle informiert"}
            </summary>
            {pending.length > 0 && (
              <p>
                {morning
                  ? "Lass alle Augen geschlossen. Tippe jede Person einzeln an und zeige ihr nur ihre Karte. Danach schließt sie die Augen wieder."
                  : "Bitte alle kurz, die Augen zu schließen. Informiere jede Person einzeln und unauffällig. Erst danach schauen alle wieder auf."}
              </p>
            )}
            <Recipients
              showPrivate={showPrivate}
              notices={notices.map(({ person, kind }) => ({
                person,
                text:
                  kind === "wolf"
                    ? `${person.name} gehört ab jetzt heimlich zum Rudel.`
                    : `${person.name} erfährt das aktuelle Paarziel.`,
                button:
                  kind === "wolf"
                    ? `Privat zeigen · ${person.name}`
                    : `Paarziel für ${person.name}`,
                icon: kind === "wolf" ? <Eye size={16} /> : <Heart size={16} />,
                message: noticeCard(s, person, kind),
              }))}
            />
            {pending.length > 0 && (
              <p role="status">
                Noch offen · {pending.map((n) => n.person.name).join(", ")}
              </p>
            )}
          </details>
        )}
        {!pending.length && (
          <>
            {!res.announced ? (
              <>
                <ReadAloud label="Öffentliche Ansage">
                  {morning && <p>Das Dorf erwacht. Öffnet die Augen.</p>}
                  <p>
                    {spared
                      ? `${spared.name} ist der Dorfdepp! ${spared.name} bleibt am Leben, darf aber nicht mehr abstimmen.`
                      : fresh.length
                        ? `Ausgeschieden: ${deathList(s, fresh)}.`
                        : "Niemand ist ausgeschieden."}
                  </p>
                  {morning && <MorningNews s={s} />}
                </ReadAloud>
                <p className="small muted">
                  Verrate nicht, woran jemand gestorben ist.
                </p>
                <div className="button-row">
                  <button className="secondary" onClick={onPublic}>
                    <Eye size={16} /> Öffentlich zeigen
                  </button>
                  <ConfirmButton onClick={() => send({ type: "ANNOUNCE" })}>
                    Ansage erfolgt
                  </ConfirmButton>
                </div>
              </>
            ) : (
              <>
                {sinceShot && (
                  <ReadAloud label="Nur neu Ausgeschiedene vorlesen">
                    Neu ausgeschieden: {deathList(s, fresh)}.
                  </ReadAloud>
                )}
                {previous.length > 0 && (
                  <p className="small muted">
                    Schon angesagt · {deathList(s, previous)}
                  </p>
                )}
                {res.hunters.length ? (
                  <HunterChoice s={s} send={send} />
                ) : (
                  <>
                    {!sinceShot && (
                      <p>
                        Niemand ist zusätzlich ausgeschieden. Keine weitere
                        Ansage nötig.
                      </p>
                    )}
                    <ConfirmButton
                      onClick={() => send({ type: "FINISH_RESOLUTION" })}
                    >
                      Weiter
                    </ConfirmButton>
                  </>
                )}
              </>
            )}
          </>
        )}
      </section>
    </>
  );
}

function noticeCard(
  s: GameState,
  p: Player,
  kind: "wolf" | "partner",
): PrivateMessage {
  if (kind === "partner")
    return {
      title: "Für " + p.name,
      lead: "Euer Liebespaar",
      big: "Euer Ziel",
      text: pairTeam(s)
        ? "Ihr gewinnt nur noch zu zweit als letzte Überlebende."
        : "Ihr gehört jetzt beide zu den Wölfen und gewinnt mit dem Rudel.",
    };
  const ability =
    p.role === "piper"
      ? "Du verzauberst niemanden mehr."
      : p.role === "jester" || p.role === "angel"
        ? "Dein bisheriges Soloziel entfällt."
        : p.role === "wildChild" || p.role === "villager"
          ? ""
          : "Du behältst deine bisherige Fähigkeit.";
  const goal =
    teamOf(s, p) === "lovers"
      ? "Du gewinnst nur mit deinem Partner, wenn ihr die letzten beiden Überlebenden seid."
      : "Du gewinnst ab jetzt mit dem Rudel.";
  return {
    title: "Für " + p.name,
    lead: "Du bist jetzt",
    big: "Werwolf",
    icon: "werewolf",
    text: ["Ab der nächsten Nacht erwachst du mit dem Rudel.", ability, goal]
      .filter(Boolean)
      .join(" "),
  };
}
function MorningNews({ s }: { s: GameState }) {
  const raven = s.ravenMark
    ? alive(s).find((p) => p.id === s.ravenMark)?.name
    : null;
  if (!s.bearGrowl && !raven) return null;
  return (
    <div className="morning-news">
      {s.bearGrowl && (
        <p>
          <PawPrint size={18} /> Der Bär hat gebrummt.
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
  const hunter = s.players.find((p) => p.id === id)!;
  return (
    <ChoicePanel
      title={`${hunter.name} entscheidet.`}
      call={`${hunter.name}, auf wen möchtest du schießen? Du darfst auch verzichten.`}
      description={`${hunter.role === "actor" ? "Der Gaukler spielt heute den Jäger. Er" : "Der Jäger"} darf auch nach dem Ausscheiden noch einmal schießen.`}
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
  call,
  players,
  noneLabel,
  onSubmit,
}: {
  title: string;
  eyebrow?: string;
  description: string;
  call: string;
  players: Player[];
  noneLabel: string;
  onSubmit: (id: string | null) => boolean;
}) {
  const [target, setTarget] = useDraft("target", "");
  return (
    <>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2>{title}</h2>
      <ReadAloud>{call}</ReadAloud>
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
  const [mode, setMode] = useDraft("mode", "count");
  const [ballots, setBallots] = useDraft("ballots", {});
  const [counts, setCounts] = useDraft("counts", {});
  const [mayorChoice, setMayorChoice] = useDraft("mayorChoice", "");
  const extra = mayorChoice && mayorChoice !== "none" ? mayorChoice : null;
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
  /** Beim Händezählen prüft das nur der Moderator, sonst fehlt der Partner. */
  const couple =
    mode === "count" &&
    !mayor &&
    s.lovers?.every((id) => eligible.some((p) => p.id === id))
      ? s.lovers
      : null;
  const counted = Object.values(counts).reduce((a, b) => a + b, 0);
  const missingMayor = double && !mayorChoice;
  const invalidMayor = double && !!extra && !counts[extra];
  const tooMany =
    counted > eligible.length - (double && mayorChoice === "none" ? 1 : 0);
  const complete =
    mode === "each"
      ? eligible.every((p) => ballots[p.id])
      : !tooMany && !missingMayor && !invalidMayor;
  const totals: Record<string, number> = {};
  if (mode === "each") {
    for (const id of Object.values(ballots))
      if (id && id !== "none") totals[id] = (totals[id] ?? 0) + 1;
    const own = s.mayorId ? ballots[s.mayorId] : "";
    if (double && own && own !== "none") totals[own] += 1;
  } else {
    Object.assign(totals, counts);
    if (double && extra && !invalidMayor)
      totals[extra] = (totals[extra] ?? 0) + 1;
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
          mayorChoice: double ? extra : null,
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
      <div className="vote-head">
        <h1>{mayor ? "Wer führt euren Dorfrat?" : "Das Dorf hat die Wahl."}</h1>
        <div className="segmented" role="group" aria-label="Stimmen erfassen">
          <button
            aria-pressed={mode === "count"}
            onClick={() => setMode("count")}
          >
            Hände zählen
          </button>
          <button
            aria-pressed={mode === "each"}
            onClick={() => setMode("each")}
          >
            Einzeln erfassen
          </button>
        </div>
      </div>
      <ReadAloud>
        {eyesOpen(s) && !v.runoff && "Alle öffnen wieder die Augen. "}
        {mayor
          ? "Wählt euren Bürgermeister. Ihr dürft euch selbst oder euren Partner wählen."
          : "Zeigt gleichzeitig auf eine andere Person oder enthaltet euch."}
        {v.runoff
          ? " In dieser einzigen Stichwahl sind nur die führenden Kandidaten wählbar."
          : ""}
      </ReadAloud>
      {(raven || double || s.idiotRevealed || couple) && (
        <div className="vote-notes">
          {couple && (
            <p className="notice">
              <Info size={17} /> {couple.map(name).join(" und ")} sind verliebt
              und dürfen nicht gegeneinander stimmen.
            </p>
          )}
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
              Die Stimme von {name(s.mayorId)} zählt doppelt.{" "}
              {mode === "each"
                ? "Die zweite Stimme wird automatisch gezählt."
                : "Jede Hand einmal zählen. Unten das gleiche Ziel oder Enthaltung auswählen."}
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
                    <span>
                      {p.name}
                      {(totals[p.id] ?? 0) !== (counts[p.id] ?? 0) && (
                        <small>gesamt {totals[p.id] ?? 0}</small>
                      )}
                    </span>
                    <strong>{counts[p.id] ?? 0}</strong>
                  </button>
                  <button
                    className="tally-minus"
                    aria-label={`Eine Stimme für ${p.name} abziehen`}
                    disabled={!counts[p.id]}
                    onClick={() => bump(p.id, -1)}
                  >
                    <Minus size={18} />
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
                <span>{p.name}</span>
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
            <small
              className={
                mode === "count" && (tooMany || invalidMayor)
                  ? "error"
                  : "muted"
              }
            >
              {mode === "count"
                ? counted > eligible.length
                  ? `${counted} Stimmen, aber nur ${eligible.length} Personen dürfen abstimmen.`
                  : tooMany
                    ? "Bei Enthaltung des Bürgermeisters ist eine Hand weniger möglich."
                    : invalidMayor
                      ? "Zähle die Hand des Bürgermeisters auch beim gewählten Ziel mit."
                      : missingMayor
                        ? "Gib unten die Bürgermeisterstimme oder Enthaltung an."
                        : counted
                          ? `${counted} von ${eligible.length} Händen gezählt · Rest enthält sich`
                          : raven || double
                            ? "Jede Hand einzeln zählen. Zusatzstimmen werden automatisch addiert."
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
  onPublic,
  send,
  onNew,
  onHome,
}: {
  s: GameState;
  onRematch: () => void;
  onPublic: () => void;
  send: (action: Action) => boolean;
  onNew: () => void;
  onHome: () => void;
}) {
  const r = s.result!;
  const [undo, setUndo] = useState(false);
  return (
    <div className="result-shell">
      <header className="topbar">
        <Brand />
        <button className="secondary" onClick={onPublic}>
          <Eye size={16} /> Öffentlich zeigen
        </button>
      </header>
      <main className="result-main">
        <span className="result-emblem">
          <Moon size={48} />
        </span>
        <Eyebrow>
          Das letzte Kapitel · {s.round} {s.round === 1 ? "Nacht" : "Nächte"}
        </Eyebrow>
        <h1>{victoryTitles[r.kind]}</h1>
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
        <div className="button-row center">
          <button className="text-button" onClick={onHome}>
            Zur Startseite
          </button>
          {s.undoHistory.length > 0 && (
            <button className="text-button" onClick={() => setUndo(true)}>
              <Undo2 size={16} /> Spielende rückgängig
            </button>
          )}
        </div>
        {undo && (
          <Dialog
            title="Spielende rückgängig machen?"
            onClose={() => setUndo(false)}
          >
            <p>
              Die letzte Entscheidung wird zurückgenommen. Was andere bereits
              gesehen haben, bleibt ihnen bekannt. Drehe das Gerät zuerst zu
              dir.
            </p>
            <button className="primary" onClick={() => send({ type: "UNDO" })}>
              Verbindlich bestätigen
            </button>
          </Dialog>
        )}
        <details className="panel result-roles">
          <summary>Alle Rollen und den Verlauf aufdecken</summary>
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
                    <small>Ausgeteilt als {roleInfo[p.initialRole].name}</small>
                  )}
                </div>
                {r.winners.includes(p.id) && (
                  <Crown className="gold" size={20} />
                )}
              </div>
            ))}
          </div>
          <p>
            Ausgelassen:{" "}
            {s.omittedRoles.map((r) => roleInfo[r].name).join(", ") || "keine"}.
            Reserve:{" "}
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
        </details>
      </main>
    </div>
  );
}
/** Direkt nach dem Diebstahl vor dem ersten Tag schläft das Dorf noch. */
const eyesOpen = (s: GameState) =>
  s.round === 0 &&
  !s.dayVotes &&
  thiefSteals(s.config) &&
  startsWithDay(s.config) &&
  (s.phase === "mayorElection" || !s.config.mayorEnabled);
