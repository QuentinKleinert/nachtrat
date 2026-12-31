import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Moon,
  Users,
  ShieldCheck,
  LockKeyhole,
  Upload,
  Download,
  AlertCircle,
} from "lucide-react";
import type { Action, Config, GameState } from "./game/types";
import { createGame } from "./game/reducer";
import { applyAction, toPublicView } from "./laptop/game";
import { DraftProvider, useDraft } from "./ui/Drafts";
import { privateNotices } from "./laptop/moderation";
import { useClickGuard } from "./ui/Pick";
import {
  readGame,
  saveGame,
  parseGame,
  downloadFile,
  STORAGE_KEY,
} from "./storage/store";
import { removePrefs } from "./storage/prefs";
import { Brand, Dialog, Eyebrow, Landscape } from "./ui/common";
import { SetupWizard } from "./ui/SetupWizard";
import { RoleReveal } from "./ui/RoleReveal";
import { ModeratorScreen, ResultScreen } from "./ui/ModeratorScreen";
import type { ShowPrivate } from "./ui/ModeratorScreen";
import { PublicScreen } from "./ui/PublicScreen";
import { PrivateScreen } from "./ui/PrivateScreen";
import { keepScreenOn } from "./ui/screen";
import { roleCard } from "./laptop/cards";
import { houseRules } from "./game/setup";
import { StartList } from "./ui/StartList";

function TableView({
  game,
  onReturn,
}: {
  game: GameState;
  onReturn: () => void;
}) {
  const [informed] = useDraft("informed", []);
  const waiting =
    game.phase === "resolution" &&
    privateNotices(game).some(({ person }) => !informed.includes(person.id));
  return (
    <PublicScreen
      view={toPublicView(game)}
      waiting={waiting}
      onReturn={onReturn}
    />
  );
}
function UnlockButton({ onClick }: { onClick: () => void }) {
  const guard = useClickGuard();
  return (
    <button className="primary full" {...guard(onClick)}>
      Ich bin der Moderator <ArrowRight size={18} />
    </button>
  );
}
export default function App() {
  const [loaded] = useState(readGame);
  const [game, setGame] = useState<GameState | null>(loaded.game);
  const current = useRef(game);
  current.current = game;
  const [screen, setScreen] = useState<"home" | "setup" | "game">("home");
  const [initial, setInitial] = useState<Config>();
  const [error, setError] = useState<string | null>(loaded.error);
  const [rawError, setRawError] = useState(loaded.error ? loaded.raw : null);
  const [unlocked, setUnlocked] = useState(false);
  /** Partie, deren offene Startliste schon gezeigt wurde. */
  const [listed, setListed] = useState("");
  const [publicMode, setPublicMode] = useState(false);
  const [pin, setPin] = useState("");
  const [privateCard, setPrivateCard] = useState<
    Parameters<ShowPrivate>[0] | null
  >(null);
  const shown = useRef(privateCard);
  shown.current = privateCard;
  /** Vom Fensterwechsel verdecktes Ergebnis, gültig nur bis zur nächsten Aktion. */
  const [missed, setMissed] = useState<{
    card: Parameters<ShowPrivate>[0];
    at: string;
  } | null>(null);
  const position = (g: GameState | null) => `${g?.gameId}/${g?.revision}`;
  const [initialStep, setInitialStep] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [newConfirm, setNewConfirm] = useState(false);
  const [ownsLock, setOwnsLock] = useState(false);
  const [lockAttempt, setLockAttempt] = useState(0);
  const [takeover, setTakeover] = useState(false);
  const release = useRef<(() => void) | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let disposed = false;
    const bc = new BroadcastChannel("nachtrat-control");
    channel.current = bc;
    bc.onmessage = (e) => {
      if (e.data === "release") {
        release.current?.();
        release.current = null;
        setOwnsLock(false);
        setUnlocked(false);
        setPrivateCard(null);
      }
    };
    if (!navigator.locks) {
      setError(
        "Dieser Browser unterstützt den sicheren Tab-Schreibschutz nicht. Bitte nutze einen aktuellen Chrome-, Edge-, Firefox- oder Safari-Browser.",
      );
      return () => bc.close();
    }
    // Beim bewussten Übernehmen warten, bis der andere Tab losgelassen hat.
    // Er darf dabei langsam sein, zum Beispiel im Hintergrund.
    const taking = lockAttempt > 0;
    const waiting = new AbortController();
    navigator.locks
      .request(
        "nachtrat-writer",
        taking ? { signal: waiting.signal } : { ifAvailable: true },
        async (lock) => {
          if (!lock || disposed) return;
          if (taking) {
            // Bis eben konnte der andere Tab noch speichern.
            const saved = readGame();
            setGame(saved.game);
            setError(saved.error);
          }
          setOwnsLock(true);
          await new Promise<void>((resolve) => {
            release.current = resolve;
          });
          if (!disposed) setOwnsLock(false);
        },
      )
      .catch(() => {}); // Abgebrochen: Ein neuer Versuch läuft schon.
    const change = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next = readGame();
        setGame(next.game);
        setError(next.error);
        setRawError(next.error ? next.raw : null);
        setUnlocked(false);
        setPrivateCard(null);
      }
    };
    window.addEventListener("storage", change);
    return () => {
      disposed = true;
      waiting.abort();
      release.current?.();
      release.current = null;
      bc.close();
      window.removeEventListener("storage", change);
    };
  }, [lockAttempt]);
  useEffect(() => {
    const hide = () => {
      if (shown.current?.result)
        setMissed({ card: shown.current, at: position(current.current) });
      setPrivateCard(null);
      setUnlocked(false);
      setPin("");
    };
    window.addEventListener("blur", hide);
    window.addEventListener("popstate", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("blur", hide);
      window.removeEventListener("popstate", hide);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  // Während einer Partie geht der Bildschirm nicht von selbst aus.
  const playing = screen === "game" && !!game && game.phase !== "gameOver";
  useEffect(() => {
    if (!playing) return;
    const wake = () => {
      if (document.visibilityState === "visible") void keepScreenOn(true);
    };
    wake();
    document.addEventListener("visibilitychange", wake);
    return () => {
      document.removeEventListener("visibilitychange", wake);
      void keepScreenOn(false);
    };
  }, [playing]);
  // Zurück in die Moderatoransicht, ohne Zwischenklick. Nur wer eine PIN
  // gesetzt hat, will das Gerät auch nach jeder Einzelkarte sperren.
  const locksAfterCard = !!game?.config.moderatorPin;
  const hidePrivate = useCallback(() => {
    privateCard?.onDismiss?.();
    setPrivateCard(null);
    setMissed(null);
    if (!locksAfterCard) return;
    setPin("");
    setUnlocked(false);
  }, [locksAfterCard, privateCard]);
  useEffect(() => {
    if (!privateCard) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") hidePrivate();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [privateCard, hidePrivate]);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [
    screen,
    privateCard,
    publicMode,
    unlocked,
    game?.gameId,
    game?.phase,
    game?.round,
    game?.nightStep,
    game?.dealIndex,
    game?.vote?.runoff,
    game?.resolution?.announced,
    game?.resolution?.hunters[0],
  ]);

  const send = useCallback(
    (a: Action) => {
      const old = current.current;
      if (!old || !ownsLock) {
        setError("Dieser Tab ist im Lesemodus. Übernimm zuerst die Steuerung.");
        return false;
      }
      try {
        if (game?.revision !== old.revision) return false;
        const next = applyAction(old, a);
        saveGame(next, old);
        current.current = next;
        setGame(next);
        setError(null);
        return true;
      } catch (e) {
        setError(
          e instanceof Error
            ? e.message
            : "Die Aktion konnte nicht gespeichert werden.",
        );
        return false;
      }
    },
    [ownsLock, game?.revision],
  );
  function start(c: Config) {
    if (!ownsLock) return;
    try {
      const next = createGame(c);
      saveGame(next, game);
      setGame(next);
      setUnlocked(false);
      setPublicMode(false);
      setScreen("game");
      setError(null);
      setRawError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Start fehlgeschlagen.");
    }
  }
  function newGame(same = false, step = 0) {
    setInitial(same && game ? game.config : undefined);
    setInitialStep(step);
    setScreen("setup");
    setNewConfirm(false);
    setPrivateCard(null);
    setUnlocked(false);
  }
  function unlock() {
    if (game?.config.moderatorPin && pin !== game.config.moderatorPin) {
      setError("Der Moderator-PIN stimmt nicht.");
      return;
    }
    setUnlocked(true);
    setPublicMode(false);
    setError(null);
    setPin("");
  }
  function remove() {
    if (!ownsLock) return;
    try {
      localStorage.removeItem(STORAGE_KEY);
      removePrefs();
      setGame(null);
      setRawError(null);
      setError(null);
      setDeleting(false);
      setScreen("home");
    } catch {
      setError("Der lokale Speicher konnte nicht gelöscht werden.");
    }
  }
  async function importGame(f: File) {
    try {
      if (!ownsLock) throw Error("Bitte zuerst die Steuerung übernehmen.");
      if (f.size > 12_000_000) throw Error("Diese Datei ist zu groß.");
      const next = parseGame(await f.text());
      saveGame(next, game);
      setGame(next);
      setScreen("game");
      setUnlocked(false);
      setPublicMode(false);
      setError(null);
      setRawError(null);
    } catch (e) {
      setError(
        `Import fehlgeschlagen: ${e instanceof Error ? e.message : "Ungültige Datei."}`,
      );
    }
  }
  let content;
  if (privateCard) {
    content = <PrivateScreen message={privateCard} onHide={hidePrivate} />;
  } else if (screen === "setup")
    content = (
      <SetupWizard
        initial={initial}
        initialStep={initialStep}
        onStart={start}
        onCancel={() => setScreen("home")}
      />
    );
  else if (screen === "game" && game) {
    if (
      game.phase === "deal" &&
      ownsLock &&
      houseRules(game.config).openStart &&
      game.dealIndex === 0 &&
      listed !== game.gameId
    )
      content = (
        <StartList
          players={game.players}
          onDone={() => setListed(game.gameId)}
        />
      );
    else if (game.phase === "deal" && ownsLock)
      content = (
        <RoleReveal
          key={game.dealIndex}
          player={game.players[game.dealIndex]}
          card={roleCard(
            game.players[game.dealIndex].role,
            game.config,
            game.actorCards,
          )}
          index={game.dealIndex}
          total={game.players.length}
          onUnderstood={() => send({ type: "ACK_ROLE" })}
        />
      );
    else if (publicMode || !ownsLock)
      content = (
        <TableView
          game={game}
          onReturn={() => {
            setPublicMode(false);
            setUnlocked(false);
            if (!ownsLock) setTakeover(true);
          }}
        />
      );
    else if (!unlocked)
      content = (
        <div className="gate-shell">
          <Brand />
          <main className="panel">
            <LockKeyhole size={38} className="gold" />
            <Eyebrow>Zurück zur Spielleitung</Eyebrow>
            <h1>
              {game.config.moderator
                ? `${game.config.moderator}, du übernimmst.`
                : "Bitte an den Moderator zurückgeben."}
            </h1>
            <p>
              Die nächste Ansicht enthält alle Rollen und privaten
              Entscheidungen.
            </p>
            {game.config.moderatorPin && (
              <label>
                Moderator-PIN
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") unlock();
                  }}
                />
              </label>
            )}
            <UnlockButton onClick={unlock} />
            <button className="text-button" onClick={() => setPublicMode(true)}>
              Öffentliche Ansicht öffnen
            </button>
          </main>
        </div>
      );
    else if (game.phase === "gameOver")
      content = (
        <ResultScreen
          s={game}
          send={send}
          onPublic={() => {
            setPublicMode(true);
            setUnlocked(false);
          }}
          onRematch={() => start(game.config)}
          onNew={() => newGame(true, 2)}
          onHome={() => setScreen("home")}
        />
      );
    else
      content = (
        <ModeratorScreen
          s={game}
          send={send}
          onPublic={() => {
            setPublicMode(true);
            setUnlocked(false);
          }}
          onHome={() => {
            setScreen("home");
            setUnlocked(false);
          }}
          onDelete={() => setDeleting(true)}
          showPrivate={setPrivateCard}
          missed={missed?.at === position(game) ? missed.card : null}
        />
      );
  } else
    content = (
      <div className="home-shell">
        <header className="topbar">
          <Brand />
          <span className="edition">
            FÜR EUREN SPIELEABEND <span>✧</span>
          </span>
        </header>
        <main className="home-main">
          <section className="hero-copy">
            <Eyebrow>
              <span className="tiny-star">✦</span> Das Dorf schläft nie ganz
            </Eyebrow>
            <h1>
              Wenn die Nacht
              <br /> beginnt, fällt die
              <br /> <em>erste Maske.</em>
            </h1>
            <p className="hero-description">
              Ein Dorf. Verborgene Rollen. Und die Frage,
              <br className="desktop-break" /> wem ihr wirklich vertrauen könnt.
            </p>
            <p className="hero-sub">Euer Werwolfabend, entspannt moderiert.</p>
            <div className="hero-buttons">
              <button
                className="primary"
                disabled={!ownsLock}
                onClick={() => (game ? setNewConfirm(true) : newGame())}
              >
                Neue Partie beginnen
                <ArrowRight size={18} />
              </button>
              {game && (
                <button
                  className="secondary"
                  onClick={() => {
                    setScreen("game");
                    setUnlocked(false);
                    setPublicMode(false);
                  }}
                >
                  Partie fortsetzen
                  <ArrowUpRight size={17} />
                </button>
              )}
            </div>
            <div className="hero-meta">
              <span>
                <Users size={16} />
                5–18 Spieler + Moderator
              </span>
              <span>
                <Moon size={16} />
                Ein Gerät, eure Runde
              </span>
            </div>
          </section>
          <section className="hero-art">
            <Landscape />
            <div className="art-caption">
              <span>•••</span> IN JEDEM DORF LIEGT EIN GEHEIMNIS{" "}
              <span>•••</span>
            </div>
          </section>
        </main>
        <section className="home-features">
          <div>
            <span className="feature-number">01</span>
            <div>
              <h2>Versammelt das Dorf</h2>
              <p>
                Namen eintragen, Rollen wählen.
                <br /> Eure Hausregeln stehen bereit.
              </p>
            </div>
          </div>
          <div>
            <span className="feature-number">02</span>
            <div>
              <h2>Hütet euer Geheimnis</h2>
              <p>
                Verdeckte Karten, klare Übergaben.
                <br /> Jede Rolle hat ihren Moment.
              </p>
            </div>
          </div>
          <div>
            <span className="feature-number">03</span>
            <div>
              <h2>Folgt der Nacht</h2>
              <p>
                Geführte Nächte, Stimmen und Folgen.
                <br /> Ihr spielt. Nachtrat behält den Überblick.
              </p>
            </div>
          </div>
        </section>
        <footer className="home-footer">
          <span>
            <ShieldCheck size={15} />
            Privat auf diesem Gerät · ohne Konto · ohne Werbung
          </span>
          <div>
            <button
              className="text-button"
              disabled={!ownsLock}
              onClick={() => file.current?.click()}
            >
              <Upload size={14} />
              Spielstand importieren
            </button>
            {game && (
              <button className="text-button" onClick={() => setDeleting(true)}>
                Lokale Daten löschen
              </button>
            )}
          </div>
        </footer>
        {game && (
          <p className="saved-game-note">
            Gespeicherte Partie · {game.players.length} Personen · Runde{" "}
            {game.round || 1} · {new Date(game.savedAt).toLocaleString("de-DE")}
          </p>
        )}
      </div>
    );
  return (
    <>
      <DraftProvider
        step={[screen, ownsLock, game?.gameId, game?.revision].join("/")}
        night={`${game?.gameId}/${game?.round}`}
        slot={
          screen === "game" && game?.phase === "night"
            ? // Hexe und Urwolf entscheiden über genau dieses Opfer.
              [
                game.nightStep,
                game.nightStep === "witch" || game.nightStep === "urwolf"
                  ? game.nightDraft.wolfTarget
                  : "",
              ].join("/")
            : ""
        }
      >
        {content}
      </DraftProvider>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        className="visually-hidden"
        aria-label="Privaten Spielstand importieren"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importGame(f);
          e.target.value = "";
        }}
      />
      {!ownsLock && (
        <div className="lock-banner">
          <LockKeyhole size={16} />
          <span>Lesemodus: Ein anderer Tab steuert die Partie.</span>
          <button onClick={() => setTakeover(true)}>
            Steuerung übernehmen
          </button>
        </div>
      )}
      {error && (
        <div className="error-banner" role="alert">
          <AlertCircle size={20} />
          <div>
            {error}
            {rawError && (
              <button
                className="text-button"
                onClick={() =>
                  downloadFile(rawError, "nachtrat-beschaedigte-rohdaten.json")
                }
              >
                <Download size={15} />
                Rohdaten privat exportieren
              </button>
            )}
          </div>
          <button aria-label="Meldung schließen" onClick={() => setError(null)}>
            ×
          </button>
        </div>
      )}
      {deleting && (
        <Dialog
          title="Lokale Daten wirklich löschen?"
          onClose={() => setDeleting(false)}
        >
          <p>
            Die gespeicherte Partie, eure gespeicherte Gruppe und die Favoriten
            werden von diesem Browser entfernt. Exportiere vorher eine private
            Sicherung, wenn du die Partie behalten möchtest.
          </p>
          <button className="danger" onClick={remove}>
            Lokale Daten löschen
          </button>
        </Dialog>
      )}
      {newConfirm && (
        <Dialog
          title="Eine neue Geschichte beginnen?"
          onClose={() => setNewConfirm(false)}
        >
          <p>
            Die bisherige Partie bleibt während der Einrichtung erhalten. Erst
            beim verbindlichen Mischen wird sie ersetzt.
          </p>
          <button className="primary" onClick={() => newGame(true)}>
            Mit den bisherigen Namen einrichten
          </button>
          <button className="text-button" onClick={() => newGame()}>
            Ganz neu beginnen
          </button>
        </Dialog>
      )}
      {takeover && (
        <Dialog
          title="Steuerung in diesen Tab übernehmen?"
          onClose={() => setTakeover(false)}
        >
          <p>
            Der andere Tab verliert seinen Schreibzugriff. Unbestätigte Entwürfe
            dort werden nicht übernommen. Es gilt der zuletzt gespeicherte
            Stand.
          </p>
          <button
            className="primary"
            onClick={() => {
              channel.current?.postMessage("release");
              setTakeover(false);
              setTimeout(() => {
                const saved = readGame();
                setGame(saved.game);
                setError(saved.error);
                setLockAttempt((x) => x + 1);
              }, 250);
            }}
          >
            Steuerung übernehmen
          </button>
        </Dialog>
      )}
    </>
  );
}
