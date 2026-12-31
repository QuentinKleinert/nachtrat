import type { ReactNode } from "react";
import type { Player } from "../game/types";
import { useDraft } from "./Drafts";
import type { PrivateMessage } from "./PrivateScreen";

export type Notice = {
  person: Player;
  /** Nur für den Moderator: was diese Person erfährt. */
  text: string;
  button: string;
  icon: ReactNode;
  message: PrivateMessage;
};
/**
 * Private Mitteilungen einzeln zustellen. Abgehakt ist eine Person erst, wenn
 * ihre Karte bewusst geschlossen wurde. Ein Fensterwechsel zählt nicht.
 */
export function Recipients({
  notices,
  showPrivate,
}: {
  notices: Notice[];
  showPrivate: (message: PrivateMessage) => void;
}) {
  const [informed, setInformed] = useDraft("informed", []);
  return notices.map(({ person, text, button, icon, message }) => {
    const done = informed.includes(person.id);
    const mark = () => setInformed([...new Set([...informed, person.id])]);
    return (
      <div key={person.id} className="notice-recipient">
        <p>{text}</p>
        <div className="button-row">
          <button
            className="secondary"
            onClick={() => showPrivate({ ...message, onDismiss: mark })}
          >
            {icon}
            {button}
          </button>
          <label className="notice-check">
            <input
              type="checkbox"
              checked={done}
              aria-label={person.name + " informiert"}
              onChange={() =>
                done
                  ? setInformed(informed.filter((id) => id !== person.id))
                  : mark()
              }
            />
            {done ? "Informiert" : "Schon persönlich informiert"}
          </label>
        </div>
      </div>
    );
  });
}
