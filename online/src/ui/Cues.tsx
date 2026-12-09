import { useEffect, useRef } from "react";
import { Check, Eye, Moon } from "lucide-react";
import type { View } from "../client";
import { nightNames, roleInfo } from "../content/roles";
import type { NightStep } from "../game/types";
import { keepScreenOn, speak, stopSpeaking } from "./voice";

/** Öffentliche Meldungen der letzten Auflösung, für Anzeige und Erzähler. */
export function newsLines(v: View) {
  const pub = v.public,
    news = pub.news;
  if (!news || ["deal", "gameOver", "lobby"].includes(pub.phase)) return null;
  const name = (id: string) => pub.players.find((p) => p.id === id);
  const night = news.source === "night";
  const list = news.deaths.map((id) => {
    const p = name(id);
    return p
      ? p.name + (p.revealedRole ? ` (${roleInfo[p.revealedRole].name})` : "")
      : "";
  });
  const items = [
    news.spared
      ? `${name(news.spared)?.name} ist der Dorfdepp, bleibt am Leben und darf nicht mehr abstimmen.`
      : list.length
        ? `${night ? "Heute Nacht" : news.source === "day" ? "Vom Dorf abgewählt" : "Ausgeschieden"}: ${new Intl.ListFormat("de").format(list)}.`
        : night
          ? "Heute Nacht ist niemand gestorben."
          : "Bei der Abstimmung ist niemand ausgeschieden.",
  ];
  if (night && pub.morning.bearGrowl) items.push("Der Bär brummt!");
  if (night && pub.morning.ravenMark)
    items.push(
      `Der Rabe hat ${name(pub.morning.ravenMark)?.name} markiert: 2 Zusatzstimmen in der ersten Runde der nächsten Abstimmung.`,
    );
  return { night, items };
}

/** Drei ruhig pulsierende Punkte. */
export function Dots() {
  return (
    <span className="dots" aria-hidden="true">
      <span>.</span>
      <span>.</span>
      <span>.</span>
    </span>
  );
}

/** Sagt jeder Person in jeder Phase, was gerade zu tun ist. */
export function TurnStatus({
  v,
  busy,
  online,
  privateOpen,
  onOpenPrivate,
  onReady,
}: {
  v: View;
  busy: boolean;
  online: boolean;
  privateOpen: boolean;
  onOpenPrivate: () => void;
  onReady: () => void;
}) {
  const pub = v.public;
  const alive = !!v.private?.alive;
  // Tischgerät oder Spielleitung: keine eigene Rolle.
  const watcher = !v.self.playerId;
  const myTurn = !!v.task && !v.ownAction?.confirmed;
  const done = !!v.ownAction?.confirmed;
  const paused = !!pub.clock?.paused;
  const progress = pub.progress
    ? `${pub.progress.done} von ${pub.progress.total}`
    : null;
  const open = (
    <button
      className="primary"
      disabled={!online}
      onClick={() => {
        if (!privateOpen) onOpenPrivate();
        // Nach dem Öffnen direkt zur eigenen Auswahl springen.
        requestAnimationFrame(() =>
          document
            .getElementById("my-action")
            ?.scrollIntoView({ behavior: "smooth", block: "start" }),
        );
      }}
    >
      <Eye size={18} />{" "}
      {pub.phase === "deal" ? "Meine Karte ansehen" : "Zu meiner Aktion"}
    </button>
  );
  if (pub.phase === "night") {
    if (myTurn)
      return (
        <section
          id="turn-status"
          className="turn-status your-turn"
          aria-live="polite"
        >
          <strong>Du bist dran. Augen auf!</strong>
          <p>
            Triff deine Wahl in deiner privaten Ansicht. Danach wieder Augen zu.
          </p>
          {open}
        </section>
      );
    const needsReady =
      alive && pub.settings.mode === "auto" && !v.phaseReady && !paused;
    return (
      <section
        id="turn-status"
        className="turn-status sleeping"
        aria-live="polite"
      >
        <div className="sleep-sky" aria-hidden="true">
          <Moon size={34} strokeWidth={1.3} />
          <i />
          <i />
          <i />
        </div>
        <strong>Augen zu. Das Dorf schläft.</strong>
        {needsReady ? (
          <>
            <p>
              Tippe auf „Bereit“, auch ohne eigene Rolle. So sieht niemand, wer
              gerade wirklich handelt.
            </p>
            <button
              className="primary full"
              disabled={busy || !online}
              onClick={onReady}
            >
              <Check size={18} /> Für diese Phase bereit
            </button>
          </>
        ) : (
          <p>
            {watcher
              ? v.self.moderator
                ? "Du führst durch die Nacht"
                : "Die Nacht läuft. Das Tischgerät wacht über das Dorf"
              : !alive
                ? "Du bist ausgeschieden und schaust nur noch zu"
                : pub.settings.mode === "moderated"
                  ? "Die Spielleitung führt durch die Nacht"
                  : done || v.phaseReady
                    ? "Warten, bis das Dorf weiterschläft"
                    : "Die Nacht läuft"}
            <Dots />
          </p>
        )}
      </section>
    );
  }
  if (pub.phase === "deal")
    return myTurn ? (
      <section id="turn-status" className="turn-status your-turn">
        <strong>Lies deine Rolle in Ruhe.</strong>
        <p>Öffne deine private Ansicht, decke die Karte auf und bestätige.</p>
        {open}
      </section>
    ) : (
      <section
        id="turn-status"
        className="turn-status waiting"
        aria-live="polite"
      >
        <strong>
          Warten auf die anderen
          <Dots />
        </strong>
        {progress && <p>{progress} haben ihre Karte gelesen.</p>}
      </section>
    );
  if (pub.phase === "dayVote" || pub.phase === "mayorElection") {
    if (pub.clock?.closingAt != null)
      return (
        <section
          id="turn-status"
          className="turn-status waiting"
          aria-live="polite"
        >
          <strong>
            Alle haben abgestimmt. Gleich wird ausgewertet
            <Dots />
          </strong>
          <p>Bis dahin kannst du deine Stimme noch ändern.</p>
        </section>
      );
    return myTurn ? (
      <section id="turn-status" className="turn-status your-turn">
        <strong>Du bist dran: Gib deine Stimme ab.</strong>
        <p>Deine Stimme bleibt geheim, bis alle abgestimmt haben.</p>
        {open}
      </section>
    ) : (
      <section
        id="turn-status"
        className="turn-status waiting"
        aria-live="polite"
      >
        <strong>
          {done ? "Deine Stimme ist abgegeben. " : ""}Warten auf die anderen
          <Dots />
        </strong>
        {progress && <p>{progress} haben abgestimmt.</p>}
      </section>
    );
  }
  if (["resolution", "mayorDecision", "succession"].includes(pub.phase))
    return myTurn ? (
      <section id="turn-status" className="turn-status your-turn">
        <strong>Du bist dran: Deine Entscheidung.</strong>
        <p>Triff sie in deiner privaten Ansicht.</p>
        {open}
      </section>
    ) : (
      <section
        id="turn-status"
        className="turn-status waiting"
        aria-live="polite"
      >
        <strong>
          Warten auf eine Entscheidung
          <Dots />
        </strong>
      </section>
    );
  return null;
}

const NARRATOR_KEY = "nachtrat-narrator";
export const narratorEnabled = () =>
  typeof localStorage !== "undefined" &&
  localStorage.getItem(NARRATOR_KEY) === "on";
export function setNarrator(on: boolean) {
  localStorage.setItem(NARRATOR_KEY, on ? "on" : "off");
  stopSpeaking();
  // Der Klick schaltet die Sprachausgabe frei, besonders auf dem iPhone.
  if (on) speak("Der Erzähler ist bereit.");
}

const PLURAL: NightStep[] = ["werewolf", "lovers", "sisters"];
const sleepLine = (step: NightStep) =>
  `${nightNames[step]} ${PLURAL.includes(step) ? "schlafen" : "schläft"} wieder ein.`;
const RESULT: Record<string, string> = {
  village: "Das Dorf gewinnt!",
  wolves: "Die Wölfe gewinnen!",
  lovers: "Das Liebespaar gewinnt!",
  white: "Der Weiße Werwolf gewinnt allein!",
  jester: "Der Jester gewinnt!",
  draw: "Niemand gewinnt.",
  aborted: "Die Partie wurde beendet.",
};
type Seen = { phaseId: string | null; phase: string; step: NightStep | null };

/** Was der Erzähler beim Wechsel von einer Phase zur nächsten sagt. Nur Öffentliches. */
export function narration(prev: Seen, v: View): string[] {
  const pub = v.public,
    lines: string[] = [];
  const news = () => newsLines(v)?.items ?? [];
  const wasNight = prev.phase === "night" || prev.phase === "nightReview";
  const discussion = () =>
    pub.settings.discussionSeconds
      ? `Ihr habt jetzt ${pub.settings.discussionSeconds / 60} ${pub.settings.discussionSeconds === 60 ? "Minute" : "Minuten"} Zeit zu diskutieren. Wer ist verdächtig?`
      : "Diskutiert jetzt, wer verdächtig ist. Wenn ihr so weit seid, startet die Abstimmung.";
  if (prev.phase === "night" && prev.step && pub.step !== prev.step)
    lines.push(sleepLine(prev.step));
  switch (pub.phase) {
    case "deal":
      lines.push(
        "Willkommen in Nachtrat. Jeder schaut sich jetzt heimlich seine Rolle an und bestätigt sie auf dem Handy. Lasst euch Zeit.",
      );
      break;
    case "mayorElection":
      lines.push(
        prev.phase === "mayorElection"
          ? "Gleichstand. Stimmt noch einmal ab."
          : "Bevor die Nacht beginnt, wählt ihr einen Bürgermeister. Stimmt auf euren Handys ab.",
      );
      break;
    case "night":
      if (!wasNight) {
        if (["dayVote", "resolution", "mayorDecision"].includes(prev.phase))
          lines.push(...news());
        lines.push("Die Nacht bricht herein. Das ganze Dorf schläft ein.");
      }
      if (pub.call) lines.push(pub.call);
      break;
    case "nightIntro":
      if (["dayVote", "resolution", "mayorDecision"].includes(prev.phase))
        lines.push(...news());
      break;
    case "dayVote":
      lines.push(
        prev.phase === "dayVote"
          ? "Gleichstand. Es gibt eine Stichwahl zwischen den Führenden. Stimmt noch einmal ab."
          : "Die Diskussion ist vorbei. Stimmt jetzt geheim auf euren Handys ab.",
      );
      break;
    case "mayorDecision":
      lines.push("Gleichstand. Der Bürgermeister entscheidet.");
      break;
    case "succession":
      if (wasNight) lines.push("Es wird Tag. Das Dorf erwacht.", ...news());
      lines.push(
        "Der Bürgermeister ist ausgeschieden und bestimmt einen Nachfolger.",
      );
      break;
    case "resolution":
      if (wasNight) lines.push("Es wird Tag. Das Dorf erwacht.");
      lines.push("Ein Jäger ist gestorben und darf noch jemanden mitnehmen.");
      break;
    case "dayDiscussion":
      if (wasNight) lines.push("Es wird Tag. Das Dorf erwacht.", ...news());
      else if (prev.phase === "resolution") lines.push(...news());
      lines.push(discussion());
      break;
    case "gameOver":
      if (pub.result)
        lines.push(
          "Die Partie ist vorbei.",
          RESULT[pub.result.kind],
          pub.result.reason,
        );
      break;
  }
  return lines;
}

/**
 * Erzähler und Seitenführung bei jedem Phasenwechsel: Die Seite springt zum
 * Status, und auf dem Erzählgerät wird die neue Phase angesagt.
 */
export function useNarrator(v: View | null, on: boolean) {
  const last = useRef<Seen | null>(null);
  const warned = useRef("");
  useEffect(() => {
    void keepScreenOn(on);
    const visible = () => {
      if (on && document.visibilityState === "visible") void keepScreenOn(true);
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      document.removeEventListener("visibilitychange", visible);
      void keepScreenOn(false);
    };
  }, [on]);
  useEffect(() => {
    if (!v) return;
    const pub = v.public;
    const prev = last.current;
    last.current = { phaseId: pub.phaseId, phase: pub.phase, step: pub.step };
    // Beim ersten Laden oder Wiederverbinden nichts nachholen.
    if (!prev || prev.phaseId === pub.phaseId || !pub.phaseId) return;
    document
      .getElementById("turn-status")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (!on) return;
    const lines = narration(prev, v);
    if (!lines.length) return;
    stopSpeaking();
    lines.forEach(speak);
  }, [v, on]);
  // Diskussionszeit: eine Minute vorher und am Ende ansagen.
  const phaseId = v?.public.phaseId,
    deadline =
      v?.public.phase === "dayDiscussion" && !v.public.clock?.paused
        ? v.public.clock?.deadlineAt
        : null,
    serverNow = v?.serverNow;
  useEffect(() => {
    if (!on || !deadline || !serverNow) return;
    const offset = serverNow - Date.now();
    const id = setInterval(() => {
      const left = deadline - (Date.now() + offset);
      if (left <= 60000 && left > 55000 && warned.current !== phaseId + "60") {
        warned.current = phaseId + "60";
        speak("Noch eine Minute.");
      }
      if (left <= 0 && warned.current !== phaseId + "0") {
        warned.current = phaseId + "0";
        speak("Die Zeit ist um. Startet jetzt die Abstimmung.");
      }
    }, 1000);
    return () => clearInterval(id);
    // serverNow ändert sich bei jedem Abruf; die Frist bleibt gleich.
  }, [on, deadline, phaseId]);
}
