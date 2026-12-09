# Nachtrat

Eine vollständig lokale, deutsche Werwolf-App für **5–18 aktive Personen plus einen separaten Moderator**. React + TypeScript + Vite. Keine Registrierung, Datenbank, Analytik, KI- oder Spiel-API. Eigene SVG-Dorfillustration, alle Schriften lokal über Systemfonts.

## In zwei Minuten zum Spieleabend

1. **Neue Partie beginnen.** Spielerzahl und optional Moderatorname/PIN einstellen. Der Moderator spielt nicht mit.
2. Namen in Sitzreihenfolge eingeben oder zeilenweise einfügen. Die Voreinstellung für acht Aktive ist: zwei Wölfe, Seherin/Hexe/Jäger als möglicher Pool, davon genau eine Rolle geheim entfernen. Freie Plätze werden Dorfbewohner.
3. Hausregeln gemeinsam lesen und **Verbindlich mischen & starten** wählen. Das Gerät reihum geben: **Ich bin … → Rolle anzeigen → Karte verbergen → Verstanden**. Die Karte bleibt offen, bis die Person sie selbst verdeckt; mit **Nochmal ansehen** lässt sie sich vor dem Weitergeben erneut aufdecken. Beim Fensterwechsel verdeckt sie sich automatisch.
4. Gerät zurück an den Moderator. Optional Bürgermeister wählen. Den angezeigten Nachtaufrufen folgen und jede Entscheidung bewusst bestätigen. **Private Auskunft** zeigt ausschließlich die Information für die jeweilige wache Person. Zum Zeigen an alle stets **Öffentliche Ansicht** verwenden.
5. Nach **Morgen auswerten** nur die Todesansage vorlesen. Jägerschüsse vollständig bearbeiten. Tagsüber diskutieren (mit oder ohne Timer) und anschließend abstimmen. Standard ist **Hände zählen**: Alle zeigen gleichzeitig, der Moderator tippt je erhobene Hand auf die Karte der Person. Wer es genau braucht, wechselt zu **Einzeln erfassen**. Rabenstimmen und die doppelte Bürgermeisterstimme werden automatisch addiert. Die App erledigt Stichwahlen, Todesfolgen, Amtsnachfolge und Siegprüfung.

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

Umgesetzt sind Werwolf, Dorfbewohner, Seherin, Hexe, Jäger, Amor, Dieb, Leibwächter, Jester, Dorfältester, Dorfdepp, Bärenführer und Rabe. Bürgermeister ist ein getrenntes Zusatzamt; kein kleines Mädchen.

- **Dorfältester:** Der erste Wolfsangriff, der ihn wirklich trifft (nicht geschützt, nicht geheilt), tötet ihn nicht. Niemand erfährt davon. Gift, Jägerschuss und Abstimmung wirken sofort.
- **Dorfdepp:** Wird er am Tag abgewählt, wird er enttarnt und lebt weiter, darf aber nicht mehr abstimmen und verliert ein Bürgermeisteramt (er bestimmt dann einen Nachfolger). Beim zweiten Mal scheidet er aus.
- **Bärenführer:** Am Morgen brummt der Bär öffentlich, wenn einer der beiden nächsten lebenden Sitznachbarn ein Werwolf ist.
- **Rabe:** Wacht als Letztes auf und markiert eine andere Person. Die Markierung wird am Morgen genannt und bringt in der ersten Runde der nächsten Abstimmung zwei Zusatzstimmen.
- **Bürgermeister:** Je nach Hausregel eine Stimme mit Stichentscheid oder eine doppelte Stimme (offiziell) und dann Stichwahl bei Gleichstand.

Eine Todesauflösung ist ein gespeicherter Zustand: primäre Opfer gleichzeitig markieren, Liebestode schließen, Jägerschüsse in Sitzreihenfolge mit weiteren Folgen abarbeiten. **Erst danach** wird in dieser Reihenfolge geprüft:

1. Jester mit aktivem Soloziel direkt durch `day_vote` ausgeschieden → Jester gewinnt allein, auch wenn danach niemand lebt.
2. Niemand lebt → Unentschieden.
3. Das eigenständige Paar-Team lebt vollständig als einzige zwei Personen → Paar gewinnt.
4. Kein lebender Wolf, kein lebendes eigenständiges Paar-Team und mindestens ein lebendes Dorfteammitglied → Dorf gewinnt.
5. Alle Lebenden gehören dem normalen Wolfteam an → Wölfe gewinnen.
6. Ausschließlich ein neutraler Jester lebt → Unentschieden.
7. Leben nur noch die beiden Partner eines verbundenen, gemischten Liebespaars (Modus „Nur verbunden“) → Unentschieden, weil keiner den anderen ausschalten darf.
8. Nur mit der Hausregel „Sobald das Dorf sie nicht mehr aufhalten kann“: Die Wölfe haben mindestens so viele Stimmen wie der Rest, kein gemischtes Liebespaar lebt, und weder eine Hexe mit Gifttrank, ein Jäger mit offenem Schuss, ein Rabe noch ein Bürgermeister-Stichentscheid des Dorfes kann das drehen → Wölfe gewinnen vorzeitig.
9. Sonst weiter spielen. Mit der offiziellen Regel ist **Wölfe ≥ andere Personen kein Siegkriterium.**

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
