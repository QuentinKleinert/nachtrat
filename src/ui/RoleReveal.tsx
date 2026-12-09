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
  const [seconds, setSeconds] = useState(15);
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
  useEffect(() => {
    if (stage !== "shown") return;
    const end = Date.now() + 15000;
    const timer = setInterval(() => {
      const rest = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setSeconds(rest);
      if (rest === 0) setStage("hidden");
    }, 200);
    return () => clearInterval(timer);
  }, [stage]);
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
        <h1>
          {stage === "handoff"
            ? `Bitte an ${player.name} weitergeben.`
            : `${player.name}, das bleibt unter uns.`}
        </h1>
        <p className="lead">
          {stage === "handoff"
            ? "Erst übernehmen, wenn nur du auf den Bildschirm schaust."
            : "Deine Karte wird nach 15 Sekunden automatisch verdeckt."}
        </p>
        {stage === "shown" ? (
          <div className="secret-card">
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
              Karte verbergen · {seconds}s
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
            <button
              className="primary"
              onClick={() => {
                setSeconds(15);
                setStage("shown");
              }}
            >
              <Eye size={18} />
              Rolle anzeigen
            </button>
          )}
          {stage === "hidden" && (
            <>
              <p className="muted">Die Karte ist wieder sicher verdeckt.</p>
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
