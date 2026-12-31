import type { Config, Role, NightStep } from "../game/types";
import { houseRules } from "../game/setup";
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
  piper: {
    name: "Flötenspieler",
    team: "Allein",
    timing: "Jede Nacht · als Letzter",
    icon: "music",
    description:
      "Verzaubere jede Nacht zwei Personen. Danach erwachen alle Verzauberten kurz und erkennen einander.",
    goal: "Du gewinnst allein, sobald alle anderen Überlebenden verzaubert sind.",
  },
  knight: {
    name: "Ritter der rostigen Klinge",
    team: "Dorf",
    timing: "Wenn die Wölfe dich reißen",
    icon: "sword",
    description:
      "Reißen dich die Wölfe, stirbt in der nächsten Nacht der nächste Wolf im Uhrzeigersinn an deiner rostigen Klinge.",
    goal: "Du gewinnst mit dem Dorf.",
  },
  wolfHound: {
    name: "Wolfshund",
    team: "Dorf oder Wölfe",
    timing: "Nur Nacht 1 · vor den Wölfen",
    icon: "bone",
    description:
      "Entscheide dich in der ersten Nacht endgültig: Spielst du für das Dorf oder für die Wölfe?",
    goal: "Du gewinnst mit der Seite, die du wählst.",
  },
  actor: {
    name: "Gaukler",
    team: "Dorf · drei Karten",
    timing: "Jede Nacht · vor den Wölfen",
    icon: "drama",
    description:
      "Du hast drei fremde Rollenkarten. Spiele jede Nacht eine davon aus. Jede Karte geht nur einmal.",
    goal: "Du gewinnst mit dem Dorf.",
  },
  judge: {
    name: "Stotternder Richter",
    team: "Dorf",
    timing: "Einmal · nach einer Abstimmung",
    icon: "gavel",
    description:
      "Einmal pro Partie kannst du mit einem geheimen Zeichen sofort eine zweite Abstimmung am selben Tag erzwingen.",
    goal: "Du gewinnst mit dem Dorf.",
  },
  girl: {
    name: "Kleines Mädchen",
    team: "Dorf",
    timing: "Während die Wölfe wach sind",
    icon: "flower",
    description:
      "Du darfst heimlich blinzeln, während die Wölfe wach sind. Erwischen sie dich, bist du ihr Opfer dieser Nacht.",
    goal: "Du gewinnst mit dem Dorf.",
  },
  angel: {
    name: "Engel",
    team: "Allein, dann Dorf",
    timing: "Erster Tag und erste Nacht",
    icon: "feather",
    description:
      "Die Partie beginnt mit einer Abstimmung. Bring alle dazu, dich gleich loszuwerden.",
    goal: "Du gewinnst allein, wenn du am ersten Tag oder in der ersten Nacht stirbst. Danach gehörst du zum Dorf.",
  },
  wolfCub: {
    name: "Wolfsjunges",
    team: "Wölfe · zählt als Wolf",
    timing: "Jede Nacht · mit dem Rudel",
    icon: "baby",
    description:
      "Du jagst mit dem Rudel. Stirbst du, darf das Rudel in der nächsten Nacht zweimal angreifen.",
    goal: "Du gewinnst mit den Wölfen.",
  },
  guest: {
    name: "Nachtgast",
    team: "Dorf",
    timing: "Jede Nacht · vor den Wölfen",
    icon: "door",
    description:
      "Besuche jede Nacht ein anderes Haus. Dein eigenes steht dann leer.",
    goal: "Du gewinnst mit dem Dorf.",
  },
  gravedigger: {
    name: "Totengräber",
    team: "Dorf",
    timing: "Jede Nacht · vor der Seherin",
    icon: "shovel",
    description:
      "Jede Nacht erfährst du die Karten der neu Verstorbenen, aber nicht, woran sie gestorben sind.",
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
  wolfHound:
    "Der Wolfshund erwacht. Daumen hoch heißt Dorf, Daumen runter heißt Wölfe. Danach schließt er wieder die Augen.",
  judge:
    "Der Stotternde Richter erwacht und zeigt sein geheimes Zeichen. Danach schließt er wieder die Augen.",
  actor:
    "Der Gaukler erwacht und spielt eine seiner Karten. Danach schließt er wieder die Augen.",
  piper:
    "Der Flötenspieler erwacht und verzaubert zwei Personen. Danach schließt er wieder die Augen.",
  charmed:
    "Wen ich antippe, der ist verzaubert. Alle Verzauberten öffnen die Augen und erkennen einander. Danach schließen sie sie wieder.",
  stolen:
    "Der Dieb schließt die Augen. Wen ich jetzt antippe, der öffnet kurz die Augen.",
  guest:
    "Der Nachtgast erwacht und sucht sich ein Haus für diese Nacht. Danach schließt er wieder die Augen.",
  gravedigger:
    "Der Totengräber erwacht und sieht die Karten der Verstorbenen. Danach schließt er wieder die Augen.",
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
  wolfHound: "Der Wolfshund",
  judge: "Der Stotternde Richter",
  actor: "Der Gaukler",
  piper: "Der Flötenspieler",
  charmed: "Die Verzauberten",
  stolen: "Die bestohlene Person",
  guest: "Der Nachtgast",
  gravedigger: "Der Totengräber",
};

export const seerModes: Record<Config["seerMode"], string> = {
  exact: "genaue Rolle",
  alignment: "gut oder böse",
  binary: "Werwolf oder kein Werwolf",
};
/** Aufzählung mit „und“. */
const list = (xs: string[]) =>
  new Intl.ListFormat("de", { type: "conjunction" }).format(xs);
/** Was die Seherin in dieser Partie erfährt. */
const seerLearns = (c: Config) => {
  if (c.seerMode === "exact") return "Du erfährst ihre genaue Rolle.";
  if (c.seerMode === "binary")
    return "Du erfährst nur, ob sie ein Werwolf ist oder nicht.";
  const evil = (["jester", "piper"] as const)
    .filter((r) => c.specialRoles.includes(r))
    .map((r) => roleInfo[r].name);
  return `Du erfährst, ob sie gut oder böse ist. Böse sind alle Wölfe${evil.length ? ` und auch ${list(evil)}` : ""}. Alle anderen sind gut.`;
};
/** Der Gaukler hat jede Fähigkeit nur für eine Nacht und den Tag danach. */
export function actorCard(role: Role, c: Config): string {
  switch (role) {
    case "seer":
      return `Prüfe jetzt eine Person. ${seerLearns(c)}`;
    case "fox":
      return "Zeige jetzt auf eine Person. Du erfährst, ob sie oder einer ihrer beiden nächsten lebenden Sitznachbarn ein Wolf ist.";
    case "bodyguard":
      return "Schütze heute Nacht eine Person vor den Wölfen, auch dich selbst.";
    case "raven":
      return "Markiere eine andere Person. Morgen erfahren es alle, und sie startet mit zwei Stimmen gegen sich in die Abstimmung.";
    case "hunter":
      return "Stirbst du heute Nacht oder morgen am Tag, darfst du sofort eine lebende Person mit in den Tod nehmen.";
    case "elder":
      return "Greifen dich die Wölfe heute Nacht an, überlebst du.";
    case "bearTamer":
      return "Morgen früh brummt dein Bär für alle hörbar, wenn einer deiner beiden nächsten lebenden Sitznachbarn ein Wolf ist.";
    case "knight":
      return "Töten dich die Wölfe heute Nacht, stirbt in der Nacht darauf der nächste Wolf, der im Uhrzeigersinn nach dir sitzt.";
    default:
      return roleCard(role, c).description;
  }
}
/** Was der Dieb zu einer Reservekarte liest: Er übernimmt sie mitten in Nacht 1. */
export function thiefCard(role: Role, c: Config) {
  if (role === "angel")
    return {
      text: "Der erste Tag ist schon vorbei.",
      goal: "Du gewinnst allein, wenn du noch in dieser Nacht stirbst. Danach bist du ein normaler Dorfbewohner.",
    };
  const card = roleCard(role, c);
  return {
    text: card.description,
    // Beim Dorf ist das Ziel klar, bei allen anderen entscheidet es mit.
    goal:
      roleInfo[role].team.startsWith("Dorf ·") || roleInfo[role].team === "Dorf"
        ? undefined
        : card.goal,
  };
}
export interface RoleCard {
  description: string;
  goal: string;
  /** Nur mit Amor im Spiel: was gilt, wenn man verliebt ist. */
  love: string | null;
}
/**
 * Der Text auf der Karte, exakt für diese Partie: Hausregeln und mitspielende
 * Rollen sind eingesetzt. Niemand muss die Regeln nebenbei im Kopf behalten.
 */
export function roleCard(
  role: Role,
  c: Config,
  actorCards: Role[] = [],
): RoleCard {
  const has = (r: Role) => (c.specialRoles as Role[]).includes(r);
  const love = has("cupid");
  const ownTeam = love && c.cupidMode === "mixed";
  const wolves =
    c.wolfWin === "last"
      ? "Ihr gewinnt erst, wenn nur noch Wölfe leben. Gleich viele Wölfe wie andere reicht nicht."
      : "Ihr gewinnt, sobald ihr mindestens so viele Stimmen habt wie alle anderen zusammen und keine Rolle das mehr drehen kann. Ihr müsst also nicht alle fressen.";
  const pack =
    wolves +
    (has("whiteWolf") && role !== "whiteWolf"
      ? " Vorsicht: Der Weiße Werwolf jagt mit euch, will aber allein übrig bleiben. Solange er lebt, gewinnt ihr nicht."
      : "");
  const village = `Das Dorf gewinnt, sobald kein Wolf mehr lebt${ownTeam ? " und kein Liebespaar aus verschiedenen Teams übrig ist" : ""}. Du gewinnst auch mit, wenn du vorher stirbst.`;
  const solo = role === "jester" || role === "piper" || role === "whiteWolf";
  // Amors eigene Karte erklärt die Verliebten schon selbst.
  const loveNote =
    !love || (role === "cupid" && !(c.cupidSelf && ownTeam))
      ? null
      : role === "cupid"
        ? "Wählst du dich selbst und jemanden aus einem anderen Team, gewinnst du nur noch zu zweit mit dieser Person als letzte Überlebende."
        : c.cupidMode === "linked"
          ? "Falls Amor dich verliebt: Stirbt dein Partner, stirbst du mit. Dein Ziel bleibt gleich."
          : solo
            ? "Falls Amor dich verliebt: Stirbt dein Partner, stirbst du mit. Dein eigenes Ziel gilt dann nicht mehr. Ihr gewinnt nur noch zu zweit als letzte Überlebende."
            : "Falls Amor dich verliebt: Stirbt dein Partner, stirbst du mit. Gehört ihr zu verschiedenen Teams, gewinnt ihr nur noch zu zweit als letzte Überlebende.";
  const wake = "Du wachst nachts mit den Wölfen auf und jagst mit ihnen.";
  const card = (description: string, goal = village): RoleCard => ({
    description,
    goal,
    love: loveNote,
  });
  switch (role) {
    case "werewolf":
      return card(
        `${c.wolfCount === 1 ? "In dieser Runde gibt es nur eine Wolfskarte: deine. Du wachst jede Nacht auf und wählst ein Opfer." : "Du wachst jede Nacht mit den anderen Wölfen auf. Einigt euch auf ein Opfer. Ohne Einigung stirbt niemand."}${has("girl") ? " Erwischt ihr das Kleine Mädchen beim Blinzeln, dürft ihr es stattdessen nehmen." : ""}`,
        pack,
      );
    case "urwolf":
      return card(
        `${wake} Einmal pro Partie darfst du das Opfer infizieren, statt es zu töten: Es überlebt und gehört ab der nächsten Nacht heimlich zu euch.`,
        pack,
      );
    case "bigBadWolf":
      return card(
        `${wake} Danach wachst du noch einmal allein auf und reißt ein zweites Opfer. Das geht nur, solange noch kein Wolf gestorben ist.`,
        pack,
      );
    case "whiteWolf":
      return card(
        `${wake} In jeder zweiten Nacht wachst du zusätzlich allein auf und darfst einen anderen Wolf töten.`,
        "Du gewinnst nur allein: Du musst als Einziger überleben. Mit dem Rudel gewinnst du nicht.",
      );
    case "villager":
      return card(
        "Du schläfst nachts durch. Am Tag diskutierst du mit, stimmst ab und findest die Wölfe.",
      );
    case "seer":
      return card(`Prüfe jede Nacht eine andere Person. ${seerLearns(c)}`);
    case "witch":
      return card(
        "Du hast einen Heiltrank und einen Gifttrank, jeden nur einmal in der ganzen Partie. Nachts erfährst du, wen das Rudel angreift, und kannst die Person retten, auch dich selbst. Mit dem Gift tötest du jemanden. Beides in einer Nacht ist erlaubt. Ist der Heiltrank weg, erfährst du das Opfer nicht mehr.",
      );
    case "hunter":
      return card(
        `Stirbst du, egal wodurch, darfst du sofort eine lebende Person mit in den Tod nehmen oder verzichten.${love ? " Deinen Liebespartner kannst du nicht wählen." : ""}`,
      );
    case "cupid":
      return card(
        `In der ersten Nacht verliebst du zwei Personen. ${c.cupidSelf ? "Du darfst auch dich selbst wählen." : "Dich selbst darfst du in dieser Runde nicht wählen."} Stirbt einer der beiden, stirbt der andere mit. ${
          ownTeam
            ? "Gehören sie zu verschiedenen Teams, zum Beispiel Wolf und Dorf, spielen sie nur noch für sich: Sie gewinnen als letzte zwei Überlebende."
            : "Beide behalten ihr bisheriges Ziel."
        }`,
      );
    case "thief":
      if (houseRules(c).thief === "steal")
        return card(
          "Wähle zu Beginn verdeckt eine andere Person. Du übernimmst ihre Rolle, sie wird Dorfbewohner. Triffst du einen Wolf, jagst du schon in der ersten Nacht mit dem Rudel.",
          "Es gilt das Ziel der Rolle, die du stiehlst.",
        );
      return card(
        "In der ersten Nacht siehst du zwei übrige Karten. Du darfst eine nehmen und bist dann diese Rolle, oder du bleibst Dieb. Ein Wolf ist nie dabei.",
        `Nimmst du eine Karte, gilt ihr Ziel. Bleibst du Dieb, spielst du für das Dorf. ${village}`,
      );
    case "bodyguard":
      return card(
        `Schütze jede Nacht eine Person vor den Wölfen, auch dich selbst. Nie zweimal hintereinander dieselbe.${has("witch") ? " Gegen das Gift der Hexe hilft dein Schutz nicht." : ""}`,
      );
    case "jester":
      return card(
        "Bring das Dorf dazu, dich am Tag hinauszuwählen. Nachts schläfst du durch.",
        "Du gewinnst allein, sobald dich die Tagesabstimmung trifft. Stirbst du auf andere Weise, hast du verloren.",
      );
    case "elder":
      return card(
        `Den ersten Wolfsangriff überlebst du, ohne dass jemand davon erfährt. Beim zweiten stirbst du. ${list(["Die Abstimmung", ...(has("witch") ? ["das Gift der Hexe"] : []), ...(has("hunter") ? ["der Schuss des Jägers"] : [])])} ${has("witch") || has("hunter") ? "töten" : "tötet"} dich sofort.`,
      );
    case "idiot":
      return card(
        `Wählt das Dorf dich hinaus, wirst du enttarnt und lebst weiter, darfst aber nicht mehr abstimmen.${c.mayorEnabled ? " Bist du Bürgermeister, gibst du das Amt ab." : ""} Beim zweiten Mal stirbst du. Gegen die Wölfe hilft dir das nicht.`,
      );
    case "bearTamer":
      return card(
        "Jeden Morgen brummt dein Bär für alle hörbar, wenn einer deiner beiden nächsten lebenden Sitznachbarn ein Wolf ist. Sonst bleibt er still. Du musst dafür nichts tun.",
      );
    case "raven":
      return card(
        "Markiere jede Nacht eine andere Person oder verzichte. Am Morgen erfahren alle, wen du markiert hast. Sie startet mit zwei Stimmen gegen sich in die nächste Abstimmung.",
      );
    case "wildChild":
      return card(
        "In der ersten Nacht wählst du heimlich ein Vorbild. Stirbt es, wirst du selbst zum Wolf und wachst ab der nächsten Nacht mit dem Rudel auf.",
        `Solange dein Vorbild lebt, gewinnst du mit dem Dorf. ${village} Wirst du zum Wolf, gewinnst du nur noch mit den Wölfen.`,
      );
    case "sister":
      return card(
        "Ihr seid zwei Schwestern. In der ersten Nacht wacht ihr zusammen auf und erkennt einander. Ihr könnt euch sicher vertrauen.",
      );
    case "fox":
      return card(
        "Zeige nachts auf eine Person. Du erfährst, ob sie oder einer ihrer beiden nächsten lebenden Sitznachbarn ein Wolf ist. Ist keiner dabei, verlierst du diese Fähigkeit für immer.",
      );
    case "scapegoat":
      return card(
        `Endet eine Tagesabstimmung unentschieden, stirbst du. Eine Stichwahl gibt es dann nicht${c.mayorEnabled && c.mayorVote === "tiebreak" ? ", und auch der Bürgermeister entscheidet nicht" : ""}.`,
      );
    case "piper":
      if (houseRules(c).piper === "silent")
        return card(
          "Verzaubere jede Nacht heimlich eine andere lebende Person. Sie erfährt nichts davon und behält ihre Rolle.",
          "Du gewinnst allein, sobald alle anderen Überlebenden verzaubert sind und du noch lebst.",
        );
      return card(
        "Verzaubere jede Nacht zwei andere Personen. Danach wachen alle Verzauberten kurz auf und erkennen einander. Sie behalten ihre Rolle und wissen nicht, wer du bist.",
        "Du gewinnst allein, sobald alle anderen Überlebenden verzaubert sind und du noch lebst.",
      );
    case "wolfCub":
      return card(
        `${wake} Stirbst du, darf das Rudel in der nächsten Nacht zwei verschiedene Häuser angreifen. Das geht nur, solange noch ein normaler Werwolf lebt.`,
        pack,
      );
    case "gravedigger":
      return card(
        `Jede Nacht erfährst du die Karten aller, die seit deinem letzten Aufruf gestorben sind. Woran sie gestorben sind, erfährst du nicht.${c.revealRoleOnDeath ? " In dieser Runde sehen auch alle anderen die Karten der Toten." : ""}`,
      );
    case "guest":
      return card(
        `Besuche jede Nacht eine andere Person, nie zweimal hintereinander dieselbe. Dein Haus steht dann leer: Ein Angriff${has("witch") ? " oder Gift" : ""} dort trifft niemanden. Wird das Haus getroffen, in dem du schläfst, trifft es dich mit.`,
      );
    case "knight":
      if (houseRules(c).knight === "random")
        return card(
          "Töten dich nachts die Wölfe, rächt dich deine rostige Klinge: In der Nacht darauf stirbt ein ausgeloster Wolf. Bei jedem anderen Tod passiert nichts.",
        );
      return card(
        "Töten dich nachts die Wölfe, rächt dich deine rostige Klinge: In der Nacht darauf stirbt der nächste Wolf, der im Uhrzeigersinn nach dir sitzt. Bei jedem anderen Tod passiert nichts.",
      );
    case "wolfHound":
      return card(
        "In der ersten Nacht entscheidest du dich endgültig: Bleibst du beim Dorf oder schließt du dich den Wölfen an? Als Wolf wachst du sofort mit dem Rudel auf.",
        `Beim Dorf gewinnst du, sobald kein Wolf mehr lebt${ownTeam ? " und kein Liebespaar aus verschiedenen Teams übrig ist" : ""}. Bei den Wölfen: ${wolves}`,
      );
    case "actor":
      return card(
        `Du hast drei Karten, die sonst nicht im Spiel sind${actorCards.length ? `: ${list(actorCards.map((r) => roleInfo[r].name))}` : ""}. Jede Nacht darfst du eine ausspielen und hast ihre Fähigkeit bis zur nächsten Nacht. Danach ist die Karte weg.`,
      );
    case "judge":
      return card(
        `In der ersten Nacht zeigst du dem Moderator ein geheimes Zeichen. Gibst du es ihm später direkt nach einer Abstimmung, wird sofort noch einmal abgestimmt. Das geht nur einmal in der Partie.${has("angel") ? " Am allerersten Tag geht es noch nicht." : ""}`,
      );
    case "girl":
      return card(
        "Während die Wölfe wach sind, darfst du heimlich blinzeln. Lass dich nicht erwischen: Sonst dürfen sie dich statt ihres Opfers nehmen.",
      );
    case "angel":
      return card(
        "Die Partie beginnt mit einer Abstimmung, noch vor der ersten Nacht. Bring alle dazu, dich gleich loszuwerden.",
        `Du gewinnst allein, wenn du am ersten Tag oder in der ersten Nacht stirbst. Überlebst du beides, bist du ein normaler Dorfbewohner. ${village}`,
      );
  }
}
