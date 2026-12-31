// Wird einer Person am Tisch gezeigt: so groß, dass sie es auch über den Tisch
// hinweg und im Dunkeln sofort lesen kann.
import { EyeOff } from "lucide-react";
import type { Role } from "../game/types";
import { roleInfo } from "../content/roles";
import { RoleIcon } from "./common";

export type PrivateMessage = {
  /** Nur bewusstes Schließen bestätigt das Zeigen, kein Fensterwechsel. */
  onDismiss?: () => void;
  /** Für wen: „Für die Seherin“. */
  title: string;
  /** Kleine Zeile über der Hauptaussage: „Anna ist“. */
  lead?: string;
  /** Die Hauptaussage, bildschirmfüllend. */
  big?: string;
  text?: string;
  icon?: Role;
  /** Karten zum Aussuchen, für Dieb und Gaukler. */
  cards?: { role: Role; text: string; goal?: string }[];
  /** Mehrere Personen mit ihrer Karte, für den Totengräber. */
  people?: { name: string; role: Role }[];
  /** Ergebnis einer erledigten Aktion: nach einer Unterbrechung erneut zeigbar. */
  result?: boolean;
};
/** So groß wie möglich, ohne dass ein Wort umbricht oder der Knopf verschwindet. */
export function bigSize(text: string) {
  const words = text.split(/\s+/);
  const longest = Math.max(5, ...words.map((w) => w.length));
  // Auch kurze Namen wie „Wildes Kind“ können auf zwei Zeilen umbrechen.
  const lines = Math.max(
    words.length > 1 ? 2 : 1,
    Math.ceil(text.length / Math.max(longest, 12)),
  );
  return `min(${(150 / longest).toFixed(1)}vw, ${(lines === 1 ? 30 : 38 / lines).toFixed(1)}vh)`;
}
export function PrivateScreen({
  message,
  onHide,
}: {
  message: PrivateMessage;
  onHide: () => void;
}) {
  return (
    <div className="private-full">
      <p className="private-for">{message.title}</p>
      <main>
        {message.icon && (
          <span className="private-icon">
            <RoleIcon role={message.icon} size={96} />
          </span>
        )}
        {message.lead && <p className="private-lead">{message.lead}</p>}
        {message.big && (
          <h1
            className="private-big"
            style={{ fontSize: bigSize(message.big) }}
          >
            {message.big}
          </h1>
        )}
        {message.cards && (
          <div className="private-cards">
            {message.cards.map(({ role, text, goal }, i) => (
              <section key={i}>
                {message.cards!.length > 1 && <span>Karte {i + 1}</span>}
                <h2>{roleInfo[role].name}</h2>
                <p>{text}</p>
                {goal && <p className="card-goal">{goal}</p>}
              </section>
            ))}
          </div>
        )}
        {message.people && (
          <ul className="private-people">
            {message.people.map((p) => (
              <li key={p.name}>
                <RoleIcon role={p.role} size={34} />
                <span>{p.name}</span>
                <strong>{roleInfo[p.role].name}</strong>
              </li>
            ))}
          </ul>
        )}
        {message.text && <p className="private-text">{message.text}</p>}
      </main>
      <button className="primary" onClick={onHide}>
        <EyeOff size={20} />
        Verbergen & zum Moderator
      </button>
    </div>
  );
}
