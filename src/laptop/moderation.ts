import { getNightSchedule, pack, partner, teamOf } from "../game/rules";
import { nightNames } from "../content/roles";
import { houseRules } from "../game/setup";
import type {
  Config,
  GameCore,
  GameState,
  NightStep,
  Player,
} from "../game/types";

// Öffentliche Sätze hängen nur vom Aufruf ab. Weder Namen noch die Anzahl
// möglicher Ziele oder verfügbare Kräfte dürfen den Scheinaufruf verraten.
const wakeCalls: Record<NightStep, string> = {
  stolen: "Wen ich gerade angetippt habe, der öffnet kurz die Augen.",
  gravedigger:
    "Der Totengräber erwacht. Ich zeige dir die Karten der Verstorbenen.",
  guest: "Der Nachtgast erwacht und sucht sich ein Haus für diese Nacht.",
  thief: "Der Dieb erwacht und sieht sich die Karten an.",
  wolfHound:
    "Der Wolfshund erwacht. Daumen hoch für das Dorf, Daumen runter für die Wölfe.",
  cupid: "Amor erwacht und zeigt auf zwei Personen.",
  lovers:
    "Wen ich gerade angetippt habe, der ist verliebt. Öffnet jetzt die Augen und seht euch an.",
  wildChild: "Das Wilde Kind erwacht und wählt sein Vorbild.",
  sisters: "Die Schwestern erwachen und sehen sich um.",
  judge: "Der Stotternde Richter erwacht und zeigt mir sein geheimes Zeichen.",
  seer: "Die Seherin erwacht und darf eine Person prüfen.",
  fox: "Der Fuchs erwacht und darf nach Wölfen wittern.",
  actor: "Der Gaukler erwacht und darf eine Karte spielen.",
  bodyguard: "Der Leibwächter erwacht und darf eine Person schützen.",
  werewolf: "Die Wölfe erwachen und einigen sich lautlos auf ein Opfer.",
  urwolf: "Der Urwolf erwacht und trifft seine Wahl.",
  bigBadWolf: "Der Große böse Wolf erwacht und trifft seine Wahl.",
  whiteWolf: "Der Weiße Werwolf erwacht und darf einen anderen Wolf reißen.",
  // Jede Nacht dieselben Fragen, auch wenn ein Trank verbraucht ist. Sonst
  // hören die Wölfe, was die Hexe noch hat.
  witch:
    "Die Hexe erwacht. Ich zeige dir das Opfer der Wölfe. Möchtest du es heilen? Möchtest du jemanden vergiften?",
  raven: "Der Rabe erwacht und darf eine Person markieren.",
  piper: "Der Flötenspieler erwacht und trifft seine Wahl.",
  charmed:
    "Alle, die ich gerade angetippt habe, sind verzaubert. Öffnet jetzt die Augen und schaut euch um.",
};
/**
 * Der Aufruf hängt nur von den angekündigten Regeln ab. Ob eine Rolle fehlt, tot
 * ist oder heute mehr darf als sonst, ist nicht zu hören.
 */
export function wakeCall(c: Config, step: NightStep) {
  const rules = houseRules(c);
  if (step === "thief" && rules.thief === "steal")
    return "Der Dieb erwacht und zeigt auf eine Person.";
  if (step === "piper" && rules.piper === "silent")
    return "Der Flötenspieler erwacht und zeigt auf eine Person.";
  if (step === "werewolf" && rules.cubs)
    return "Die Wölfe erwachen. Ich zeige euch, wie viele Häuser ihr heute angreift. Einigt euch lautlos.";
  return wakeCalls[step];
}
const plural: NightStep[] = ["werewolf", "lovers", "sisters", "charmed"];
export const verb = (step: NightStep, one: string, many: string) =>
  plural.includes(step) ? many : one;
/** Beginnt den nächsten Aufruf: „Die Seherin schließt wieder die Augen.“ */
export const sleepCall = (step: NightStep) =>
  `${nightNames[step]} ${verb(step, "schließt", "schließen")} wieder die Augen.`;
export const needsSignal = (step: NightStep) =>
  step === "stolen" || step === "lovers" || step === "charmed";

function phantomReason(s: GameCore, step: NightStep) {
  if (step === "lovers") return "Amor hat kein Paar verbunden.";
  if (step === "werewolf") return "Kein Mitglied des Rudels ist mehr im Spiel.";
  const role =
    step === "charmed"
      ? "piper"
      : step === "sisters"
        ? "sister"
        : step === "stolen"
          ? "thief"
          : step;
  if (step === "stolen") return "Heute hat niemand gestohlen.";
  const person = s.players.find((p) => p.role === role);
  if (!person) {
    if (s.omittedRoles.some((r) => r === role))
      return "Diese Rolle wurde beim Mischen ausgelassen.";
    return "Diese Rolle wurde nicht übernommen und liegt in der Reserve.";
  }
  if (!person.alive)
    return step === "charmed"
      ? "Der Flötenspieler ist ausgeschieden. Auch früher Verzauberte bleiben heute still."
      : `${person.name} ist ausgeschieden.`;
  const who = person.name;
  switch (step) {
    case "fox":
      return `${who} hat die Spürnase verloren.`;
    case "urwolf":
      return `${who} hat die Infektion bereits eingesetzt.`;
    case "bigBadWolf":
      return `${who} darf nicht mehr allein jagen. Ein Wolf ist ausgeschieden.`;
    case "actor":
      return `${who} hat alle Karten gespielt.`;
    case "charmed":
      return "Niemand im Spiel ist verzaubert.";
    case "piper":
      if (teamOf(s, person) === "lovers")
        return `${who} spielt im Paar-Team und verzaubert niemanden mehr.`;
      if (teamOf(s, person) === "wolves")
        return `${who} gehört zum Rudel und verzaubert niemanden mehr.`;
      return "Alle übrigen Lebenden sind schon verzaubert.";
    default:
      return "Heute ist keine Aktion möglich.";
  }
}

/** Die Reihenfolge und der Aktivstatus kommen ausschließlich aus der Engine. */
export function nightGuide(s: GameCore) {
  const schedule = getNightSchedule(s);
  const index = schedule.findIndex((x) => x.step === s.nightStep);
  const item = schedule[index];
  const { step, phantom } = item;
  const actors = phantom
    ? []
    : step === "werewolf"
      ? pack(s)
      : s.players.filter(
          (p) =>
            p.alive &&
            (step === "stolen"
              ? p.id === s.theft?.target
              : step === "lovers"
                ? s.lovers?.includes(p.id)
                : step === "sisters"
                  ? p.role === "sister"
                  : step === "charmed"
                    ? s.charmed.includes(p.id)
                    : p.id === item.actorId),
        );
  return {
    item,
    actors,
    number: index + 1,
    total: schedule.length,
    previous: schedule[index - 1]?.step,
    reason: phantom ? phantomReason(s, step) : null,
  };
}

/** Ein Verliebter jagt mit: Was darf das Rudel mit dem Partner machen? */
export function loveHint(s: GameCore) {
  const wolves = pack(s);
  const wolf = wolves.find((w) => {
    const other = s.players.find((p) => p.id === partner(s, w.id));
    return other?.alive && !wolves.includes(other);
  });
  if (!wolf) return null;
  const other = s.players.find((p) => p.id === partner(s, wolf.id))!;
  return wolves.length > 1
    ? `${wolf.name} ist in ${other.name} verliebt. Das Rudel darf ${other.name} trotzdem wählen. Dann sterben beide.`
    : `${other.name} steht nicht zur Wahl: ${wolf.name} ist verliebt und darf dem eigenen Partner nicht schaden.`;
}

// Bei zwei gleichzeitigen Wechseln bekommt jede Person nur ihre eigene Karte.
export function privateNotices(s: GameCore) {
  const notices: { person: Player; kind: "wolf" | "partner" }[] = [];
  for (const person of s.players) {
    if (!person.alive || !s.newlyConverted.includes(person.id)) continue;
    notices.push({ person, kind: "wolf" });
    if (s.config.cupidMode !== "mixed") continue;
    const other = s.players.find(
      (p) => p.alive && p.id === partner(s, person.id),
    );
    if (other && !s.newlyConverted.includes(other.id))
      notices.push({ person: other, kind: "partner" });
  }
  return notices;
}

// Ein Schuss und etwaige Liebestode gehören in dieselbe neue Ansage.
// Die gespeicherte Historie übersteht Neuladen und Rückgängig.
export function deathGroups(s: GameState) {
  const res = s.resolution!;
  const before = s.undoHistory.at(-1)?.resolution;
  const previous =
    res.announced && before?.announced
      ? before.deaths
      : res.announced
        ? res.deaths.filter((id) => {
            const cause = (key: string | null) =>
              s.players.find((p) => p.id === key)?.deathRecord?.causes;
            return (
              !cause(id)?.includes("hunter_shot") &&
              !(
                cause(id)?.includes("heartbreak") &&
                cause(partner(s, id))?.includes("hunter_shot")
              )
            );
          })
        : [];
  return { previous, fresh: res.deaths.filter((id) => !previous.includes(id)) };
}
