import type { Role, NightStep } from "../game/types";
export const roleInfo: Record<
  Role,
  {
    name: string;
    team: string;
    timing: string;
    icon: string;
    description: string;
    goal: string;
  }
> = {
  werewolf: {
    name: "Werwolf",
    team: "Wölfe",
    timing: "Jede Nacht · nach dem Leibwächter",
    icon: "wolf",
    description:
      "Einigt euch nachts auf eine lebende Person, die kein Wolf ist. Ohne Einigung gibt es keinen Angriff.",
    goal: "Gewinne, wenn nur noch Mitglieder des normalen Wolfteams leben. Gleichzahl genügt nicht.",
  },
  villager: {
    name: "Dorfbewohner",
    team: "Dorf",
    timing: "Tagsüber",
    icon: "house",
    description: "Höre genau zu, diskutiere und stimme ab. Nachts schläfst du.",
    goal: "Gewinne mit dem Dorf, sobald keine Wölfe und kein eigenständiges Paar-Team mehr leben.",
  },
  seer: {
    name: "Seherin",
    team: "Dorf",
    timing: "Jede Nacht · vor dem Leibwächter",
    icon: "eye",
    description:
      "Prüfe pro Nacht eine andere lebende Person. Du erfährst ihre aktuelle Rolle oder „Werwolf / kein Werwolf“, je nach Hausregel.",
    goal: "Du gewinnst mit dem Dorf.",
  },
  witch: {
    name: "Hexe",
    team: "Dorf",
    timing: "Jede Nacht · nach den Wölfen",
    icon: "flask",
    description:
      "Ein Heiltrank und ein Gifttrank für die ganze Partie. Beide dürfen in derselben Nacht benutzt werden, auch auf dich selbst. Nach verbrauchter Heilung erfährst du das Wolfsziel nicht mehr.",
    goal: "Du gewinnst mit dem Dorf. Gift und Wolfsangriff werden unabhängig aufgelöst.",
  },
  hunter: {
    name: "Jäger",
    team: "Dorf",
    timing: "Einmal · bei jedem eigenen Tod",
    icon: "target",
    description:
      "Wenn du stirbst, darfst du genau eine noch lebende Person mitnehmen oder verzichten. Dein Liebespartner ist kein gültiges Ziel.",
    goal: "Du gewinnst mit dem Dorf – auch wenn du zuvor stirbst.",
  },
  cupid: {
    name: "Amor",
    team: "Dorf",
    timing: "Nur Nacht 1 · nach dem Dieb",
    icon: "heart",
    description:
      "Verbinde zwei unterschiedliche Personen. Du darfst selbst dabei sein. Stirbt eine, stirbt die andere mit. Dein eigener Sieg ändert sich durch das Verkuppeln allein nicht.",
    goal: "Du gewinnst mit dem Dorf, außer du gehörst selbst zu einem eigenständigen Paar-Team.",
  },
  thief: {
    name: "Dieb",
    team: "Dorf",
    timing: "Nur Nacht 1 · als Erstes",
    icon: "key",
    description:
      "Sieh dir die zwei Reservekarten an. Übernimm eine davon oder bleibe Dieb. Neue Fähigkeiten gelten sofort; als Dieb hast du danach keine Nachtaktion.",
    goal: "Deine endgültige Rolle bestimmt dein Team. Ohne Tausch gewinnst du mit dem Dorf.",
  },
  bodyguard: {
    name: "Leibwächter",
    team: "Dorf",
    timing: "Jede Nacht · vor den Wölfen",
    icon: "shield",
    description:
      "Schütze eine lebende Person vor dem Wolfsangriff, auch dich selbst. Wähle nie das Ziel der unmittelbar vorherigen Nacht. Gift und andere Todesursachen werden nicht verhindert.",
    goal: "Du gewinnst mit dem Dorf.",
  },
  jester: {
    name: "Jester",
    team: "Neutral",
    timing: "Keine Nachtaktion",
    icon: "jester",
    description:
      "Gewinne allein, wenn du direkt durch die reguläre Tagesabstimmung ausscheidest. Andere Todesursachen zählen nicht. In einem eigenständigen Paar-Team ersetzt das Paarziel deinen Solosieg.",
    goal: "Im Modus „Nur verbunden“ bleibt dein Abstimmungssieg erhalten und hat nach allen Todesfolgen Vorrang, auch wenn dein Partner mitstirbt.",
  },
};
export const calls: Record<NightStep, string> = {
  thief:
    "Der Dieb erwacht und betrachtet seine Möglichkeiten. Danach schließt er wieder die Augen.",
  cupid:
    "Amor erwacht und verbindet zwei Schicksale. Danach schließt Amor wieder die Augen.",
  lovers:
    "Die Verliebten erwachen und erkennen einander. Danach schließen beide wieder die Augen.",
  seer: "Die Seherin darf jetzt prüfen. Danach bitte wieder die Augen schließen.",
  bodyguard:
    "Der Leibwächter erwacht und schützt eine Person. Danach schließt er wieder die Augen.",
  werewolf:
    "Die Wölfe erwachen. Das Rudel einigt sich auf eine Person. Danach schließen alle Wölfe wieder die Augen.",
  witch:
    "Die Hexe erwacht und entscheidet über ihre verbliebenen Tränke. Danach schließt sie wieder die Augen.",
};
export const nightNames: Record<NightStep, string> = {
  thief: "Der Dieb",
  cupid: "Amor",
  lovers: "Die Verliebten",
  seer: "Die Seherin",
  bodyguard: "Der Leibwächter",
  werewolf: "Die Wölfe",
  witch: "Die Hexe",
};
