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
      "Einigt euch nachts auf eine lebende Person, die kein Wolf ist. Ohne Einigung zählt die Mehrheit, bei Gleichstand gibt es keinen Angriff.",
    goal: "Gewinne mit dem Rudel. Je nach Hausregel, sobald nur noch Wölfe leben oder das Dorf euch nicht mehr aufhalten kann.",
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
      "Verbinde zwei unterschiedliche Personen. Je nach Hausregel darfst du selbst dabei sein. Stirbt eine, stirbt die andere mit. Dein eigener Sieg ändert sich durch das Verkuppeln allein nicht.",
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
  elder: {
    name: "Dorfältester",
    team: "Dorf",
    timing: "Keine Nachtaktion",
    icon: "hourglass",
    description:
      "Du bist zäh. Den ersten Wolfsangriff, der dich wirklich trifft, überlebst du still. Niemand erfährt davon. Gift, Jägerschuss und Abstimmung wirken sofort.",
    goal: "Du gewinnst mit dem Dorf.",
  },
  idiot: {
    name: "Dorfdepp",
    team: "Dorf",
    timing: "Keine Nachtaktion",
    icon: "laugh",
    description:
      "Wählt das Dorf dich am Tag aus, wirst du enttarnt und bleibst am Leben. Ab dann darfst du nicht mehr abstimmen. Beim zweiten Mal scheidest du aus. Nachts bist du verwundbar wie alle.",
    goal: "Du gewinnst mit dem Dorf.",
  },
  bearTamer: {
    name: "Bärenführer",
    team: "Dorf",
    timing: "Jeden Morgen · automatisch",
    icon: "paw",
    description:
      "Jeden Morgen brummt dein Bär für alle hörbar, wenn einer deiner beiden nächsten lebenden Sitznachbarn ein Werwolf ist. Sonst bleibt er still.",
    goal: "Du gewinnst mit dem Dorf.",
  },
  raven: {
    name: "Rabe",
    team: "Dorf",
    timing: "Jede Nacht · als Letztes",
    icon: "bird",
    description:
      "Markiere nachts eine andere lebende Person oder verzichte. Am Morgen erfahren alle davon. Sie bekommt in der ersten Runde der nächsten Abstimmung zwei zusätzliche Stimmen.",
    goal: "Du gewinnst mit dem Dorf.",
  },
  urwolf: {
    name: "Urwolf",
    team: "Wölfe · zählt als Wolf",
    timing: "Jede Nacht · nach dem Rudel",
    icon: "biohazard",
    description:
      "Du jagst mit dem Rudel. Einmal pro Partie darfst du das Opfer infizieren, statt es zu töten: Es überlebt, gehört ab dann heimlich zu den Wölfen und behält seine Fähigkeiten.",
    goal: "Gewinne mit dem Rudel.",
  },
  bigBadWolf: {
    name: "Großer böser Wolf",
    team: "Wölfe · zählt als Wolf",
    timing: "Jede Nacht · nach dem Rudel",
    icon: "skull",
    description:
      "Du jagst mit dem Rudel. Solange noch kein Wolf gestorben ist, reißt du nachts allein ein zweites Opfer, das kein Wolf ist.",
    goal: "Gewinne mit dem Rudel.",
  },
  whiteWolf: {
    name: "Weißer Werwolf",
    team: "Allein · zählt als Wolf",
    timing: "Mit dem Rudel · jede zweite Nacht allein",
    icon: "snowflake",
    description:
      "Du jagst mit dem Rudel, spielst aber nur für dich. In jeder zweiten Nacht darfst du zusätzlich einen anderen Wolf töten. Für Seherin und Fuchs bist du ein Werwolf.",
    goal: "Gewinne allein: Du musst als Einziger überleben.",
  },
  wildChild: {
    name: "Wildes Kind",
    team: "Dorf · vielleicht Wolf",
    timing: "Nur Nacht 1 · nach dem Liebespaar",
    icon: "sprout",
    description:
      "Wähle in der ersten Nacht heimlich ein Vorbild. Stirbt dein Vorbild, wirst du selbst zum Werwolf und erwachst ab dann mit dem Rudel.",
    goal: "Du gewinnst mit dem Dorf, solange dein Vorbild lebt, danach mit dem Rudel.",
  },
  sister: {
    name: "Schwester",
    team: "Dorf · zwei Karten",
    timing: "Nur Nacht 1 · gemeinsam",
    icon: "sisters",
    description:
      "Es gibt zwei Schwestern. In der ersten Nacht erkennt ihr einander und wisst ab dann sicher, wem ihr vertrauen könnt.",
    goal: "Du gewinnst mit dem Dorf.",
  },
  fox: {
    name: "Fuchs",
    team: "Dorf",
    timing: "Jede Nacht · nach der Seherin",
    icon: "search",
    description:
      "Zeige nachts auf eine Person. Du erfährst, ob sie oder einer ihrer beiden lebenden Sitznachbarn ein Werwolf ist. Findest du keinen Wolf, verlierst du deine Spürnase für immer.",
    goal: "Du gewinnst mit dem Dorf.",
  },
  scapegoat: {
    name: "Sündenbock",
    team: "Dorf",
    timing: "Bei Gleichstand am Tag",
    icon: "scale",
    description:
      "Endet eine Tagesabstimmung unentschieden, scheidest du aus. Es gibt dann keine Stichwahl und keinen Stichentscheid.",
    goal: "Du gewinnst mit dem Dorf.",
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
  raven:
    "Der Rabe erwacht und markiert eine verdächtige Person. Danach schließt er wieder die Augen.",
  wildChild:
    "Das Wilde Kind erwacht und wählt heimlich sein Vorbild. Danach schließt es wieder die Augen.",
  sisters:
    "Die Schwestern erwachen und erkennen einander. Danach schließen beide wieder die Augen.",
  fox: "Der Fuchs erwacht und wittert nach Wölfen. Danach schließt er wieder die Augen.",
  urwolf:
    "Der Urwolf erwacht und entscheidet, ob er das Opfer infiziert. Danach schließt er wieder die Augen.",
  bigBadWolf:
    "Der Große böse Wolf erwacht und sucht sich ein weiteres Opfer. Danach schließt er wieder die Augen.",
  whiteWolf:
    "Der Weiße Werwolf erwacht und darf einen anderen Wolf reißen. Danach schließt er wieder die Augen.",
};
export const nightNames: Record<NightStep, string> = {
  thief: "Der Dieb",
  cupid: "Amor",
  lovers: "Die Verliebten",
  seer: "Die Seherin",
  bodyguard: "Der Leibwächter",
  werewolf: "Die Wölfe",
  witch: "Die Hexe",
  raven: "Der Rabe",
  wildChild: "Das Wilde Kind",
  sisters: "Die Schwestern",
  fox: "Der Fuchs",
  urwolf: "Der Urwolf",
  bigBadWolf: "Der Große böse Wolf",
  whiteWolf: "Der Weiße Werwolf",
};
