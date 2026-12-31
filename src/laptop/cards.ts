import {
  roleCard as sharedCard,
  thiefCard as sharedThiefCard,
  roleInfo,
} from "../content/roles";
import { houseRules, thiefSteals } from "../game/setup";
import type { Config, Role } from "../game/types";

const sisters =
  "In der ersten Nacht erkennt ihr einander. Ein Liebespaar oder ein späterer Seitenwechsel kann euer Siegziel ändern.";
export function roleCard(...args: Parameters<typeof sharedCard>) {
  // Bestiehlt der Dieb noch jemanden, sieht erst der endgültige Gaukler sein
  // Blatt. Sonst wüsste die bestohlene Person, welche Karten er hat.
  const [role, config, cards] = args;
  const hidden = role === "actor" && thiefSteals(config);
  const card = sharedCard(role, config, hidden ? [] : cards);
  if (args[0] === "sister") card.description = sisters;
  return card;
}
export function thiefCard(role: Role, config: Config) {
  const card = sharedThiefCard(role, config);
  if (role === "sister") card.text = sisters;
  return card;
}
export function timing(role: Role, config: Config) {
  if (role === "raven") return "Jede Nacht · nach der Hexe";
  if (role === "piper" && houseRules(config).piper === "silent")
    return "Jede Nacht · vor den Wölfen";
  return roleInfo[role].timing;
}
/** Nach dem Diebstahl: die neue Karte, vollständig mit Blatt und Ziel. */
export function newCard(role: Role, config: Config, actorCards: Role[]) {
  const card = sharedCard(role, config, actorCards);
  return {
    role,
    text: role === "sister" ? sisters : card.description,
    goal: card.goal,
  };
}
