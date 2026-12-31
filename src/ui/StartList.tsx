import { ArrowRight } from "lucide-react";
import type { Player } from "../game/types";
import { startList } from "../laptop/announce";
import { Brand, Eyebrow, RoleIcon } from "./common";
import { useClickGuard } from "./Pick";
/** Einmal vor dem Austeilen für alle: welche Karten im Spiel sind. */
export function StartList({
  players,
  onDone,
}: {
  players: Player[];
  onDone: () => void;
}) {
  const guard = useClickGuard();
  return (
    <div className="reveal-shell">
      <header className="topbar">
        <Brand />
      </header>
      <main className="reveal-main start-list">
        <Eyebrow>Für alle sichtbar</Eyebrow>
        <h1>Diese Karten sind im Spiel.</h1>
        <p className="lead">Wer welche hat, bleibt geheim.</p>
        <ul>
          {startList(players).map(({ role, name, count }) => (
            <li key={role}>
              <RoleIcon role={role} size={22} />
              <b>{count} ×</b> {name}
            </li>
          ))}
        </ul>
        <div className="reveal-actions">
          <button className="primary" {...guard(onDone)}>
            Karten austeilen
            <ArrowRight size={18} />
          </button>
        </div>
      </main>
    </div>
  );
}
