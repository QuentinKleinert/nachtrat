import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Eye, Heart, LockKeyhole, Check } from "lucide-react";
import type { Player } from "../game/types";
import { roleInfo } from "../content/roles";
import type { RoleCard } from "../content/roles";
import { Brand, Eyebrow, RoleIcon } from "./common";
import { useArmed } from "./Pick";
/**
 * Beim Weitergeben zählt jeder Klick doppelt: Der Knopf ist kurz gesperrt,
 * damit ein Doppelklick nicht schon die Karte der nächsten Person zeigt.
 */
function CardButton({
  children,
  delay,
  onClick,
}: {
  children: ReactNode;
  delay: number;
  onClick: () => void;
}) {
  const armed = useArmed(delay);
  return (
    <button className="primary full" disabled={!armed} onClick={onClick}>
      {children}
    </button>
  );
}
export function RoleReveal({
  player,
  card,
  index,
  total,
  onUnderstood,
}: {
  player: Player;
  /** Text genau für die Hausregeln und Rollen dieser Partie. */
  card: RoleCard;
  index: number;
  total: number;
  onUnderstood: () => void;
}) {
  // Zwei Klicks: ansehen, dann verdecken und weitergeben. „hidden“ gibt es nur,
  // wenn das Fenster zwischendurch den Fokus verliert.
  const [stage, setStage] = useState<"handoff" | "shown" | "hidden">("handoff");
  useEffect(() => {
    const hide = () => setStage((s) => (s === "shown" ? "hidden" : s));
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    window.addEventListener("keydown", escape);
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("popstate", hide);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("popstate", hide);
    };
  }, []);
  const last = index + 1 === total;
  const done = last
    ? "Verstanden · verdecken, zum Moderator"
    : "Verstanden · verdecken & weitergeben";
  return (
    <div className="reveal-shell">
      <header className="topbar">
        <Brand />
        <span className="privacy-badge">
          <LockKeyhole size={14} /> Nur für dich
        </span>
      </header>
      <main className="reveal-main">
        <Eyebrow>
          Karte {index + 1} von {total}
        </Eyebrow>
        {/* Offen zählt nur die Karte: Sie bekommt den ganzen Platz. */}
        {stage === "shown" ? (
          <div className="secret-card open">
            <div className="card-title">
              <span className="role-icon large">
                <RoleIcon role={player.role} size={58} />
              </span>
              <div>
                <Eyebrow>{player.name}, du bist</Eyebrow>
                <h2>{roleInfo[player.role].name}</h2>
              </div>
            </div>
            <div className="card-text">
              <section>
                <strong>Das kannst du</strong>
                <p>{card.description}</p>
              </section>
              <section>
                <strong>So gewinnst du</strong>
                <p>{card.goal}</p>
              </section>
            </div>
            {card.love && (
              <p className="love-note">
                <Heart size={18} />
                <span>{card.love}</span>
              </p>
            )}
            <CardButton key="done" delay={1000} onClick={onUnderstood}>
              <Check size={18} />
              {done}
            </CardButton>
          </div>
        ) : (
          <>
            <h1>
              {stage === "handoff"
                ? `Bitte an ${player.name} weitergeben.`
                : `${player.name}, deine Karte ist verdeckt.`}
            </h1>
            <p className="lead">
              {stage === "handoff"
                ? "Erst antippen, wenn nur du auf den Bildschirm schaust."
                : "Das Fenster war kurz im Hintergrund. Deine Karte ist noch da."}
            </p>
            <div className="secret-card card-back">
              <div className="card-sigil">
                <RoleIcon role="werewolf" size={70} />
              </div>
              <span>NACHTRAT</span>
              <i>Jedes Gesicht hat ein Geheimnis.</i>
            </div>
            <div className="reveal-actions">
              <CardButton
                key={stage}
                delay={700}
                onClick={() => setStage("shown")}
              >
                <Eye size={18} />
                {stage === "handoff"
                  ? `Ich bin ${player.name} · Karte ansehen`
                  : "Karte wieder ansehen"}
              </CardButton>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
