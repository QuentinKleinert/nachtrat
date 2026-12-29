# Nachtrat

Eine vollständig lokale, deutsche Werwolf-App für **5–18 aktive Personen plus einen separaten Moderator**. React + TypeScript + Vite. Keine Registrierung, Datenbank, Analytik, KI- oder Spiel-API. Eigene SVG-Dorfillustration, alle Schriften lokal über Systemfonts.

## In zwei Minuten zum Spieleabend

1. **Neue Partie beginnen.** Spielerzahl und optional Moderatorname/PIN einstellen. Der Moderator spielt nicht mit.
2. Namen in Sitzreihenfolge eingeben oder zeilenweise einfügen. Die Voreinstellung für acht Aktive ist: zwei Wölfe, Seherin/Hexe/Jäger als möglicher Pool, davon genau eine Rolle geheim entfernen. Freie Plätze werden Dorfbewohner.
3. Hausregeln gemeinsam lesen und **Verbindlich mischen & starten** wählen. Das Gerät reihum geben, zwei Klicks pro Person: **Ich bin … · Karte ansehen → Verstanden · verdecken & weitergeben**. Die Karte bleibt offen, bis die Person sie selbst verdeckt. Beide Knöpfe sind kurz gesperrt, damit ein Doppelklick nicht die Karte der nächsten Person zeigt. Beim Fensterwechsel verdeckt sich die Karte automatisch und lässt sich wieder ansehen. Der Text auf der Karte gilt genau für diese Partie: Siegregel der Wölfe, Wissen der Seherin, Regeln für Amor und das Liebespaar sind schon eingesetzt.
4. Gerät zurück an den Moderator. Optional Bürgermeister wählen. Den angezeigten Nachtaufrufen folgen: Namen antippen, bestätigen, fertig. Jede Entscheidung lässt sich mit „Rückgängig“ zurücknehmen; direkt nach einem Schritt ist der Knopf kurz gesperrt, damit ein Doppelklick nichts überspringt. Was einer wachen Person gezeigt wird (Rolle für die Seherin, Opfer für die Hexe und so weiter), erscheint bildschirmfüllend groß und enthält nur ihre Information. Zum Zeigen an alle stets **Öffentliche Ansicht** verwenden.
5. Nach **Morgen auswerten** nur die Todesansage vorlesen. Jägerschüsse vollständig bearbeiten. Tagsüber diskutieren (mit oder ohne Timer) und anschließend abstimmen. Standard ist **Hände zählen**: Alle zeigen gleichzeitig, der Moderator tippt je erhobene Hand auf die Karte der Person. Ist es eindeutig, reicht ein Tipp. Das Ergebnis steht sofort daneben. Wer es genau braucht, wechselt zu **Einzeln erfassen**. Rabenstimmen und die doppelte Bürgermeisterstimme werden automatisch addiert. Die App erledigt Stichwahlen, Todesfolgen, Amtsnachfolge und Siegprüfung.

**Nächste Runde:** Am Ende startet **Sofort nochmal, alles gleich** ohne Rückfrage mit denselben Leuten, Rollen und Regeln, direkt mit der ersten Karte. **Gleiche Namen, Rollen anpassen** öffnet vorher die Einrichtung.

**Versprochen:** Kein Sieg nur wegen Wolfsgleichzahl. Keine zweite Abbuchung derselben Nacht. Keine toten Personen in regulären Zielauswahlen.

**Bei einem Fehler:** „Rückgängig“ stellt den letzten bestätigten Zustand einschließlich Ressourcen und Folgeaufgaben wieder her. Um ein früheres Wolfsziel zu korrigieren, bis zu diesem Schritt zurückgehen: Die spätere Hexenentscheidung wird verworfen. Bereits gehörte Informationen kann Rückgängig natürlich nicht ungeschehen machen.

**Unterbrechen:** Nach jedem bestätigten Schritt wird lokal gespeichert. Neu laden, „Partie fortsetzen“ und als Moderator öffnen. Unbestätigte Auswahlentwürfe werden nicht gespeichert. Der Diskussionstimer speichert eine Ablaufzeit, nicht nur einen Zähler.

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
- **Rabe:** Wacht als Letztes auf und markiert eine andere Person. Die Markierung wird am Morgen genannt und bringt in der ersten Runde der nächsten Abstimmung zwei Zusatzstimmen.
- **Urwolf:** Erwacht nach dem Rudel und darf einmal pro Partie das Opfer infizieren statt töten. Das Opfer überlebt, behält seine Karte und Fähigkeit und gehört ab dann zum Rudel. Schützt der Leibwächter das Opfer, scheitert die Infektion. Die Hexe sieht bei einer Infektion kein Opfer. Der Moderator sieht am Morgen einen privaten Hinweis zum Zeigen.
- **Großer böser Wolf:** Reißt nach dem Rudel ein zweites Opfer, solange noch kein Mitglied des Rudels gestorben ist. Der Leibwächter schützt auch davor, die Hexe heilt nur das Opfer des Rudels.
- **Weißer Werwolf:** Jagt mit dem Rudel, spielt aber allein. In jeder geraden Nacht darf er zusätzlich einen anderen Wolf töten. Er gewinnt nur als letzter Überlebender; solange er lebt, gewinnen weder Rudel noch Dorf.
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
11. Nur mit der Hausregel „Sobald das Dorf sie nicht mehr aufhalten kann“: Die Wölfe haben mindestens so viele Stimmen wie der Rest, kein gemischtes Liebespaar und kein Weißer Werwolf lebt, und weder eine Hexe mit Gifttrank, ein Jäger mit offenem Schuss, ein Rabe, ein Ritter, ein Flötenspieler, ein Gaukler mit Karten noch ein Bürgermeister-Stichentscheid des Dorfes kann das drehen → Wölfe gewinnen vorzeitig.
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
- Browserprüfung erfolgte mit Chrome, 1366×768 und 390×844. Safari/Firefox wurden nicht separat getestet; benötigt werden Web Locks und BroadcastChannel.

## Aufbau

- `src/game/`: reine Engine, Typen, Setup, Verteilung, Ziele, Nacht, Todesketten, Stimmen, Sieg, Command-Reducer; keine React-/DOM-/Speicherabhängigkeit.
- `src/content/`: zentrale deutsche Rollenhilfen und Aufrufe.
- `src/storage/`: Schema, Konsistenzprüfung, Revisionsschutz, JSON-Dateien.
- `src/ui/`: Einrichtung, geheime Übergabe, Nacht/Tag, Moderator, öffentliche Ansicht, Dialoge und Ergebnis.
- `src/styles/`: Design, responsive Layouts, sichtbarer Tastaturfokus, reduzierte Bewegung.
- `tests/e2e/`: vollständige Browserabläufe, Imports nur im Testkontext.

Der Paket-Lock ist enthalten. Die transitive Entwicklungsabhängigkeit `minimatch` unter TypeScript-ESLint wird auf die korrigierte Version 11.0.1+ überschrieben. Lint, Typecheck und Tests wurden damit ausgeführt; `npm audit` meldete anschließend null bekannte Schwachstellen.

Der genaue Prüfstand und die Deployment-Nachweise stehen in [docs/TESTBERICHT.md](TESTBERICHT.md).
