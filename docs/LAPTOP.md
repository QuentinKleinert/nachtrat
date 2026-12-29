# Nachtrat

Eine vollständig lokale, deutsche Werwolf-App für **5–18 aktive Personen plus einen separaten Moderator**. React + TypeScript + Vite. Keine Registrierung, Datenbank, Analytik, KI- oder Spiel-API. Eigene SVG-Dorfillustration, alle Schriften lokal über Systemfonts.

## In zwei Minuten zum Spieleabend

1. **Neue Partie beginnen.** Spielerzahl und optional Moderatorname/PIN einstellen. Der Moderator spielt nicht mit.
2. Namen in Sitzreihenfolge eingeben oder zeilenweise einfügen. Die Voreinstellung für acht Aktive ist: zwei Wölfe, Seherin/Hexe/Jäger als möglicher Pool, davon genau eine Rolle geheim entfernen. Freie Plätze werden Dorfbewohner.
3. Hausregeln gemeinsam lesen und **Verbindlich mischen & starten** wählen. Das Gerät reihum geben, zwei Klicks pro Person: **Ich bin … · Karte ansehen → Verstanden · verdecken & weitergeben**. Die Karte bleibt offen, bis die Person sie selbst verdeckt. Der zweite Klick eines Doppelklicks wird ignoriert, damit nie die Karte der nächsten Person aufgeht. Beim Fensterwechsel verdeckt sich die Karte automatisch und lässt sich wieder ansehen. Der Text auf der Karte gilt genau für diese Partie: Siegregel der Wölfe, Wissen der Seherin, Regeln für Amor und das Liebespaar sind schon eingesetzt.
4. Gerät zurück an den Moderator. Optional Bürgermeister wählen. Den angezeigten Nachtaufrufen folgen, Namen antippen und bestätigen. Die private Einzelansicht zeigt nur die Information für die jeweilige Person. **Verbergen & zum Moderator** und die Escape-Taste führen direkt zurück in die Moderatoransicht mit allen Rollen. Drehe das Gerät deshalb vorher zu dir. Ist eine PIN gesetzt, sperrt sich das Gerät nach jeder Einzelansicht und fragt danach. Ein bereits vorgelesener Aufruf wiederholt sich dabei nicht.
5. Nach **Morgen auswerten** bleiben die Augen geschlossen, bis alle privaten Hinweise einzeln gezeigt oder persönlich bestätigt sind. Erst dann die öffentliche Ansage vorlesen. Nach Jägerschüssen nur die neu Ausgeschiedenen ergänzen. Achte auch dann auf weitere Hinweise, etwa wenn das Vorbild des Wilden Kindes stirbt. Verwende **Öffentliche Ansicht** oder **Öffentlich zeigen**, sobald alle mitlesen dürfen.
6. Tagsüber diskutieren und abstimmen. Bei **Hände zählen** zeigen alle gleichzeitig auf eine Person. Tippe für jede Hand einmal auf die passende Karte. Zähle die Hand des Bürgermeisters mit und gib bei doppeltem Stimmrecht zusätzlich sein Ziel oder seine Enthaltung an. Die App addiert die zweite Stimme und die Rabenstimmen. Gerade bei Zusatzstimmen müssen alle Hände erfasst werden. Nur bei **Einzeln erfassen** prüft die App für jede Person, ob sie für sich oder ihren Partner gestimmt hat.

**Spielende und nächste Runde** — Die öffentliche Ansicht zeigt das Ergebnis und die Gewinner. Die Spielleitung kann Rollen und Verlauf separat aufdecken oder ein versehentlich bestätigtes Ende zurücknehmen. **Sofort nochmal, alles gleich** mischt direkt neu. **Gleiche Namen, Rollen anpassen** behält Rollen und Hausregeln auch bei einer geänderten Gruppengröße. Die Wolfszahl wird bei Bedarf auf das erlaubte Maximum begrenzt. Prüfe vor dem Start, ob die Karten noch zur Gruppengröße passen.

**Bei einem Fehler** — „Rückgängig“ stellt den Zustand vor der letzten bestätigten Aktion einschließlich Ressourcen und Folgeaufgaben wieder her. Um ein früheres Wolfsziel zu korrigieren, bis zu diesem Schritt zurückgehen. Dabei werden spätere Entscheidungen verworfen. Bereits gezeigte Informationen bleiben den Beteiligten bekannt.

**Unterbrechen** — Nach jedem bestätigten Schritt wird lokal gespeichert. Nach dem Neuladen „Partie fortsetzen“ und als Moderator öffnen. Unbestätigte Eingaben bleiben beim Wechsel zur privaten Karte, zur öffentlichen Ansicht oder zur PIN-Abfrage erhalten. Neuladen oder ein Wechsel des steuernden Tabs verwirft diese Entwürfe. Der Diskussionstimer speichert eine Ablaufzeit.

## Wenn du zum ersten Mal moderierst

- **Blau markierte Texte** kannst du laut vorlesen. Unter **Nur für dich** stehen Namen, Sitzplätze und die nächste Aufgabe. Vereinbart vor der ersten Nacht ein leises Zeichen, etwa ein Antippen an der Schulter.
- **Scheinaufruf** bedeutet, dass es gerade keine Aktion gibt. Die App erklärt dir den Grund. Lies den üblichen Satz vor, tippe niemanden an und warte genauso lange wie sonst. Ausgeschiedene bleiben still. Einen letzten Jägerschuss und die Amtsübergabe zeigt die App gesondert an.
- **Verliebte und Verzauberte** bekommen bei geschlossenen Augen einzeln das Zeichen. Bei den Verzauberten gehören die schon früher verzauberten Lebenden dazu. Erst danach **Zeichen gegeben** wählen. Zeige den Verliebten ihr gemeinsames Ziel, bevor du weitergehst.
- **Automatisches Vorlesen** lässt sich im Moderator-Menü einschalten. Die Stimme wartet auf deine Entscheidung und gegebenenfalls die Rückgabe der Ergebniskarte. Erst nach der Ansage zum Augenschließen und einer kurzen Pause folgt der nächste Aufruf. Bleibt die Stimme stumm, lies selbst vor und wähle **Alle Augen zu · Weiter**.
- **Neue Wölfe** und betroffene Partner einzeln informieren. Nach bewusstem Schließen der Karte ist die zugehörige Person abgehakt. Ein Fensterwechsel zählt nicht als Bestätigung. Nach dem Neuladen kannst du bereits übermittelte Hinweise einzeln bestätigen. Unter **Alle informiert** kannst du die Karten noch einmal öffnen.
- **Richterzeichen** vor dem Einschlafen prüfen. Hat der Richter sein Zeichen gegeben, wähle **Zweite Abstimmung**, solange alle wach sind.

## Lokal starten

Voraussetzung: Node.js 22.12+ oder 24 LTS, npm. Für die hier geprüfte Version wurde Node 24 verwendet.

```sh
npm ci
npm run dev
```

Die lokale URL steht im Terminal, normalerweise `http://127.0.0.1:5173`. Der Spieleabend benötigt keine externe API. Die Dateien nicht direkt per `file://` öffnen: Browser-Schreibschutz und Module benötigen localhost oder HTTPS.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run preview
```

`dist/` enthält das statische Produktionspaket. Vercel-Konfiguration: Vite, `npm ci`, `npm run build`, Ausgabe `dist`. Keine Umgebungsvariablen oder Functions. Alle Ansichten verwenden die Root-URL, daher sind keine Client-Routen-Rewrites nötig. [Vercel-Dokumentation](https://vercel.com/docs/frameworks/frontend/vite), [Vite-Deployment](https://vite.dev/guide/static-deploy).

### Browser-Tests

Bei laufendem `npm run dev`:

```sh
npm run test:e2e
```

Auf diesem Mac wird das installierte Google Chrome in einem **isolierten, kurzlebigen Testprofil** verwendet. Auf anderen Geräten `PLAYWRIGHT_CHROME_PATH` setzen oder Playwright Chromium mit `npx playwright install chromium` installieren. Die Konfiguration verwendet dann den installierten Playwright-Browser. `TEST_BASE_URL` erlaubt Tests gegen einen Produktionsserver.

Testpartien werden nur in den isolierten Testbrowsern per normalem JSON-Import geladen. Im Produkt gibt es keine Testdaten, Debug-Routen oder Startspielstände. Screenshots in `docs/` zeigen ausschließlich fiktive Testpersonen und werden nicht in `dist/` ausgeliefert.

## Regelwerk und Siegpriorität

Umgesetzt sind Werwolf, Dorfbewohner, Seherin, Hexe, Jäger, Amor, Dieb, Leibwächter, Jester, Dorfältester, Dorfdepp, Bärenführer, Rabe, Urwolf, Großer böser Wolf, Weißer Werwolf, Wildes Kind, zwei Schwestern, Fuchs, Sündenbock, Flötenspieler, Ritter der rostigen Klinge, Wolfshund, Gaukler, Stotternder Richter, Kleines Mädchen und Engel. Die letzten sieben gibt es bisher nur in der Laptop-Version. Bürgermeister ist ein getrenntes Zusatzamt.

- **Seherin:** Je nach Hausregel erfährt sie die genaue Rolle, **gut oder böse** oder nur Werwolf / kein Werwolf. Böse sind alle Wölfe (auch Infizierte und Übergelaufene), der Jester und der Flötenspieler. Der Engel ist gut, weil er nach der ersten Nacht zum Dorf gehört.

- **Dorfältester:** Der erste Wolfsangriff, der ihn wirklich trifft (nicht geschützt, nicht geheilt), tötet ihn nicht. Niemand erfährt davon. Gift, Jägerschuss und Abstimmung wirken sofort.
- **Dorfdepp:** Wird er am Tag abgewählt, wird er enttarnt und lebt weiter, darf aber nicht mehr abstimmen und verliert ein Bürgermeisteramt (er bestimmt dann einen Nachfolger). Beim zweiten Mal scheidet er aus.
- **Bärenführer:** Am Morgen brummt der Bär öffentlich, wenn einer der beiden nächsten lebenden Sitznachbarn ein Werwolf ist.
- **Rabe** — Erwacht nach der Hexe und vor dem Flötenspieler, sofern beide im Spiel sind. Die Markierung bringt der markierten Person im ersten Wahlgang der Tagesabstimmung zwei Zusatzstimmen. Das gilt auch, wenn der Rabe in derselben Nacht stirbt. In der Stichwahl entfallen die Zusatzstimmen.
- **Urwolf:** Erwacht nach dem Rudel und darf einmal pro Partie das Opfer infizieren statt töten. Das Opfer überlebt diesen Angriff und gehört ab dann zum Rudel. Die Karte bleibt erhalten. Der Flötenspieler verzaubert danach niemanden mehr und bisherige Soloziele entfallen. Unabhängige Todesursachen wie Gift wirken weiterhin. Schützt der Leibwächter das Opfer, scheitert die Infektion. Die Hexe sieht bei einer Infektion kein Opfer. Der Moderator sieht am Morgen einen privaten Hinweis zum Zeigen.
- **Großer böser Wolf:** Darf nach dem Rudel eine andere Person als zweites Opfer reißen, solange noch kein Mitglied des Rudels gestorben ist. Der Leibwächter schützt auch davor, die Hexe heilt nur das Opfer des Rudels.
- **Weißer Werwolf:** Jagt mit dem Rudel, spielt aber allein. In jeder geraden Nacht darf er zusätzlich einen anderen Wolf töten. Der eigene Liebespartner ist geschützt. Der Weiße Werwolf gewinnt allein als letzter Überlebender, solange kein eigenständiges Paarziel gilt.
- **Wildes Kind:** Wählt in der ersten Nacht ein Vorbild. Stirbt es, wird das Kind heimlich zum Wolf.
- **Schwestern:** Zwei Karten. In der ersten Nacht erkennen sie einander.
- **Fuchs:** Erfährt, ob eine Person oder einer ihrer beiden nächsten lebenden Sitznachbarn zum Rudel gehört. Bei „Nein“ verliert er seine Fähigkeit.
- **Sündenbock:** Endet eine Tagesabstimmung unentschieden, scheidet er aus. Es gibt dann keine Stichwahl und keinen Stichentscheid.
- **Flötenspieler:** Verzaubert als Letzter in der Nacht zwei Personen. Danach öffnen alle Verzauberten kurz die Augen. Leben nur noch er und Verzauberte, gewinnt er allein. Im eigenständigen Paar-Team oder beim Rudel verzaubert er nicht mehr. Das Dorf gewinnt auch dann, wenn er noch lebt.
- **Ritter der rostigen Klinge:** Reißen ihn die Wölfe, stirbt in der Nacht darauf der nächste Wolf im Uhrzeigersinn (Sitzreihenfolge). Schutz und Heiltrank helfen dagegen nicht. Stirbt dieser Wolf schon vorher, passiert nichts mehr.
- **Wolfshund:** Entscheidet sich in Nacht 1 vor Amor endgültig für Dorf oder Wölfe und jagt als Wolf sofort mit. Er kommt zur eingestellten Wolfszahl dazu.
- **Gaukler:** Bekommt drei zufällige Karten aus Seherin, Fuchs, Leibwächter, Rabe, Jäger, Dorfältester, Bärenführer und Ritter, aber nur solche, die nicht ausgewählt sind. So gibt es keine Fähigkeit doppelt. Sind weniger als drei frei, lässt sich die Runde nicht starten und die Einrichtung erklärt, warum. Jede Karte wirkt eine Nacht und den Tag danach.
- **Stotternder Richter:** Vereinbart in Nacht 1 ein Zeichen. Danach kann der Moderator einmal pro Partie direkt nach einer Abstimmung **Zweite Abstimmung** wählen, solange der Richter lebt.
- **Kleines Mädchen:** Darf blinzeln, während die Wölfe wach sind. Wird es erwischt, wählt der Moderator es einfach als Opfer.
- **Engel:** Die Partie beginnt mit einem Tag (gegebenenfalls nach der Bürgermeisterwahl). Stirbt er an diesem Tag oder in Nacht 1, gewinnt er allein, sonst gehört er ab Tag 2 zum Dorf. Eine Moderator-Korrektur zählt nicht.
- **Bürgermeister:** Je nach Hausregel eine Stimme mit Stichentscheid oder eine doppelte Stimme (offiziell) und dann Stichwahl bei Gleichstand.

Eine Todesauflösung ist ein gespeicherter Zustand: primäre Opfer gleichzeitig markieren, Liebestode schließen, Jägerschüsse in Sitzreihenfolge mit weiteren Folgen abarbeiten. **Erst danach** wird in dieser Reihenfolge geprüft:

1. Jester mit aktivem Soloziel direkt durch `day_vote` ausgeschieden → Jester gewinnt allein, auch wenn danach niemand lebt.
2. Engel am ersten Tag oder in der ersten Nacht gestorben → Engel gewinnt allein.
3. Niemand lebt → Unentschieden.
4. Nur noch der Weiße Werwolf lebt → er gewinnt allein.
5. Der Flötenspieler lebt und alle anderen Überlebenden sind verzaubert → Flötenspieler gewinnt allein.
6. Das eigenständige Paar-Team lebt vollständig als einzige zwei Personen → Paar gewinnt.
7. Kein lebendes Mitglied des Rudels (auch kein Weißer Werwolf, Infizierter oder verwandeltes Wildes Kind), kein lebendes eigenständiges Paar-Team und mindestens ein lebendes Dorfteammitglied → Dorf gewinnt.
8. Alle Lebenden gehören dem normalen Wolfteam an → Wölfe gewinnen.
9. Ausschließlich ein neutraler Jester lebt → Unentschieden.
10. Leben nur noch die beiden Partner eines verbundenen, gemischten Liebespaars (Modus „Nur verbunden“) → Unentschieden, weil keiner den anderen ausschalten darf.
11. Nur mit der Hausregel „Sobald das Dorf sie nicht mehr aufhalten kann“: Die Wölfe haben mindestens so viele Stimmen wie der Rest, kein gemischtes Liebespaar und kein Weißer Werwolf lebt, und weder eine Hexe mit Gifttrank, ein Jäger mit offenem Schuss, ein Rabe, ein Ritter, ein Flötenspieler, ein Gaukler mit Karten noch ein Bürgermeister-Stichentscheid des Dorfes kann das drehen → Wölfe gewinnen vorzeitig. Bei einer offenen Amtsnachfolge und verbliebenen Gegnern wird der vorzeitige Sieg erst nach der Übergabe geprüft. Bei einer aktiven Rabenmarkierung gegen das Rudel wird die Tageswahl ausgespielt.
12. Sonst weiter spielen. Mit der offiziellen Regel ist **Wölfe ≥ andere Personen kein Siegkriterium.**

Verstorbene Dorf-/Wolfteammitglieder gewinnen mit. Ein Wolf im eigenständigen Paar-Team bleibt für Nacht und Seherin Wolf, ist aber nicht mehr im normalen Wolf-Siegteam. Jester im eigenständigen Paar-Team hat kein Soloziel; im Modus „Nur verbunden“ bleibt sein Abstimmungssieg erhalten.

Der Dieb erhält zwei kontrollierte Reservekarten ohne Wolf/Dieb. Alle Wölfe und der Dieb sind garantiert aktiv verteilt; Spezialrollen dürfen in der Reserve liegen. Übernommene Fähigkeiten gelten noch in derselben ersten Nacht. Zufall: Fisher-Yates mit `crypto.getRandomValues` und Rejection Sampling; Tests verwenden feste Seeds.

## Speicherung, Privatheit und Grenzen

- Ein Browser auf **einem Moderatorgerät** ist die Autorität. Ein geteilter Website-Link synchronisiert keine Partie; es gibt keinen Mehrgeräte-Modus oder Raumcode.
- Spielstand liegt unter `nachtrat.game.v1` im localStorage. Die versionierte Hülle enthält `schemaVersion`, `gameId`, `revision` und `savedAt`. Zod und zusätzliche Konsistenzprüfungen validieren Imports und Wiederaufnahme.
- Web Locks verhindern paralleles Schreiben. Ein zweiter Tab ist im Lesemodus; eine bewusste Übernahme beendet den Schreibzugriff im bisherigen Tab. Zusätzlich prüft jeder Schreibvorgang Spiel-ID und Revision.
- Ein lokaler PIN verhindert versehentliche Einsicht. **localStorage und Export sind nicht verschlüsselt**, auch der PIN ist Bestandteil des privaten Spielstands. Mit Entwicklerwerkzeugen ist dieser lesbar. Das System setzt eine vertrauensvolle Runde voraus.
- Öffentliches Datenmodell ist eine explizite Positivliste. Geheime Einzelkarten ersetzen die komplette Moderatoroberfläche im DOM. Verdeckte Rollenkarten bleiben nicht mit geheimem Text im DOM.
- Rückgängig hält bis zu 160 bestätigte Zustände vor. Während der Rollenübergabe gibt es kein Zurück zu früheren Karten.
- Browser-Speicherfehler werden sichtbar gemeldet; fehlgeschlagene Aktionen werden nicht übernommen. Beschädigte Rohdaten können exportiert werden. Der ursprüngliche Zustand bleibt erhalten, bis ein Neustart oder Import bewusst ausgeführt wird.
- Das Moderator-Menü exportiert private JSON-Sicherungen. Import auf der Startseite. **Jede Sicherung enthält sämtliche Geheimnisse.** Vor Browserwechsel, Datenlöschung oder Wechsel zwischen localhost und Live-URL exportieren/importieren.
- Manuelle Korrekturen sind an sicheren Grenzen vor einer Nacht oder in der Diskussion möglich und haben die Ursache `moderator_correction`. Für andere Fehler erst Rückgängig verwenden. Ein manueller Abbruch ist klar als solcher markiert.
- Optionaler Vorleseton nutzt die Browser-Sprachausgabe nur nach Klick, ausschließlich für neutrale öffentliche Aufrufe. Abschaltbar im Moderator-Menü; bei fehlender Sprachunterstützung bleibt alles per Text nutzbar.
- Keine installierbare PWA und kein Offline-Service-Worker. Bereits geladene Spiele brauchen keine Netzwerkaufrufe; für erneutes Öffnen ohne Internet den lokalen Server verwenden.
- Browserprüfungen liefen in Chrome und WebKit mit Laptop- und Handyfenstern. Safari auf einem echten Mobilgerät und Firefox wurden nicht separat getestet. Die App benötigt Web Locks und BroadcastChannel.

## Aufbau

- `src/game/`: reine Engine, Typen, Setup, Verteilung, Ziele, Nacht, Todesketten, Stimmen, Sieg, Command-Reducer; keine React-/DOM-/Speicherabhängigkeit.
- `src/laptop/` ergänzt die gemeinsamen Regeln und Kartentexte ausschließlich für die App am Moderatorgerät.
- `src/content/`: zentrale deutsche Rollenhilfen und Aufrufe.
- `src/storage/`: Schema, Konsistenzprüfung, Revisionsschutz, JSON-Dateien.
- `src/ui/`: Einrichtung, geheime Übergabe, Nacht/Tag, Moderator, öffentliche Ansicht, Dialoge und Ergebnis.
- `src/styles/`: Design, responsive Layouts, sichtbarer Tastaturfokus, reduzierte Bewegung.
- `tests/e2e/`: vollständige Browserabläufe, Imports nur im Testkontext.

Der Paket-Lock ist enthalten. Die transitive Entwicklungsabhängigkeit `minimatch` unter TypeScript-ESLint wird auf die korrigierte Version 11.0.1+ überschrieben. Lint, Typecheck und Tests wurden damit ausgeführt; `npm audit` meldete anschließend null bekannte Schwachstellen.

Der genaue Prüfstand und die Deployment-Nachweise stehen in [docs/TESTBERICHT.md](TESTBERICHT.md).
