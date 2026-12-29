import {
  roleCard as sharedCard,
  thiefCard as sharedThiefCard,
  roleInfo,
} from "../content/roles";
import type { Config, Role } from "../game/types";

const sisters =
  "In der ersten Nacht erkennt ihr einander. Ein Liebespaar oder ein späterer Seitenwechsel kann euer Siegziel ändern.";
export function roleCard(...args: Parameters<typeof sharedCard>) {
  const card = sharedCard(...args);
  if (args[0] === "sister") card.description = sisters;
  return card;
}
export function thiefCard(role: Role, config: Config) {
  const card = sharedThiefCard(role, config);
  if (role === "sister") card.text = sisters;
  return card;
}
export function timing(role: Role) {
  return role === "raven"
    ? "Jede Nacht · nach der Hexe"
    : roleInfo[role].timing;
}
