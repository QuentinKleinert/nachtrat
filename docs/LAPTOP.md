# Nachtrat

Eine vollständig lokale, deutsche Werwolf-App für **5–18 aktive Personen plus einen separaten Moderator**. React + TypeScript + Vite. Keine Registrierung, Datenbank, Analytik, KI- oder Spiel-API. Eigene SVG-Dorfillustration, alle Schriften lokal über Systemfonts.

## In zwei Minuten zum Spieleabend

1. **Neue Partie beginnen.** Spielerzahl und optional Moderatorname/PIN einstellen. Der Moderator spielt nicht mit.
2. Namen im Uhrzeigersinn eingeben oder zeilenweise einfügen. Unter **Sitzkreis ansehen und tauschen** siehst du, wer neben wem sitzt. Jede markierte Rolle spielt mit, freie Plätze werden Dorfbewohner. Mehr Abwechslung bringt **Zufällig weglassen**, siehe unten.
3. Den blauen Text vorlesen, die Hausregeln gemeinsam durchgehen und **Verbindlich mischen & starten** wählen. Zählt in der Runde die Sitzordnung (Bär, Fuchs, Ritter oder ein Gaukler, der so eine Kraft haben kann), bestätigt ihr vorher **Wir sitzen so**. Das Gerät reihum geben, zwei Klicks pro Person: **Ich bin … · Karte ansehen → Verstanden · verdecken & weitergeben**. Die Karte bleibt offen, bis die Person sie selbst verdeckt. Der zweite Klick eines Doppelklicks wird ignoriert, damit nie die Karte der nächsten Person aufgeht. Beim Fensterwechsel verdeckt sich die Karte automatisch und lässt sich wieder ansehen. Der Text auf der Karte gilt genau für diese Partie: Siegregel der Wölfe, Wissen der Seherin, Regeln für Amor und das Liebespaar sind schon eingesetzt.
4. Gerät zurück an den Moderator. Optional Bürgermeister wählen. Den angezeigten Nachtaufrufen folgen, Namen antippen und bestätigen. Die private Einzelansicht zeigt nur die Information für die jeweilige Person. **Verbergen & zum Moderator** und die Escape-Taste führen direkt zurück in die Moderatoransicht mit allen Rollen. Drehe das Gerät deshalb vorher zu dir. Ist eine PIN gesetzt, sperrt sich das Gerät nach jeder Einzelansicht und fragt danach.
5. Nach **Morgen auswerten** bleiben die Augen geschlossen, bis alle privaten Hinweise einzeln gezeigt oder persönlich bestätigt sind. Erst dann die öffentliche Ansage vorlesen. Nach Jägerschüssen nur die neu Ausgeschiedenen ergänzen. Achte auch dann auf weitere Hinweise, etwa wenn das Vorbild des Wilden Kindes stirbt. Verwende **Öffentliche Ansicht** oder **Öffentlich zeigen**, sobald alle mitlesen dürfen.
6. Tagsüber diskutieren und abstimmen. Bei **Hände zählen** zeigen alle gleichzeitig auf eine Person. Tippe für jede Hand einmal auf die passende Karte. Zähle die Hand des Bürgermeisters mit und gib bei doppeltem Stimmrecht zusätzlich sein Ziel oder seine Enthaltung an. Die App addiert die zweite Stimme und die Rabenstimmen. Gerade bei Zusatzstimmen müssen alle Hände erfasst werden. Nur bei **Einzeln erfassen** prüft die App für jede Person, ob sie für sich oder ihren Partner gestimmt hat.

**Spielende und nächste Runde** — Die öffentliche Ansicht zeigt das Ergebnis und die Gewinner. Die Spielleitung kann Rollen und Verlauf separat aufdecken oder ein versehentlich bestätigtes Ende zurücknehmen. **Sofort nochmal, alles gleich** mischt direkt neu. **Gleiche Namen, Rollen anpassen** springt direkt zur Rollenauswahl. Kommt jemand dazu, führt **Zurück** zu Namen und Personenzahl, Rollen und Hausregeln bleiben dabei erhalten. Die Wolfszahl wird bei Bedarf auf das erlaubte Maximum begrenzt. Prüfe vor dem Start, ob die Karten noch zur Gruppengröße passen.

**Bei einem Fehler** — „Rückgängig“ stellt den Zustand vor der letzten bestätigten Aktion einschließlich Ressourcen und Folgeaufgaben wieder her. Um ein früheres Wolfsziel zu korrigieren, bis zu diesem Schritt zurückgehen. Dabei werden spätere Entscheidungen verworfen. Bereits gezeigte Informationen bleiben den Beteiligten bekannt.

**Unterbrechen** — Nach jedem bestätigten Schritt wird lokal gespeichert. Nach dem Neuladen „Partie fortsetzen“ und als Moderator öffnen. Unbestätigte Eingaben bleiben beim Wechsel zur privaten Karte, zur öffentlichen Ansicht oder zur PIN-Abfrage erhalten. Neuladen oder ein Wechsel des steuernden Tabs verwirft diese Entwürfe. Der Diskussionstimer speichert eine Ablaufzeit.

## Rollenpool, Stecknadel und Geheimhaltung

- **Zufällig weglassen:** So viele der markierten Rollen fallen geheim weg. „4 von 9 Rollen spielen mit“ zeigt das Ergebnis. Zwei Schwestern oder zwei Wolfsjunge zählen als eine Rolle. Jede Besetzung, die aufgeht, ist gleich wahrscheinlich.
- **Immer dabei:** Rollen mit Stecknadel fallen nie weg.
- **Geht es nicht auf,** nennt die App den Engpass und schlägt eine passende Zahl vor. Sie nimmt nie still eine Rolle heraus. Eine Rolle, die in keine mögliche Besetzung passt, wird als Warnung genannt.
- **Vorlesetext:** Bis zu sechs mögliche Rollen nennt der Text beim Namen, zum Beispiel „Zur Auswahl stehen Seherin, Hexe, Jäger, Fuchs und Bärenführer. Davon kommen vier ins Spiel. Welche fehlt, bleibt geheim.“ Bei mehr Rollen nennt er nur die Zahl: „Bei uns spielen zwei Wölfe mit. Sicher dabei: Seherin. Aus acht weiteren Rollen kommen drei ins Spiel. Welche fünf fehlen, bleibt geheim.“ Nur der Moderator sieht, was wirklich fehlt. Fehlende, tote und verbrauchte Rollen werden gleich aufgerufen.
- **Startkarten offen zeigen** (Hausregel): Einmal vor dem Austeilen sehen alle, welche Karten im Spiel sind, ohne Namen. Die Liste ändert sich danach nicht mehr, auch nicht durch den Dieb.
- **Rudel kennt eine fehlende Rolle** (Hausregel, nur mit Auslassung): In Nacht 1 zeigst du den Wölfen eine Dorfrolle, die heute niemand hat.

Ältere Partien behalten beim Weiterspielen und bei „Sofort nochmal“ ihre bisherigen Einstellungen, also Dieb mit Reserve und klassischen Flötenspieler.

## Kurze Nächte und schneller Aufbau

- **Aufrufe pro Nacht:** Bei den Rollen steht unten immer, wie viele Aufrufe Nacht 1 und die späteren Nächte haben. Die Zahl steht vor dem Austeilen fest, weil fehlende und tote Rollen mit aufgerufen werden. Das Rudel zählt einmal, Amor mit dem Paar zweimal, der klassische Flötenspieler mit den Verzauberten zweimal. Mit dem Weißen Werwolf haben gerade Nächte einen Aufruf mehr, das wird getrennt angezeigt.
- **Rollen finden:** Die Auswahl ist kompakt und lässt sich filtern (Gewählt, Dorf, Wölfe, Eigenes Ziel, Ohne Aufruf). „Rollentexte zeigen“ blendet die Erklärungen ein.
- **Aus Favoriten auslosen:** Alle Lieblingsrollen markieren, Zahl einstellen, **Auslosen**. Gezogen werden nur Rollen, die zu Plätzen und Wölfen passen, jede passende Auswahl gleich oft. **Aufrufe begrenzen** hält jede Nacht ab Nacht 2 unter der gewählten Zahl. Geht das nicht, nennt die App den Grund und bietet eine Änderung an. Die gezogenen Rollen sagst du an. Mit **Zufällig weglassen** fehlt davon zusätzlich eine geheim und wird trotzdem aufgerufen.
- **Vorschlag für zwölf Personen:** drei Wölfe einschließlich Urwolf, dazu Seherin, Hexe, Jäger, Amor, Wildes Kind, Bärenführer, Dorfdepp und zwei Dorfbewohner, nichts weglassen. Das sind 7 Aufrufe in Nacht 1 und 4 ab Nacht 2. Ob die Runde ausgewogen ist, zeigt nur das Spielen.
- **Schnellwahl** (vor Nacht 1 oder im Moderator-Menü): Bei Rudel, Leibwächter, Rabe und Wildem Kind genügt ein Tipp auf den Namen. Paare, Tränke, Infektion, Schüsse und zwei Angriffe in einer Nacht werden weiter bestätigt. **Zurück** korrigiert.
- **Namen an festen Plätzen:** In jedem Nachtschritt stehen alle Lebenden an derselben Stelle. Wer gerade nicht wählbar ist, ist ausgegraut. Verzichten steht getrennt daneben.
- **Ergebnis erneut zeigen:** Wechselt das Fenster, während du jemandem ein Ergebnis zeigst, verdeckt sich die Karte sofort. Nach dem Freischalten kannst du sie im nächsten Schritt noch einmal öffnen, ohne dass etwas neu gezählt wird. Nach der nächsten Aktion oder „Zurück“ ist sie weg.
- **Gruppe speichern** (letzter Schritt der Einrichtung): Merkt sich auf diesem Gerät Namen, Sitzfolge, Rollenauswahl und Hausregeln. Beim nächsten Mal **Gruppe laden** und die Sitzfolge prüfen. PIN, verteilte Karten und Verlauf sind nie dabei.

## Wenn du zum ersten Mal moderierst

- **Blau heißt laut vorlesen**, alles andere ist nur für dich. Jeder Nachtschritt hat genau einen blauen Text: Erst schließt die vorige Rolle die Augen, dann erwacht die nächste.
- **Zurück** steht nachts direkt neben „Bestätigen“ und geht ohne Rückfrage einen Schritt zurück, auch mehrmals. Deine Auswahl steht dann wieder da. Eine Heilung gilt nie für ein anderes Opfer: Ändert sich das Wolfsziel, entscheidet die Hexe neu. Außerhalb der Nacht gibt es unten **Rückgängig**.
- **Scheinaufruf** bedeutet, dass es gerade keine Aktion gibt. Lies den Satz trotzdem vor, warte kurz und geh weiter. So merkt niemand, wer ausgeschieden ist.
- **Die Hexe** hört jede Nacht dieselben zwei Fragen, auch wenn ihre Tränke verbraucht sind. Sonst wüssten die Wölfe, was sie noch hat. Das Opfer zeigst du ihr nur, solange sie den Heiltrank hat.
- **Verliebte und Verzauberte** tippst du leise an und liest erst danach den Aufruf vor. Bei den Verzauberten gehören die früher Verzauberten dazu. Den Verliebten kannst du ihr gemeinsames Ziel zeigen.
- **Der Dieb** zeigt auf eine Person und sieht sofort seine neue Karte. Danach tippst du die bestohlene Person an und zeigst ihr „Dorfbewohner“. Erst wenn beide informiert sind, geht es weiter. Mit dem Engel im Pool passiert das noch vor dem ersten Tag.
- **Ein oder zwei Finger:** Ist ein Wolfsjunges im Pool, zeigst du den Wölfen jede Nacht, wie viele Häuser sie angreifen dürfen. Der gesprochene Satz ist immer derselbe.
- **Neue Wölfe** und betroffene Partner einzeln informieren, bevor das Dorf erwacht. Nach bewusstem Schließen der Karte ist die Person abgehakt. Ein Fensterwechsel zählt nicht als Bestätigung.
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

Umgesetzt sind Werwolf, Dorfbewohner, Seherin, Hexe, Jäger, Amor, Dieb, Leibwächter, Jester, Dorfältester, Dorfdepp, Bärenführer, Rabe, Urwolf, Großer böser Wolf, Weißer Werwolf, Wildes Kind, zwei Schwestern, Fuchs, Sündenbock, Flötenspieler, Ritter der rostigen Klinge, Wolfshund, Gaukler, Stotternder Richter, Kleines Mädchen, Engel, Wolfsjunges, Nachtgast und Totengräber. Die letzten zehn gibt es bisher nur in der Laptop-Version. Bürgermeister ist ein getrenntes Zusatzamt.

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
- **Flötenspieler:** Zwei Regeln zur Wahl. **Still** (neue Runden): Er verzaubert vor den Wölfen genau eine Person, niemand erfährt davon. **Klassisch:** Er verzaubert zuletzt zwei Personen, danach öffnen alle Verzauberten kurz die Augen. Leben nur noch er und Verzauberte, gewinnt er allein, auch nach einer Tageswahl. Stirbt sein Ziel in derselben Nacht, gibt es keinen Ersatz. Im eigenständigen Paar-Team oder beim Rudel verzaubert er nicht mehr. Das Dorf gewinnt auch dann, wenn er noch lebt.
- **Ritter der rostigen Klinge:** Reißen ihn die Wölfe, stirbt in der Nacht darauf der nächste Wolf im Uhrzeigersinn (Sitzreihenfolge). Schutz und Heiltrank helfen dagegen nicht. Stirbt dieser Wolf schon vorher, passiert nichts mehr. Mit der Hausregel „ausgeloster Wolf“ trifft es stattdessen einen zufälligen lebenden Wolf. Das Los steht seit dem Mischen fest und ändert sich durch „Zurück“ oder Neuladen nicht.
- **Verliebter Wolf:** Ein Verliebter darf seinem Partner nicht schaden, das übrige Rudel schon. Die Wölfe dürfen den Partner eines Rudelmitglieds deshalb wählen, dann sterben beide. Ist der Verliebte der einzige Wolf, steht der Partner nicht zur Wahl. Der Große böse Wolf verschont nur den eigenen Partner.
- **Wolfshund:** Entscheidet sich in Nacht 1 vor Amor endgültig für Dorf oder Wölfe und jagt als Wolf sofort mit. Er kommt zur eingestellten Wolfszahl dazu.
- **Gaukler:** Bekommt drei zufällige Karten aus Seherin, Fuchs, Leibwächter, Rabe, Jäger, Dorfältester, Bärenführer und Ritter, aber nur solche, die nicht ausgewählt sind. So gibt es keine Fähigkeit doppelt. Sind weniger als drei frei, lässt sich die Runde nicht starten und die Einrichtung erklärt, warum. Jede Karte wirkt eine Nacht und den Tag danach.
- **Stotternder Richter:** Vereinbart in Nacht 1 ein Zeichen. Danach kann der Moderator einmal pro Partie direkt nach einer Abstimmung **Zweite Abstimmung** wählen, solange der Richter lebt.
- **Kleines Mädchen:** Darf blinzeln, während die Wölfe wach sind. Wird es erwischt, wählt der Moderator es einfach als Opfer.
- **Dieb:** Zwei Regeln zur Wahl. **Er bestiehlt eine Person** (neue Runden): Er übernimmt ihre Rolle samt Ziel, Tränken oder Gauklerblatt, sie wird Dorfbewohner. Die Wolfszahl bleibt gleich, der Tausch zählt nie als Tod. **Zwei Reservekarten** (bisherige Regel): Wölfe, Dieb, beide Schwestern und festgesteckte Rollen liegen nie in der Reserve.
- **Wolfsjunges:** Ein oder zwei Junge ersetzen normale Wölfe, mindestens ein normaler Werwolf muss übrig bleiben. Stirbt ein Junges, darf das Rudel in der nächsten Nacht zwei verschiedene Häuser angreifen, solange ein normaler Werwolf lebt. Zwei tote Junge ergeben zwei Nächte mit je einem Zusatzangriff. Verzicht und Schutz verbrauchen ihn. Nur das erste Opfer kann geheilt oder infiziert werden. Diebstahl, Korrektur oder ein erfolgloser Angriff lösen nichts aus.
- **Nachtgast:** Schläft jede Nacht bei einer anderen Person, nie zweimal hintereinander bei derselben. Sein Haus steht dann leer: Angriff, Gift und Infektion gehen dort ins Leere, ein Trank ist trotzdem verbraucht. Rudel, zweiter Angriff, Großer böser Wolf, Weißer Werwolf und Hexengift treffen alle, die im Haus schlafen. Schutz gilt nur für die geschützte Person, Heilung rettet das ganze Haus, angesteckt wird nur der Bewohner. Schuss, Rost und Liebestod treffen nur die Person. Ist kein erlaubtes Haus übrig, bleibt er daheim und ist dort angreifbar.
- **Totengräber:** Erwacht jede Nacht vor der Seherin und sieht die Karten aller, die seit seinem letzten Aufruf gestorben sind. Gezeigt wird die Karte beim Tod, nie die Ursache, ein Partner oder ein Seitenwechsel. In Nacht 1 wird er nur nach dem Eröffnungstag mit dem Engel gerufen, weil sonst noch niemand tot ist. Stirbt er selbst, bleibt der Scheinaufruf. Werden Rollen beim Tod ohnehin offen gezeigt, weist die Einrichtung darauf hin, dass er dann nichts Neues erfährt.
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
11. Nur mit der Hausregel „Sobald das Dorf sie nicht mehr aufhalten kann“: Die Wölfe sind mindestens so viele wie alle anderen, und niemand kann sie noch aufhalten → Wölfe gewinnen vorzeitig.
    - **Eine Person gegen den letzten Wolf:** Kommt die Nacht, ist Schluss, auch wenn diese Person Bürgermeister, Rabe, Ritter, Flötenspieler oder Jester ist. Weiter geht es nur mit echter Chance: Hexe mit Gifttrank, Jäger mit offenem Schuss, Gaukler mit Jägerkarte, oder ein Bürgermeister, der diese Nacht überstehen kann (Leibwächter, Dorfältester mit Extraleben, Hexe mit Heiltrank, Nachtgast).
    - Kommt der Tag, darf ein Bürgermeister aus dem Dorf den Gleichstand noch entscheiden und den Wolf abwählen. Deshalb läuft die Partie dann weiter.
    - **Mehrere Übrige:** Weiter geht es auch, solange ein Rabe, ein Ritter, ein Flötenspieler oder ein Gaukler mit Karten lebt.
    - Immer weiter geht es bei einem gemischten Liebespaar, dem Weißen Werwolf außerhalb des Rudels, einem markierten Wolf vor der Wahl und einem Wolf mit Rost.
    - Nach der Amtsnachfolge wird nur gefragt, wenn sie noch etwas ändern kann.
12. Sonst weiter spielen. Mit der offiziellen Regel ist **Wölfe ≥ andere Personen kein Siegkriterium.**

Verstorbene Dorf-/Wolfteammitglieder gewinnen mit. Ein Wolf im eigenständigen Paar-Team bleibt für Nacht und Seherin Wolf, ist aber nicht mehr im normalen Wolf-Siegteam. Jester im eigenständigen Paar-Team hat kein Soloziel; im Modus „Nur verbunden“ bleibt sein Abstimmungssieg erhalten.

Zufall: Fisher-Yates und faire Auslassung mit `crypto.getRandomValues` und Rejection Sampling; Tests verwenden feste Seeds.

## Speicherung, Privatheit und Grenzen

- Ein Browser auf **einem Moderatorgerät** ist die Autorität. Ein geteilter Website-Link synchronisiert keine Partie; es gibt keinen Mehrgeräte-Modus oder Raumcode.
- Spielstand liegt unter `nachtrat.game.v1` im localStorage. Die versionierte Hülle enthält `schemaVersion`, `gameId`, `revision` und `savedAt`. Zod und zusätzliche Konsistenzprüfungen validieren Imports und Wiederaufnahme.
- Getrennt davon liegen `nachtrat.group.v1` (Gruppenvorlage), `nachtrat.draw.v1` (Favoriten) und `nachtrat.quick.v1` (Schnellwahl). **Lokale Daten löschen** entfernt alles.
- Web Locks verhindern paralleles Schreiben. Ein zweiter Tab ist im Lesemodus; eine bewusste Übernahme beendet den Schreibzugriff im bisherigen Tab. Zusätzlich prüft jeder Schreibvorgang Spiel-ID und Revision.
- Ein lokaler PIN verhindert versehentliche Einsicht. **localStorage und Export sind nicht verschlüsselt**, auch der PIN ist Bestandteil des privaten Spielstands. Mit Entwicklerwerkzeugen ist dieser lesbar. Das System setzt eine vertrauensvolle Runde voraus.
- Öffentliches Datenmodell ist eine explizite Positivliste. Geheime Einzelkarten ersetzen die komplette Moderatoroberfläche im DOM. Verdeckte Rollenkarten bleiben nicht mit geheimem Text im DOM.
- Rückgängig hält bis zu 160 bestätigte Zustände vor. Während der Rollenübergabe gibt es kein Zurück zu früheren Karten.
- Browser-Speicherfehler werden sichtbar gemeldet; fehlgeschlagene Aktionen werden nicht übernommen. Beschädigte Rohdaten können exportiert werden. Der ursprüngliche Zustand bleibt erhalten, bis ein Neustart oder Import bewusst ausgeführt wird.
- Das Moderator-Menü exportiert private JSON-Sicherungen. Import auf der Startseite. **Jede Sicherung enthält sämtliche Geheimnisse.** Vor Browserwechsel, Datenlöschung oder Wechsel zwischen localhost und Live-URL exportieren/importieren.
- Manuelle Korrekturen sind an sicheren Grenzen vor einer Nacht oder in der Diskussion möglich und haben die Ursache `moderator_correction`. Für andere Fehler erst Rückgängig verwenden. Ein manueller Abbruch ist klar als solcher markiert.
- Die Laptop-Version hat keine Vorlesestimme: Der Moderator liest selbst.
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
