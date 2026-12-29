import { roomKey, seatLabel } from "./seats";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Users,
  Wifi,
  WifiOff,
  LockKeyhole,
  Eye,
  EyeOff,
  Moon,
  Sun,
  Check,
  Pause,
  Play,
  Plus,
  Crown,
  KeyRound,
  RotateCcw,
  Flag,
  ShieldCheck,
  Infinity as Endless,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Brand, Landscape, Eyebrow, Dialog, RoleIcon } from "./ui/common";
import { Lobby } from "./ui/Lobby";
import { ActionForm } from "./ui/ActionForm";
import {
  TurnStatus,
  newsLines,
  narratorEnabled,
  setNarrator,
  useNarrator,
} from "./ui/Cues";
import { VoicePicker } from "./ui/voice";
import { roleInfo } from "./content/roles";
import { post, view, subscribe } from "./client";
import type { View } from "./client";
import type { Choice } from "../server/types";

const phaseNames: Record<string, string> = {
  deal: "Die Rollen werden verteilt",
  nightIntro: "Die Nacht beginnt",
  night: "Das Dorf schläft",
  nightReview: "Vor dem Morgengrauen",
  resolution: "Das Dorf erwacht",
  dayDiscussion: "Zeit für die Wahrheit",
  dayVote: "Das Dorf entscheidet",
  mayorElection: "Wer führt das Dorf?",
  mayorDecision: "Eine Stimme entscheidet",
  succession: "Ein Amt wird weitergegeben",
  gameOver: "Die Geschichte ist erzählt",
};
const taskNames: Record<string, string> = {
  ack: "Deine Rollenkarte",
  thief: "Dieb",
  cupid: "Amor",
  lovers: "Euer Liebespaar",
  seer: "Seherin",
  bodyguard: "Leibwächter",
  werewolf: "Das Wolfsrudel",
  witch: "Hexe",
  raven: "Rabe",
  wildChild: "Wildes Kind",
  sisters: "Die Schwestern",
  fox: "Fuchs",
  urwolf: "Urwolf",
  bigBadWolf: "Großer böser Wolf",
  whiteWolf: "Weißer Werwolf",
  vote: "Deine geheime Stimme",
  hunter: "Dein letzter Schuss",
  mayorDecision: "Deine Entscheidung",
  successor: "Deine Nachfolge",
};
type Confirmation = {
  type: string;
  title: string;
  text: string;
  reason?: boolean;
  payload?: Record<string, unknown>;
};
const SKIPPABLE = [
  "deal",
  "dayVote",
  "mayorElection",
  "resolution",
  "mayorDecision",
  "succession",
];
/** Spiegelt die Serverregel für „Nicht mehr warten“. */
function skippable(v: View) {
  const c = v.public.clock;
  if (!c) return false;
  if (c.paused === "incomplete") return true;
  if (c.paused || c.limit) return false;
  const elapsed = v.serverNow - c.startedAt;
  if (v.public.phase === "night")
    return v.public.settings.mode === "auto" && elapsed >= 30000;
  return (
    SKIPPABLE.includes(v.public.phase) && c.pending === true && elapsed >= 10000
  );
}
export default function App({
  sharedAction,
  sharedLabel,
}: {
  sharedAction: () => void;
  sharedLabel?: string;
}) {
  const [room, setRoom] = useState(() => localStorage.getItem(roomKey()) ?? ""),
    [v, setV] = useState<View | null>(null),
    [error, setError] = useState(""),
    [errorCode, setErrorCode] = useState(""),
    [online, setOnline] = useState(false),
    [busy, setBusy] = useState(false),
    [privateOpen, setPrivateOpen] = useState(false),
    [card, setCard] = useState(false),
    [recovery, setRecovery] = useState(""),
    [confirm, setConfirm] = useState<Confirmation | null>(null),
    [narrator, setNarratorState] = useState(narratorEnabled),
    [narratorDialog, setNarratorDialog] = useState(false);
  const pending = useRef<{ op: string; data: Record<string, unknown> } | null>(
      null,
    ),
    inFlight = useRef(false),
    refreshing = useRef(false),
    latest = useRef<View | null>(null),
    generation = useRef(0);
  const refresh = useCallback(async () => {
    if (!room || refreshing.current) return;
    refreshing.current = true;
    const gen = generation.current;
    try {
      const next = await view(room);
      if (gen !== generation.current) return;
      if (
        latest.current &&
        (next.self.sessionVersion !== latest.current.self.sessionVersion ||
          next.public.gameId !== latest.current.public.gameId)
      ) {
        setPrivateOpen(false);
        setCard(false);
      }
      latest.current = next;
      setV(next);
      setOnline(true);
    } catch (e) {
      setOnline(false);
      const err = e as Error & { status?: number };
      if ([401, 403, 404].includes(err.status ?? 0)) {
        setV(null);
        setPrivateOpen(false);
        setError(err.message);
      }
    } finally {
      refreshing.current = false;
    }
  }, [room]);
  useEffect(() => {
    generation.current++;
    latest.current = null;
    setV(null);
    setPrivateOpen(false);
    if (!room) return;
    void refresh();
    const id = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 2000);
    let cancel: (() => void) | undefined;
    let disposed = false;
    void subscribe(room, () => void refresh())
      .then((fn) => {
        if (disposed) fn();
        else cancel = fn;
      })
      .catch(() => {});
    return () => {
      clearInterval(id);
      disposed = true;
      cancel?.();
    };
  }, [room, refresh]);
  useEffect(() => {
    const hide = () => {
      setPrivateOpen(false);
      setCard(false);
      setRecovery("");
    };
    const visibility = () => {
      if (document.hidden) hide();
      else void refresh();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    window.addEventListener("blur", hide);
    window.addEventListener("popstate", hide);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", hide);
    window.addEventListener("keydown", escape);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("blur", hide);
      window.removeEventListener("popstate", hide);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", hide);
      window.removeEventListener("keydown", escape);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [refresh]);
  useEffect(() => {
    setCard(false);
  }, [v?.public.phaseId]);
  const enter = (id: string) => {
    localStorage.setItem(roomKey(), id);
    setRoom(id);
    history.replaceState({}, "", location.pathname);
    setError("");
  };
  const perform = async (op: string, data: Record<string, unknown>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setErrorCode("");
    pending.current = { op, data };
    try {
      const result = await post<{ roomId?: string; recoveryCode?: string }>(
        op,
        data,
      );
      pending.current = null;
      if (result.roomId && result.roomId !== room) enter(result.roomId);
      if (result.recoveryCode) setRecovery(result.recoveryCode);
      await refresh();
    } catch (e) {
      const err = e as Error & { status?: number; code?: string };
      setError(err.message);
      setErrorCode(err.code ?? "");
      if (err.status && err.status < 500) pending.current = null;
      await refresh();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const send = async (
    type: string,
    payload: Record<string, unknown> = {},
    version?: number,
  ) => {
    if (!v) return;
    await perform("command", {
      roomId: room,
      gameId: v.public.gameId,
      phaseId: v.public.phaseId,
      commandId: crypto.randomUUID(),
      commandType: type,
      ...(version === undefined ? {} : { expectedOwnActionVersion: version }),
      payload,
    });
  };
  const action = (choice: Choice, version: number) =>
    void send("ACTION", { choice }, version);
  useNarrator(v, narrator);
  const switchNarrator = (on: boolean) => {
    setNarrator(on);
    setNarratorState(on);
  };
  const exit = () => {
    localStorage.removeItem(roomKey());
    setRoom("");
    setV(null);
    latest.current = null;
    pending.current = null;
    setPrivateOpen(false);
    setError("");
  };
  return (
    <div className="online-shell">
      <header className="topbar">
        <Brand />
        <div className="header-meta">
          <button className="text-button" onClick={sharedAction}>
            {sharedLabel ? "Sperren & weitergeben" : "Handy teilen"}
          </button>
          {room && (
            <span
              className={`connection ${online ? "connected" : ""}`}
              title={
                online
                  ? "Mit dem Spielserver verbunden"
                  : "Verbindung wird wiederhergestellt"
              }
            >
              {online ? <Wifi size={15} /> : <WifiOff size={15} />}
              <span>{online ? "Verbunden" : "Verbinde …"}</span>
            </span>
          )}
        </div>
      </header>
      {error && (
        <div className="error-banner" role="alert">
          <strong>{error}</strong>
          {pending.current && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                const p = pending.current;
                if (p) void perform(p.op, p.data);
              }}
            >
              Dieselbe Aktion erneut versuchen
            </button>
          )}
          <button className="text-button" onClick={() => setError("")}>
            Schließen
          </button>
        </div>
      )}
      {!room ? (
        <Home
          busy={busy}
          perform={perform}
          onTableDevice={() => switchNarrator(true)}
        />
      ) : !v ? (
        <main className="waiting">
          <Moon size={36} />
          <h1>Zurück ins Dorf.</h1>
          <p>Dein persönlicher Spielstand wird geladen.</p>
          <button className="secondary" onClick={() => void refresh()}>
            Erneut verbinden
          </button>
          <button className="text-button" onClick={exit}>
            Zur Startseite
          </button>
        </main>
      ) : (
        <main className="room-shell">
          <div className="room-top">
            <button className="text-button" onClick={exit}>
              <ArrowLeft size={16} /> Startseite
            </button>
            <span>
              {v.self.name}{" "}
              <span className="muted">· Raum {v.public.code}</span>
            </span>
            <button
              className={`text-button narrator-toggle ${narrator ? "on" : ""}`}
              onClick={() => setNarratorDialog(true)}
            >
              {narrator ? <Volume2 size={16} /> : <VolumeX size={16} />}
              <span>Erzähler</span>
            </button>
            <button
              className="text-button"
              onClick={() =>
                void perform("recovery", {
                  roomId: room,
                  commandId: crypto.randomUUID(),
                })
              }
            >
              <KeyRound size={16} />
              <span className="desktop-label">Zugang sichern</span>
            </button>
          </div>
          {v.public.phase === "lobby" ? (
            <Lobby v={v} send={send} busy={busy || !online} />
          ) : (
            <>
              <section
                className={`phase-hero ${v.public.phase === "night" ? "night" : ""}`}
              >
                <div>
                  <Eyebrow>
                    {v.public.phase === "gameOver"
                      ? "Eure gemeinsame Geschichte"
                      : `Runde ${v.public.round || 1} · ${v.public.phase === "night" ? "Nacht" : "Dorfplatz"}`}
                  </Eyebrow>
                  <h1>{phaseNames[v.public.phase]}</h1>
                  <p className="hero-call">
                    {v.public.call ??
                      (v.public.phase === "dayDiscussion"
                        ? "Hört zu. Fragt nach. Wem vertraut ihr noch?"
                        : v.public.phase === "deal"
                          ? "Jede Person sieht nur ihre eigene Karte. Niemand hat es eilig."
                          : "Bleibt zusammen. Der nächste Schritt erscheint auf eurem Handy.")}
                  </p>
                  {v.public.progress && (
                    <p className="progress-line">
                      <Check size={15} /> {v.public.progress.done} von{" "}
                      {v.public.progress.total}{" "}
                      {v.public.phase === "deal"
                        ? "haben ihre Karte gelesen"
                        : "haben abgestimmt"}
                    </p>
                  )}
                </div>
                <div className="phase-symbol">
                  {v.public.phase === "night" ? (
                    <Moon size={40} strokeWidth={1} />
                  ) : (
                    <Sun size={40} strokeWidth={1} />
                  )}
                  <Clock v={v} />
                </div>
              </section>
              {v.public.clock?.paused && (
                <div className="notice pause-notice">
                  <Pause size={20} />
                  <div>
                    <strong>Die Partie ist pausiert.</strong>
                    <p>
                      {v.public.clock.paused === "version"
                        ? "Diese Partie benötigt die bisherige Spielversion."
                        : v.public.clock.paused === "moderator"
                          ? "Die Spielleitung ist nicht verbunden. Wir warten auf ihre Rückkehr."
                          : "Wartet auf die Fortsetzung oder eine neue Zeitfreigabe durch die Organisation."}
                    </p>
                  </div>
                </div>
              )}
              {!online && (
                <div className="notice">
                  Die Verbindung wird wiederhergestellt. Dein letzter
                  bestätigter Stand bleibt erhalten. Neue Aktionen sind erst
                  nach der Verbindung möglich.
                </div>
              )}
              {v.public.phase !== "gameOver" && (
                <TurnStatus
                  v={v}
                  busy={busy}
                  online={online}
                  privateOpen={privateOpen}
                  onOpenPrivate={() => {
                    setPrivateOpen(true);
                    setCard(false);
                  }}
                  onReady={() => void send("PHASE_READY")}
                />
              )}
              <News v={v} />
              <div
                className={`game-grid ${v.self.playerId || v.self.moderator ? "" : "watcher"}`}
              >
                <section className="stack">
                  {v.public.phase !== "gameOver" &&
                    (v.self.playerId || v.self.moderator) && (
                      <section className="panel private-entry">
                        <div>
                          <LockKeyhole size={23} />
                          <div>
                            <h2>
                              {v.self.moderator
                                ? "Deine Spielleitung"
                                : "Nur für dich"}
                            </h2>
                            <p>
                              Privates wird beim Wechseln der App wieder
                              verdeckt.
                            </p>
                          </div>
                        </div>
                        <button
                          className="secondary"
                          disabled={!online}
                          onClick={() => {
                            setPrivateOpen(!privateOpen);
                            setCard(false);
                          }}
                        >
                          {privateOpen ? (
                            <EyeOff size={18} />
                          ) : (
                            <Eye size={18} />
                          )}{" "}
                          {privateOpen ? "Privates verbergen" : "Privat öffnen"}
                        </button>
                      </section>
                    )}
                  {privateOpen && online && (
                    <section className="panel private-panel">
                      <Eyebrow>
                        <LockKeyhole size={13} /> Persönlich · {v.self.name}
                      </Eyebrow>
                      {v.private && (
                        <>
                          <button
                            className="role-back"
                            onClick={() => setCard(!card)}
                          >
                            {card ? (
                              <>
                                <RoleIcon role={v.private.role} size={38} />
                                <h2>{roleInfo[v.private.role].name}</h2>
                                <p>{roleInfo[v.private.role].description}</p>
                                <p className="gold">
                                  {roleInfo[v.private.role].goal}
                                </p>
                                <span className="small muted">
                                  Zum Verdecken antippen.
                                </span>
                              </>
                            ) : (
                              <>
                                <Moon size={32} />
                                <strong>Deine Rollenkarte</strong>
                                <span className="small muted">
                                  Antippen zum Aufdecken
                                </span>
                              </>
                            )}
                          </button>
                          {v.private.converted && (
                            <div className="notice">
                              <strong>
                                Du gehörst jetzt zum Rudel. Du gewinnst mit den
                                Wölfen und erwachst nachts mit ihnen.
                              </strong>
                            </div>
                          )}
                          {v.private.sister && (
                            <div className="notice">
                              <strong>
                                Deine Schwester: {v.private.sister}
                              </strong>
                            </div>
                          )}
                          {v.private.model && (
                            <div className="notice">
                              <strong>Dein Vorbild: {v.private.model}</strong>
                            </div>
                          )}
                          {v.private.partner && (
                            <div className="notice">
                              <div>
                                <strong>
                                  Dein Liebespartner: {v.private.partner.name}
                                </strong>
                                <p>{v.private.partner.goal}</p>
                              </div>
                            </div>
                          )}
                          {!v.private.alive && (
                            <p className="muted">
                              Du bist ausgeschieden. Verfolge die Partie, ohne
                              neue Hinweise weiterzugeben.
                            </p>
                          )}
                          {v.private.hints.map((hint, i) => (
                            <div className="private-hint" key={i}>
                              <span className="small muted">
                                Nacht {hint.round}
                              </span>
                              <strong>{hint.text}</strong>
                            </div>
                          ))}
                        </>
                      )}
                      {v.wolves && (
                        <div className="wolf-pack">
                          <h3>
                            {new Intl.ListFormat("de").format(
                              v.wolves.map((w) => w.name),
                            )}
                          </h3>
                          <p className="small muted">
                            Einigt euch auf ein Ziel. Am Ende zählt die Mehrheit
                            der bestätigten Wölfe, bei Gleichstand greift ihr
                            niemanden an.
                          </p>
                          {new Set(
                            v.wolves
                              .filter((w) => w.confirmed)
                              .map((w) => w.proposal),
                          ).size > 1 && (
                            <p className="warning">
                              Ihr seid euch noch nicht einig. Ändert eure
                              Auswahl, damit es weitergeht.
                            </p>
                          )}
                          {v.wolves.map((w) => (
                            <div key={w.id}>
                              <strong>{w.name}</strong>
                              <span>
                                {w.confirmed
                                  ? (v.public.players.find(
                                      (p) => p.id === w.proposal,
                                    )?.name ?? "Verzichten")
                                  : "Noch nicht bestätigt"}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      {v.task && (
                        <>
                          <h2 id="my-action">{taskNames[v.task.kind]}</h2>
                          <ActionForm
                            key={`${v.public.phaseId}:${v.ownAction?.version ?? 0}`}
                            task={v.task}
                            action={v.ownAction}
                            busy={busy}
                            disabled={!online || !!v.public.clock?.paused}
                            onConfirm={action}
                          />
                        </>
                      )}
                      {!v.task && v.private && (
                        <p className="muted">
                          Du hast gerade keine eigene Aktion. Schau auf den
                          gemeinsamen Ablauf.
                        </p>
                      )}
                      {v.moderator && (
                        <Moderator v={v} busy={busy} send={send} />
                      )}
                    </section>
                  )}
                  {v.public.result && (
                    <section className="panel result">
                      <Eyebrow>Die Karten liegen offen</Eyebrow>
                      <h2>
                        {
                          {
                            village: "Das Dorf gewinnt.",
                            wolves: "Die Wölfe gewinnen.",
                            lovers: "Das Liebespaar gewinnt.",
                            white: "Der Weiße Werwolf gewinnt allein.",
                            jester: "Der Jester gewinnt.",
                            piper: "Der Flötenspieler gewinnt allein.",
                            angel: "Der Engel gewinnt allein.",
                            draw: "Niemand gewinnt.",
                            aborted: "Die Partie wurde beendet.",
                          }[v.public.result.kind]
                        }
                      </h2>
                      <p>{v.public.result.reason}</p>
                      <div className="result-cards">
                        {v.public.result.players.map((p) => (
                          <article key={p.id}>
                            <RoleIcon role={p.role} />
                            <strong>{p.name}</strong>
                            <span>{roleInfo[p.role].name}</span>
                            {v.public.result!.winners.includes(p.id) && (
                              <span className="gold">Gewonnen</span>
                            )}
                          </article>
                        ))}
                      </div>
                      {v.public.result.omittedRole && (
                        <p className="small muted">
                          Ausgelassene Rolle:{" "}
                          {roleInfo[v.public.result.omittedRole].name}
                        </p>
                      )}
                      {!!v.public.result.reserveCards.length && (
                        <p className="small muted">
                          Reserve:{" "}
                          {v.public.result.reserveCards
                            .map((r) => roleInfo[r].name)
                            .join(", ")}
                        </p>
                      )}
                      {v.public.result.lovers && (
                        <p className="small muted">
                          Liebespaar:{" "}
                          {v.public.result.lovers
                            .map(
                              (id) =>
                                v.public.players.find((p) => p.id === id)?.name,
                            )
                            .join(" & ")}
                        </p>
                      )}
                      {v.self.organizer && (
                        <div className="button-row">
                          <button
                            className="primary"
                            disabled={busy || !online}
                            onClick={() => void send("REMATCH")}
                          >
                            <RotateCcw size={18} /> Sofort nochmal, alles gleich
                          </button>
                          <button
                            className="secondary"
                            disabled={busy || !online}
                            onClick={() => void send("NEW_GAME")}
                          >
                            Zurück in die Lobby, Rollen anpassen
                          </button>
                        </div>
                      )}
                    </section>
                  )}
                </section>
                <aside className="stack">
                  <Village v={v} />
                  {(v.self.organizer ||
                    v.self.moderator ||
                    v.public.players.some(
                      (p) => p.id === v.self.playerId && p.mayor,
                    )) &&
                    v.public.phase !== "gameOver" && (
                      <section className="panel control-panel">
                        <Eyebrow>
                          {v.self.moderator ? "Spielleitung" : "Organisation"}
                        </Eyebrow>
                        <h2>Gemeinsam weiterspielen.</h2>
                        <div className="control-buttons">
                          {(v.self.organizer || v.self.moderator) && (
                            <>
                              <button
                                className="secondary"
                                disabled={busy || !online}
                                onClick={() =>
                                  void send(
                                    v.public.clock?.paused ? "RESUME" : "PAUSE",
                                  )
                                }
                              >
                                {v.public.clock?.paused ? (
                                  <Play size={16} />
                                ) : (
                                  <Pause size={16} />
                                )}{" "}
                                {v.public.clock?.paused
                                  ? "Fortsetzen"
                                  : "Pausieren"}
                              </button>
                              {v.public.clock?.limit && (
                                <button
                                  className="secondary"
                                  disabled={busy || !online}
                                  onClick={() => void send("EXTEND")}
                                >
                                  <Plus size={16} /> 30 Sekunden
                                </button>
                              )}
                            </>
                          )}
                          {v.public.phase === "dayDiscussion" && (
                            <button
                              className="primary"
                              disabled={
                                busy || !online || !!v.public.clock?.paused
                              }
                              onClick={() => void send("START_VOTE")}
                            >
                              Abstimmung beginnen <ArrowRight size={16} />
                            </button>
                          )}
                          {(v.self.moderator ||
                            v.public.phase === "nightIntro") &&
                            v.public.phase !== "dayDiscussion" && (
                              <button
                                className="primary"
                                disabled={
                                  busy || !online || !!v.public.clock?.paused
                                }
                                onClick={() => void send("NEXT")}
                              >
                                {v.public.phase === "nightIntro"
                                  ? "Nacht beginnen"
                                  : "Phase abschließen"}
                                <ArrowRight size={16} />
                              </button>
                            )}
                          {errorCode === "INCOMPLETE" && v.self.moderator && (
                            <button
                              className="secondary"
                              disabled={busy}
                              onClick={() =>
                                setConfirm({
                                  type: "NEXT",
                                  title: "Ohne die Fehlenden abschließen?",
                                  text: "Noch haben nicht alle bestätigt. Wer fehlt, verzichtet auf seine Aktion oder enthält sich. Bei den Wölfen zählt die Mehrheit der bestätigten Wölfe.",
                                  payload: { force: true },
                                })
                              }
                            >
                              Ohne die Fehlenden abschließen
                            </button>
                          )}
                          {skippable(v) &&
                            (v.self.organizer || v.self.moderator) && (
                              <button
                                className="secondary"
                                disabled={busy}
                                onClick={() =>
                                  setConfirm({
                                    type: "DEFAULTS",
                                    title: "Nicht mehr warten?",
                                    text:
                                      v.public.phase === "deal"
                                        ? "Alle spielen mit, auch wer seine Karte noch nicht bestätigt hat. Die Karte bleibt jederzeit in der privaten Ansicht lesbar."
                                        : "Wer noch nicht bestätigt hat, verzichtet: Fehlende Stimmen werden Enthaltungen, offene Rollenaktionen verfallen. Bei den Wölfen zählt die Mehrheit der bestätigten Wölfe. Amor verbindet notfalls zufällig zwei Personen.",
                                  })
                                }
                              >
                                Nicht mehr warten
                              </button>
                            )}
                          {v.self.moderator && (
                            <button
                              className="secondary"
                              disabled={busy || !v.moderator?.canUndo}
                              onClick={() =>
                                setConfirm({
                                  type: "UNDO",
                                  title: "Vorherige Phase wiederherstellen?",
                                  text: "Alle Entscheidungen dieser Phase werden neu erfasst. Bereits gesehenes geheimes Wissen lässt sich nicht zurücknehmen.",
                                  reason: true,
                                })
                              }
                            >
                              <RotateCcw size={16} /> Phase zurücknehmen
                            </button>
                          )}
                          {(v.self.organizer || v.self.moderator) && (
                            <button
                              className="text-button danger-text"
                              onClick={() =>
                                setConfirm({
                                  type: "ABORT",
                                  title: "Partie für alle beenden?",
                                  text: "Die Partie wird öffentlich beendet und die Rollen werden aufgedeckt.",
                                  reason: true,
                                })
                              }
                            >
                              <Flag size={15} /> Partie abbrechen
                            </button>
                          )}
                        </div>
                      </section>
                    )}
                </aside>
              </div>
            </>
          )}
        </main>
      )}
      <footer className="online-footer">
        <span>
          NACHTRAT <span className="muted">· Ein Dorf. Viele Geheimnisse.</span>
        </span>
        <a href="https://nachtrat.vercel.app" target="_blank" rel="noreferrer">
          Zur ursprünglichen Version <ArrowRight size={13} />
        </a>
      </footer>
      {narratorDialog && (
        <Dialog title="Erzähler" onClose={() => setNarratorDialog(false)}>
          <p>
            Der Erzähler führt laut durch die Partie: Er sagt die Nacht an,
            weckt jede Rolle, verkündet am Morgen die Opfer und leitet
            Diskussion und Abstimmung ein. Er nennt nur, was alle wissen dürfen.
          </p>
          <p className="small muted">
            Schalte ihn nur auf einem Gerät ein, am besten auf einem Tischgerät
            an einer Bluetooth-Box. Lass Nachtrat dabei geöffnet; der Bildschirm
            bleibt automatisch an.
          </p>
          <button
            className={narrator ? "secondary full" : "primary full"}
            onClick={() => switchNarrator(!narrator)}
          >
            {narrator ? <VolumeX size={18} /> : <Volume2 size={18} />}{" "}
            {narrator ? "Erzähler ausschalten" : "Erzähler einschalten"}
          </button>
          <VoicePicker />
        </Dialog>
      )}
      {recovery && (
        <Dialog
          title="Dein persönlicher Wiederherstellungscode"
          onClose={() => setRecovery("")}
        >
          <p>
            Bewahre ihn privat auf. Er übernimmt deinen Platz auf einem neuen
            Gerät und sperrt den bisherigen Zugang. Jeder neue Code ersetzt den
            vorherigen.
          </p>
          <textarea
            aria-label="Persönlicher Wiederherstellungscode"
            readOnly
            rows={4}
            value={recovery}
          />
          <button
            className="primary full"
            onClick={() => void navigator.clipboard.writeText(recovery)}
          >
            Code kopieren
          </button>
          <p className="small muted">
            Dieser Code gehört nicht in die Gruppeneinladung.
          </p>
        </Dialog>
      )}
      {confirm && (
        <Confirm
          data={confirm}
          busy={busy}
          onClose={() => setConfirm(null)}
          onConfirm={async (reason) => {
            await send(confirm.type, {
              confirm: true,
              reason,
              ...confirm.payload,
            });
            setConfirm(null);
          }}
        />
      )}
    </div>
  );
}
function Home({
  busy,
  perform,
  onTableDevice,
}: {
  busy: boolean;
  perform: (op: string, data: Record<string, unknown>) => Promise<void>;
  onTableDevice: () => void;
}) {
  const [table, setTable] = useState(false);
  const [mode, setMode] = useState<"create" | "join" | "recover">(() =>
      new URLSearchParams(location.search).has("join") ? "join" : "create",
    ),
    [name, setName] = useState(seatLabel() ?? ""),
    [code, setCode] = useState(
      () => new URLSearchParams(location.search).get("join") ?? "",
    );
  return (
    <main className="online-home">
      <section className="home-story">
        <Eyebrow>Zusammen am Tisch. Jeder mit seinem Geheimnis.</Eyebrow>
        <h1>
          Wenn das Dorf
          <br />
          einschläft, beginnt
          <br />
          <em>eure Geschichte.</em>
        </h1>
        <p className="lead">
          Euer Werwolfabend, auf euren Handys. Ein gemeinsamer Raum, geheime
          Rollen und eine Nacht, in der niemand ganz unschuldig ist.
        </p>
        <div className="home-facts">
          <span>
            <Users size={17} /> 5–18 Personen
          </span>
          <span>
            <ShieldCheck size={17} /> Private Rollen
          </span>
          <span>
            <Moon size={17} /> Automatisch oder moderiert
          </span>
        </div>
        <div className="home-art">
          <Landscape />
        </div>
      </section>
      <section className="panel entrance">
        <Eyebrow>Willkommen bei Nachtrat Online</Eyebrow>
        <h2>
          {mode === "recover"
            ? "Zurück an deinen Platz."
            : "Das Dorf wartet auf euch."}
        </h2>
        <div className="mode-tabs">
          <button
            className={mode === "create" ? "selected" : ""}
            onClick={() => setMode("create")}
          >
            Raum erstellen
          </button>
          <button
            className={mode === "join" ? "selected" : ""}
            onClick={() => setMode("join")}
          >
            Beitreten
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const spectator = table && mode !== "recover";
            // Der Klick schaltet zugleich den Erzähler frei.
            if (spectator) onTableDevice();
            void perform(mode, {
              name,
              code,
              commandId: crypto.randomUUID(),
              ...(spectator ? { spectator: true } : {}),
            });
          }}
        >
          {mode !== "recover" && (
            <label>
              Dein Name
              <input
                autoComplete="nickname"
                value={name}
                maxLength={24}
                required
                placeholder="So nennen dich deine Freunde"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          {mode === "join" && (
            <label>
              Raumcode
              <input
                className="code-input"
                value={code}
                maxLength={12}
                required
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                placeholder="ABC234"
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
            </label>
          )}
          {mode === "recover" && (
            <label>
              Persönlicher Wiederherstellungscode
              <textarea
                required
                rows={4}
                value={code}
                autoComplete="off"
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
          )}
          {mode !== "recover" && (
            <label className="check-line table-device">
              <input
                type="checkbox"
                checked={table}
                onChange={(e) => {
                  setTable(e.target.checked);
                  if (e.target.checked && !name.trim()) setName("Tisch");
                }}
              />{" "}
              <span>
                Als Tischgerät: spielt nicht mit und erzählt laut, zum Beispiel
                an einer Bluetooth-Box
              </span>
            </label>
          )}
          <button className="primary full" disabled={busy}>
            {busy
              ? "Verbinde …"
              : mode === "create"
                ? "Ein neues Dorf gründen"
                : mode === "join"
                  ? "Ins Dorf eintreten"
                  : "Meinen Platz wiederherstellen"}
            <ArrowRight size={18} />
          </button>
        </form>
        <p className="small muted">
          {mode === "create"
            ? "Teile danach den Raumcode oder QR-Code mit deinen Freunden. Auf einem gemeinsamen Gerät legt ihr über „Handy teilen“ je einen Platz an."
            : mode === "join"
              ? "Du brauchst kein Konto und keine E-Mail-Adresse. Dein persönlicher Zugang bleibt auf diesem Gerät gespeichert."
              : "Dein bisheriges Gerät verliert nach der Übernahme den Zugriff. Du erhältst einen neuen privaten Code."}
        </p>
        <button
          className="text-button"
          onClick={() => {
            setMode(mode === "recover" ? "join" : "recover");
            setCode("");
          }}
        >
          <KeyRound size={15} />
          {mode === "recover"
            ? "Mit Raumcode beitreten"
            : "Zugang auf neuem Gerät wiederherstellen"}
        </button>
        <div className="entrance-note">
          <LockKeyhole size={18} />
          <span>
            Rollen bleiben geheim.
            <br />
            Bis eure Geschichte erzählt ist.
          </span>
        </div>
      </section>
    </main>
  );
}
function Clock({ v }: { v: View }) {
  const [now, setNow] = useState(Date.now());
  const offset = useRef(v.serverNow - Date.now());
  useEffect(() => {
    offset.current = v.serverNow - Date.now();
  }, [v.serverNow]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const clock = v.public.clock;
  if (!clock) return null;
  const end = clock.closingAt ?? clock.deadlineAt;
  const seconds = Math.max(
    0,
    Math.ceil(
      (clock.paused
        ? clock.remainingMs
        : end === null
          ? 0
          : end - (now + offset.current)) / 1000,
    ),
  );
  return (
    <div className="phase-clock" aria-label="Verbleibende Zeit">
      <strong>
        {clock.paused ? (
          <Pause size={26} />
        ) : end === null ? (
          <Endless size={30} strokeWidth={1.5} />
        ) : (
          `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
        )}
      </strong>
      <span>
        {clock.paused
          ? "PAUSIERT"
          : clock.closingAt !== null
            ? "ALLE HABEN ABGESTIMMT"
            : seconds === 0 && v.public.phase === "dayDiscussion"
              ? end === null
                ? "OHNE TIMER"
                : "DISKUSSION BEENDET"
              : end === null
                ? "IN RUHE"
                : "GEMEINSAME ZEIT"}
      </span>
    </div>
  );
}
function News({ v }: { v: View }) {
  const news = newsLines(v);
  if (!news) return null;
  return (
    <section className="news" aria-live="polite">
      <Eyebrow>{news.night ? "Am Morgen" : "Die letzte Entscheidung"}</Eyebrow>
      {news.items.map((x) => (
        <p key={x}>{x}</p>
      ))}
    </section>
  );
}
function Village({ v }: { v: View }) {
  return (
    <section className="panel village">
      <div className="section-heading">
        <h2>Euer Dorf</h2>
        <span className="small muted">
          {v.public.players.filter((p) => p.alive).length} leben
        </span>
      </div>
      <ul>
        {v.public.players.map((p) => (
          <li className={p.alive ? "" : "dead"} key={p.id}>
            <span className="seat">{p.seat + 1}</span>
            <div className="grow">
              <strong>
                {p.name}
                {p.id === v.self.playerId ? " · du" : ""}
              </strong>
              {p.revealedRole && (
                <span className="small muted">
                  {roleInfo[p.revealedRole].name}
                  {p.silenced ? " · ohne Stimme" : ""}
                </span>
              )}
            </div>
            {p.mayor && <Crown size={16} className="gold" />}
            <span className="small muted">
              {p.alive ? "lebt" : "ausgeschieden"}
            </span>
          </li>
        ))}
      </ul>
      {!!v.public.lastVote.length && (
        <div className="vote-results">
          <h3>Die letzte Wahl</h3>
          {v.public.lastVote.map((x) => (
            <div key={x.name}>
              <span>{x.name}</span>
              <strong>{x.count}</strong>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
function Moderator({
  v,
  busy,
  send,
}: {
  v: View;
  busy: boolean;
  send: (
    type: string,
    payload?: Record<string, unknown>,
    version?: number,
  ) => Promise<void>;
}) {
  const mod = v.moderator!,
    [selected, setSelected] = useState(""),
    [reason, setReason] = useState(""),
    [target, setTarget] = useState("");
  const a = mod.actions.find((x) => x.id === selected);
  return (
    <div className="moderator-content">
      <h2>Geschützte Spielübersicht</h2>
      {mod.phantom && (
        <p className="notice">
          Scheinaufruf. Lies den üblichen Satz vor und lass genauso viel Zeit
          wie bei einer aktiven Rolle. Es gibt keine Entscheidung zu erfassen.
        </p>
      )}
      <div className="moderator-roster">
        {mod.players.map((p) => (
          <div key={p.id}>
            <strong>{p.name}</strong>
            <span>
              {roleInfo[p.role].name}
              {mod.converted.includes(p.id) ? " · jetzt Wolf" : ""}
              {p.id === mod.wildModel ? " · Vorbild" : ""}
            </span>
          </div>
        ))}
      </div>
      <h3>Bestätigungen dieser Phase</h3>
      {mod.actions.map((a) => (
        <div className="moderator-action" key={a.id}>
          <span>{a.name}</span>
          <span>
            {a.task
              ? a.action
                ? "Aktion bestätigt"
                : "Aktion offen"
              : a.ready
                ? "Bereit"
                : "Wartet"}
          </span>
        </div>
      ))}
      {v.public.phase === "nightReview" && (
        <div className="notice">
          <div>
            <strong>Die Nacht vor der Ansage</strong>
            <p>
              Wolfsziel:{" "}
              {mod.players.find((p) => p.id === mod.nightDraft.wolfTarget)
                ?.name ?? "keines"}{" "}
              · Schutz:{" "}
              {mod.players.find((p) => p.id === mod.nightDraft.guardTarget)
                ?.name ?? "keiner"}{" "}
              · Heilung: {mod.nightDraft.heal ? "ja" : "nein"} · Gift:{" "}
              {mod.players.find((p) => p.id === mod.nightDraft.poisonTarget)
                ?.name ?? "keines"}
              {mod.nightDraft.ravenTarget &&
                ` · Rabe: ${mod.players.find((p) => p.id === mod.nightDraft.ravenTarget)?.name}`}
              {mod.nightDraft.infect && " · Urwolf infiziert das Opfer"}
              {mod.nightDraft.bigWolfTarget &&
                ` · Großer böser Wolf: ${mod.players.find((p) => p.id === mod.nightDraft.bigWolfTarget)?.name}`}
              {mod.nightDraft.whiteTarget &&
                ` · Weißer Werwolf: ${mod.players.find((p) => p.id === mod.nightDraft.whiteTarget)?.name}`}
            </p>
          </div>
        </div>
      )}
      <details>
        <summary>Ersatzaktion für eine Person</summary>
        <p className="small muted">
          Nur mit ausdrücklicher Absprache. Die Ersatzaktion wird mit deinem
          Namen und Grund protokolliert.
        </p>
        <label>
          Person
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">Auswählen</option>
            {mod.actions
              .filter((x) => x.task)
              .map((a) => (
                <option value={a.id} key={a.id}>
                  {a.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Begründung
          <input
            value={reason}
            minLength={3}
            maxLength={200}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Zum Beispiel: Handy-Akku leer"
          />
        </label>
        {a?.task && (
          <ActionForm
            key={`${v.public.phaseId}:${a.id}:${a.action?.version ?? 0}`}
            task={a.task}
            action={a.action}
            busy={busy}
            disabled={reason.trim().length < 3 || !!v.public.clock?.paused}
            onConfirm={(choice, version) =>
              void send(
                "SUBSTITUTE",
                { memberId: a.id, reason, choice },
                version,
              )
            }
          />
        )}
      </details>
      {["dayDiscussion", "nightIntro"].includes(v.public.phase) && (
        <details>
          <summary>Moderierte Korrektur</summary>
          <p className="small muted">
            Eine lebende Person begründet aus der Partie nehmen. Todesfolgen
            werden regulär aufgelöst.
          </p>
          <label>
            Person
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Auswählen</option>
              {mod.players
                .filter((p) => p.alive)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Begründung
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
            />
          </label>
          <button
            className="secondary"
            disabled={busy || !target || reason.trim().length < 3}
            onClick={() => void send("CORRECT", { target, reason })}
          >
            Korrektur anwenden
          </button>
        </details>
      )}
      <details>
        <summary>Geschütztes Protokoll</summary>
        {mod.eventLog.map((e, i) => (
          <p className="small" key={i}>
            Runde {e.round}: {e.text}
          </p>
        ))}
        {mod.audit.map((e, i) => (
          <p className="small" key={i}>
            {new Date(e.at).toLocaleTimeString("de")} ·{" "}
            {v.public.members.find((m) => m.id === e.by)?.name}: {e.text}
          </p>
        ))}
      </details>
    </div>
  );
}
function Confirm({
  data,
  busy,
  onClose,
  onConfirm,
}: {
  data: Confirmation;
  busy: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  return (
    <Dialog title={data.title} onClose={onClose}>
      <p>{data.text}</p>
      {data.reason && (
        <label>
          Begründung
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
          />
        </label>
      )}
      <div className="button-row">
        <button className="secondary" onClick={onClose}>
          Zurück
        </button>
        <button
          className="primary"
          disabled={busy || (data.reason && reason.trim().length < 3)}
          onClick={() => void onConfirm(reason)}
        >
          Bewusst bestätigen
        </button>
      </div>
    </Dialog>
  );
}
