import { useEffect, useState } from "react";
import { Moon, Sun, LockKeyhole, Crown, PawPrint, Bird } from "lucide-react";
import type { PublicView } from "../game/rules";
import { Brand, Eyebrow, Landscape } from "./common";
export function TimerDisplay({
  timer,
}: {
  timer: { remaining: number; endsAt: number | null };
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const secs =
    timer.endsAt === null
      ? timer.remaining
      : Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
  return (
    <span className="timer-digits">
      {Math.floor(secs / 60)
        .toString()
        .padStart(2, "0")}
      <span>:</span>
      {(secs % 60).toString().padStart(2, "0")}
    </span>
  );
}
export function PublicScreen({
  view,
  onReturn,
}: {
  view: PublicView;
  onReturn: () => void;
}) {
  const night = ["night", "nightIntro", "nightReview"].includes(view.phase);
  const resolution = view.phase === "resolution";
  return (
    <div className="public-shell">
      <header className="topbar">
        <Brand />
        <button className="secondary" onClick={onReturn}>
          <LockKeyhole size={16} />
          Zum Moderator
        </button>
      </header>
      <main className="public-main">
        <Eyebrow>
          Gemeinsam im Dorf ·{" "}
          {night
            ? `Nacht ${view.phase === "nightIntro" ? view.round + 1 : view.round}`
            : `Tag ${view.day}`}
        </Eyebrow>
        {night ? (
          <>
            <Moon className="public-moon" size={55} strokeWidth={1} />
            <h1>Das Dorf schläft.</h1>
            <p className="lead public-call">
              {view.nightCall ?? "Alle schließen die Augen. Die Nacht beginnt."}
            </p>
            <Landscape compact />
          </>
        ) : resolution ? (
          <>
            <Sun className="gold" size={42} />
            <h1>
              {view.morning.spared
                ? "Ein Irrtum des Dorfes."
                : view.deaths.length
                  ? "Wir nehmen Abschied."
                  : "Alle sind noch da."}
            </h1>
            <p className="lead">
              {view.morning.spared
                ? `${view.morning.spared} ist der Dorfdepp, bleibt am Leben und darf nicht mehr abstimmen.`
                : view.deaths.length
                  ? "Diese Personen sind ausgeschieden."
                  : "Heute ist niemand ausgeschieden."}
            </p>
            <div className="public-deaths">
              {view.deaths.map((p) => (
                <div key={p.name}>
                  <h2>{p.name}</h2>
                  {p.revealedRole && <span>{p.revealedRole}</span>}
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <Sun className="gold" size={42} />
            <h1>Wem vertraut ihr?</h1>
            {view.phase === "dayDiscussion" && view.timer.enabled && (
              <div className="public-timer">
                <TimerDisplay timer={view.timer} />
              </div>
            )}
            <p className="lead">
              Hört zu. Stellt Fragen. Nicht jede Geschichte ist wahr.
            </p>
          </>
        )}
        {!night && (view.morning.bearGrowl || view.morning.ravenMark) && (
          <div className="morning-news">
            {view.morning.bearGrowl && (
              <p>
                <PawPrint size={18} /> Der Bär brummt!
              </p>
            )}
            {view.morning.ravenMark && (
              <p>
                <Bird size={18} /> Der Rabe hat {view.morning.ravenMark}{" "}
                markiert: 2 Zusatzstimmen bei der nächsten Abstimmung.
              </p>
            )}
          </div>
        )}
        {!night && (
          <>
            <div className="chips public-players">
              {view.players
                .filter((p) => p.alive)
                .map((p) => (
                  <span key={p.id}>
                    {p.mayor && <Crown size={16} />} {p.name}
                    {p.silenced && " · ohne Stimme"}
                  </span>
                ))}
            </div>
            {view.lastVote.length > 0 && (
              <section className="public-tally">
                <h2>Bestätigte Stimmen</h2>
                {view.lastVote.map((v) => (
                  <span key={v.name}>
                    {v.name} <b>{v.count}</b>
                  </span>
                ))}
              </section>
            )}
          </>
        )}
      </main>
      <footer className="public-footer">
        Die Nacht hat viele Geheimnisse. Dieser Bildschirm verrät keines.
      </footer>
    </div>
  );
}
