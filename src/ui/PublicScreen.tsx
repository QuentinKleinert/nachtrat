import { useEffect, useState } from "react";
import { Moon, Sun, LockKeyhole, Crown, PawPrint, Bird } from "lucide-react";
import type { PublicView } from "../laptop/game";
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
  waiting,
  onReturn,
}: {
  view: PublicView;
  waiting: boolean;
  onReturn: () => void;
}) {
  const night = ["night", "nightIntro", "nightReview"].includes(view.phase);
  const resolution = view.phase === "resolution";
  const vote = view.vote;
  const votingTitle =
    view.phase === "mayorDecision"
      ? "Der Bürgermeister entscheidet."
      : vote?.runoff
        ? view.phase === "mayorElection"
          ? "Stichwahl zum Bürgermeister"
          : "Stichwahl im Dorf"
        : view.phase === "mayorElection"
          ? "Wer führt euren Dorfrat?"
          : "Das Dorf stimmt ab.";
  const showMorning =
    !night &&
    !view.followUp &&
    !view.result &&
    (view.morning.bearGrowl || view.morning.ravenMark);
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
        {waiting ? (
          <>
            <Moon className="public-moon" size={55} strokeWidth={1} />
            <h1>Bitte wartet auf das Zeichen der Spielleitung.</h1>
            <Landscape compact />
          </>
        ) : (
          <>
            <Eyebrow>
              Gemeinsam im Dorf ·{" "}
              {view.result
                ? "Spielende"
                : view.prelude
                  ? "Vor dem ersten Tag"
                  : night
                    ? `Nacht ${view.phase === "nightIntro" ? view.round + 1 : view.round}`
                    : `Tag ${view.day}`}
            </Eyebrow>
            {view.result ? (
              <>
                <Crown size={48} className="gold" />
                <h1>{view.result.title}</h1>
                {view.result.winners.length > 0 && (
                  <p className="winner-names">
                    {view.result.winners.join(" · ")}
                  </p>
                )}
              </>
            ) : vote ? (
              <>
                <Sun className="gold" size={42} />
                <h1>{votingTitle}</h1>
                <p className="lead">
                  {view.phase === "mayorDecision"
                    ? "Diese Personen liegen gleichauf."
                    : vote.runoff
                      ? "Wählt nur unter den folgenden Personen oder enthaltet euch."
                      : "Zeigt gleichzeitig auf eine Person oder enthaltet euch."}
                </p>
                <div className="chips public-players public-candidates">
                  {vote.candidates.map((name) => (
                    <span key={name}>{name}</span>
                  ))}
                </div>
              </>
            ) : view.phase === "succession" ? (
              <>
                <Crown className="gold" size={42} />
                <h1>Das Amt wird weitergegeben.</h1>
                <p className="lead">Wer übernimmt das Bürgermeisteramt?</p>
              </>
            ) : night ? (
              <>
                <Moon className="public-moon" size={55} strokeWidth={1} />
                <h1>
                  {view.phase === "nightIntro"
                    ? "Das Dorf wartet."
                    : "Das Dorf schläft."}
                </h1>
                <p className="lead public-call">
                  {view.nightCall ??
                    (view.phase === "nightReview"
                      ? "Das Dorf schläft noch. Bitte lasst die Augen geschlossen."
                      : "Bitte wartet auf das Zeichen der Spielleitung.")}
                </p>
                <Landscape compact />
              </>
            ) : resolution ? (
              <>
                <Sun className="gold" size={42} />
                <h1>
                  {view.followUp
                    ? "Die Entscheidung geht weiter."
                    : view.morning.spared
                      ? "Ein Irrtum des Dorfes."
                      : view.deaths.length
                        ? "Wir nehmen Abschied."
                        : "Alle sind noch da."}
                </h1>
                <p className="lead">
                  {view.followUp
                    ? view.deaths.length
                      ? "Neu ausgeschieden"
                      : "Bisher ist niemand zusätzlich ausgeschieden."
                    : view.morning.spared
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
            {showMorning && (
              <div className="morning-news">
                {view.morning.bearGrowl && (
                  <p>
                    <PawPrint size={18} /> Beim Erwachen hat der Bär gebrummt.
                  </p>
                )}
                {view.morning.ravenMark && (
                  <p>
                    <Bird size={18} /> Der Rabe hat {view.morning.ravenMark}{" "}
                    markiert. Das zählt als zwei Stimmen im ersten Wahlgang der
                    Tagesabstimmung.
                  </p>
                )}
              </div>
            )}
            {!night && !view.result && (
              <>
                {!vote && (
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
                )}
                {view.lastVote.length > 0 &&
                  (!vote || vote.runoff || view.phase === "mayorDecision") && (
                    <section className="public-tally">
                      <h2>
                        {vote?.runoff
                          ? "Stimmen aus dem ersten Wahlgang"
                          : "Bestätigte Stimmen"}
                      </h2>
                      {view.lastVote.map((v) => (
                        <span key={v.name}>
                          {v.name} <b>{v.count}</b>
                        </span>
                      ))}
                    </section>
                  )}
              </>
            )}
          </>
        )}
      </main>
      {view.startList && !night && (
        <p className="public-start">
          Am Anfang im Spiel:{" "}
          {view.startList.map((x) => `${x.count} × ${x.name}`).join(" · ")}
        </p>
      )}
      <footer className="public-footer">
        Die Nacht hat viele Geheimnisse. Dieser Bildschirm verrät keines.
      </footer>
    </div>
  );
}
