import { useEffect, useRef } from "react";
import { Check, Eye, Moon } from "lucide-react";
import type { View } from "../client";
import { roleInfo } from "../content/roles";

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

const DAY_PHASES = ["resolution", "dayDiscussion", "dayVote", "mayorElection"];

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
            {!alive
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
  if (on) speak("Der Erzähler ist bereit.");
  else if ("speechSynthesis" in window) speechSynthesis.cancel();
}
export function speak(text: string) {
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "de-DE";
  u.rate = 0.95;
  speechSynthesis.speak(u);
}
function vibrate(pattern: number | number[]) {
  try {
    if ("vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    /* nicht unterstützt */
  }
}

/**
 * Vibration und Erzähler bei jedem Phasenwechsel. Alle Handys reagieren
 * gleich, damit niemand an der eigenen Vibration erkennt, wer gerade dran ist.
 */
export function useCues(v: View | null, narrator: boolean) {
  const last = useRef<{ phaseId: string | null; phase: string } | null>(null);
  useEffect(() => {
    if (!v) return;
    const pub = v.public;
    const prev = last.current;
    last.current = { phaseId: pub.phaseId, phase: pub.phase };
    // Beim ersten Laden oder Wiederverbinden nichts nachholen.
    if (!prev || prev.phaseId === pub.phaseId || !pub.phaseId) return;
    // Neuer Schritt: Den Status oben zeigen, egal wo man gerade war.
    document
      .getElementById("turn-status")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
    const lines: string[] = [];
    const wasNight = prev.phase === "night";
    if (pub.phase === "night") {
      vibrate(150);
      if (!wasNight) {
        const decided = newsLines(v);
        if (decided && !decided.night) lines.push(...decided.items);
        lines.push("Die Nacht beginnt. Alle schließen die Augen.");
      }
      if (pub.call) lines.push(pub.call);
    } else if (wasNight && DAY_PHASES.includes(pub.phase)) {
      vibrate([90, 70, 90]);
      lines.push("Das Dorf erwacht.");
      lines.push(...(newsLines(v)?.items ?? []));
    } else if (pub.phase === "dayVote") {
      vibrate(150);
      lines.push(
        prev.phase === "dayVote"
          ? "Stichwahl. Stimmt noch einmal ab."
          : "Die Abstimmung beginnt. Stimmt jetzt auf euren Handys ab.",
      );
    } else if (pub.phase === "mayorElection") {
      vibrate(150);
      lines.push("Wählt euren Bürgermeister.");
    } else if (pub.phase === "gameOver" && pub.result) {
      vibrate([90, 70, 90, 70, 90]);
      lines.push("Die Partie ist vorbei.", pub.result.reason);
    }
    if (narrator && lines.length) {
      if ("speechSynthesis" in window) speechSynthesis.cancel();
      lines.forEach(speak);
    }
  }, [v, narrator]);
}
