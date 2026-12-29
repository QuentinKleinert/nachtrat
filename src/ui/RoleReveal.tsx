import { useEffect, useState } from "react";
import { Eye, EyeOff, ArrowRight, LockKeyhole, Check } from "lucide-react";
import type { Player } from "../game/types";
import { roleInfo } from "../content/roles";
import { Brand, Eyebrow, RoleIcon } from "./common";
export function RoleReveal({
  player,
  index,
  total,
  onUnderstood,
}: {
  player: Player;
  index: number;
  total: number;
  onUnderstood: () => void;
}) {
  const [stage, setStage] = useState<"handoff" | "ready" | "shown" | "hidden">(
    "handoff",
  );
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
  const info = roleInfo[player.role];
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
        {stage !== "shown" && (
          <>
            <h1>
              {stage === "handoff"
                ? `Bitte an ${player.name} weitergeben.`
                : `${player.name}, das bleibt unter uns.`}
            </h1>
            <p className="lead">
              {stage === "handoff"
                ? "Erst übernehmen, wenn nur du auf den Bildschirm schaust."
                : "Lies in Ruhe. Die Karte bleibt offen, bis du sie verdeckst."}
            </p>
          </>
        )}
        {stage === "shown" ? (
          <div className="secret-card open">
            <span className="role-icon large">
              <RoleIcon role={player.role} size={58} />
            </span>
            <Eyebrow>Deine Rolle</Eyebrow>
            <h2>{info.name}</h2>
            <p>{info.description}</p>
            <div className="goal-note">
              <strong>Dein vorläufiges Ziel</strong>
              <p>{info.goal}</p>
              <p className="small">
                Ein späteres Liebespaar kann dein Siegziel ändern.
              </p>
            </div>
            <button className="primary full" onClick={() => setStage("hidden")}>
              <EyeOff size={18} />
              Karte verbergen
            </button>
          </div>
        ) : (
          <div className="secret-card card-back">
            <div className="card-sigil">
              <RoleIcon role="werewolf" size={70} />
            </div>
            <span>NACHTRAT</span>
            <i>Jedes Gesicht hat ein Geheimnis.</i>
          </div>
        )}
        <div className="reveal-actions">
          {stage === "handoff" && (
            <button className="primary" onClick={() => setStage("ready")}>
              Ich bin {player.name}
              <ArrowRight size={18} />
            </button>
          )}
          {stage === "ready" && (
            <button className="primary" onClick={() => setStage("shown")}>
              <Eye size={18} />
              Rolle anzeigen
            </button>
          )}
          {stage === "hidden" && (
            <>
              <p className="muted">Die Karte ist wieder sicher verdeckt.</p>
              <button className="secondary" onClick={() => setStage("shown")}>
                <Eye size={18} />
                Nochmal ansehen
              </button>
              <button className="primary" onClick={onUnderstood}>
                <Check size={18} />
                Verstanden ·{" "}
                {index + 1 === total ? "zum Moderator" : "weitergeben"}
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
