# Nachtrat – Prüfbericht

## Vorzeitiger Wolfssieg

Stand: 31. Dezember 2026, Commit `a91bfb8`. Nur Laptop-Version. **Am 31. Dezember 2026 auf nachtrat.vercel.app veröffentlicht.** Seite, JavaScript und CSS waren live identisch mit dem geprüften Paket, danach bestanden 93 von 93 Browsertests gegen die echte Seite, dazu der gemeldete Fall als eigener Test.

**Gemeldet:** Mit „Sobald das Dorf sie nicht mehr aufhalten kann“ ging eine Partie mit nur noch einer Seherin und einem Wolf weiter. **Ursache:** Ein Bürgermeister aus dem Dorf hielt die Partie immer offen, auch wenn als Nächstes die Nacht kam und er seinen Stichentscheid nicht mehr nutzen konnte. Rabe, Ritter, Flötenspieler und ein Gaukler ohne Jägerkarte verzögerten das Ende bei 1 gegen 1 ebenfalls. Zu früh endete keine Partie.

**Gegenrechnung** (`tests/endgame.ts`): spielt ein Endspiel über die echten Befehle mit allen erlaubten Zügen durch. Die anderen dürfen dabei erst ziehen, wenn sie die Wahl der Wölfe kennen. Nur wenn auch das nichts hilft, gelten die Wölfe als sicher.

| Prüfung                                              | Ergebnis                                         |
| ---------------------------------------------------- | ------------------------------------------------ |
| Eine Person gegen einen oder zwei Wölfe, alle Rollen | endet genau dann, wenn nichts mehr zu machen ist |
| Zwei Übrige, alle Paarungen, Ämter und Phasen        | kein verfrühter Sieg                             |
| Drei gegen drei, 95 zufällige beendete Stände        | kein verfrühter Sieg                             |
| Zufallspartien mit eingebauter Gegenrechnung         | 6.000 ohne Regelverstoß                          |
| `npm test`, `npm --prefix online test`               | 223 und 41 bestanden                             |
| Browser Laptop, gegen den fertigen Build             | 93 bestanden                                     |

**Festgelegt:** Steht nur noch der Jester gegen den letzten Wolf, gewinnen die Wölfe. Mit dem Weißen Werwolf und mit Raben, Ritter, Flötenspieler oder Gaukler in einer Gruppe von mehreren wird weiter ausgespielt, auch wenn das Ende rechnerisch schon feststeht.

## Totengräber, kurze Nächte und kompakte Ansichten

Stand: 31. Dezember 2026, Commit `316b592`, ausgehend von `ae042c1`. Mac, Node 24.10.0. Nur Laptop-Version. **Am 31. Dezember 2026 auf nachtrat.vercel.app veröffentlicht.** Seite, JavaScript und CSS waren live identisch mit dem geprüften Paket, danach bestanden 93 von 93 Browsertests gegen die echte Seite. Die übrigen Prüfungen liefen lokal mit fiktiven Namen.

| Prüfung                                  | Ergebnis                                                                                                                   |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Typecheck und Lint, Laptop und Online    | bestanden                                                                                                                  |
| `npm test`                               | 217 bestanden. Bei vier parallelen Läufen rissen zwei Tests nur ihr Zeitlimit, ungestört bestanden sie                     |
| `npm --prefix online test`               | 41 bestanden                                                                                                               |
| Produktionsbuild, Laptop und Online      | bestanden                                                                                                                  |
| Zufallspartien                           | 5.000 mit den Startwerten 600001 bis 605000, ohne Regelverstoß                                                             |
| Browser Laptop, gegen den fertigen Build | 93 bestanden, 0 übersprungen (Chrome Headless Shell)                                                                       |
| WebKit (Technik von Safari)              | 13 ausgewählte Abläufe bestanden: Totengräber, Schnellwahl, Wiederanzeige, Auslosen, Gruppe, Wahl und Hexe mit 18 Personen |

**Klicks der empfohlenen Runde mit zwölf Personen**, gezählt von „Nacht beginnen“ bis „Ansage erfolgt“, mit Privatkarten für Seherin und Hexe, ohne PIN und ohne Tränke:

| Ablauf      | Nacht 1               | Nacht 2               |
| ----------- | --------------------- | --------------------- |
| Geführt     | 7 Aufrufe · 18 Klicks | 4 Aufrufe · 12 Klicks |
| Schnellwahl | 7 Aufrufe · 16 Klicks | 4 Aufrufe · 11 Klicks |

**Unterkante des Auswerten-Knopfs**, Wahl mit Liebespaar und Rabenbonus. Alle Namen, Minus-Knöpfe und „Auswerten“ sind ohne Scrollen sichtbar und nicht verdeckt:

| Ansicht          | Fenster    | b0f7afd (laut Praxistest) | jetzt  |
| ---------------- | ---------- | ------------------------- | ------ |
| Wahl 12 Personen | 1366 × 768 | 955 px                    | 544 px |
| Wahl 18 Personen | 1366 × 768 | 1.203 px                  | 664 px |
| Wahl 18 Personen | 1280 × 680 | 1.200 px                  | 664 px |
| Hexe 18 Personen | 1280 × 680 | 748 px                    | 663 px |

Mit 24 Zeichen langen Namen, bei 125 % Zoom (1093 × 614) und am Handy (390 × 844) bleibt die Aktion immer im Bild, die Namen lassen sich darüber scrollen. Der Test holt jede Fläche einzeln ins Bild und prüft, dass nichts sie verdeckt.

| Fälle                                                                                               | Datei                                                       |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Totengräber: R28, jeder Tod genau einmal, Tod in der Kette, gleicher Aufruf                         | `src/game/roles.test.ts`, `tests/e2e/schnell.spec.ts`       |
| Aufrufe pro Nacht, Auslosen, Obergrenze, faire Ziehung, Ausweg bei Unmöglichem                      | `src/laptop/favorites.test.ts`, `tests/e2e/schnell.spec.ts` |
| Angekündigte Zahl der Aufrufe stimmt in jeder Nacht jeder Zufallspartie                             | `src/game/fuzz.test.ts`                                     |
| Doppelklick, Tastenwiederholung, Opferwechsel, feste Plätze, Ergebnis erneut zeigen, Gruppenvorlage | `tests/e2e/schnell.spec.ts`                                 |
| Messfälle aus dem Praxistest                                                                        | `tests/e2e/laptop.spec.ts`                                  |

**Beim Testen gefunden und behoben:** Mit allen 28 Rollen als Favoriten rechnete eine unmögliche Ziehung über acht Sekunden, jetzt wenige Millisekunden. Bei 18 Personen und 680 px Höhe lag die letzte Namenszeile zuerst unter der Aktionsleiste.

**Offen:** Der im Praxistest erwähnte Entwurf `Nachtrat-Kompakt.css` lag nicht vor. Das Layout ist nach der Beschreibung und den Messwerten gebaut. Zeiten am echten Tisch wurden nicht gemessen, nur Klicks. Echte Safari-Geräte, Tablets und Firefox wurden nicht geprüft.

## Rollenpool, Dieb, Flötenspieler, Wolfsjunges und Nachtgast

Stand: 31. Dezember 2026, Commit `ae042c1`, ausgehend von `b0f7afd`. Mac, Node 24.10.0. Nur Laptop-Version. **Am 31. Dezember 2026 auf nachtrat.vercel.app veröffentlicht.** Seite, JavaScript und CSS waren live identisch mit dem geprüften Paket, danach bestanden 70 von 70 Browsertests gegen die echte Seite. Die übrigen Prüfungen liefen lokal mit fiktiven Namen, ohne Produktionsdaten.

| Prüfung                                              | Ergebnis                                                                                      |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `npm ci`, `npm --prefix online ci` in frischer Kopie | bestanden                                                                                     |
| Typecheck und Lint, Laptop und Online                | bestanden                                                                                     |
| `npm test`                                           | 204 bestanden, 0 übersprungen                                                                 |
| `npm --prefix online test`                           | 41 bestanden, 0 übersprungen                                                                  |
| Produktionsbuild, Laptop und Online                  | bestanden                                                                                     |
| Zufallspartien                                       | 5.000 am Stück mit den Startwerten 300001 bis 305000, vorher 6.000 weitere, ohne Regelverstoß |
| Browser Laptop, gegen den fertigen Build             | 70 bestanden, 0 übersprungen (Chrome Headless Shell)                                          |
| Browser Online, lokaler Testdienst                   | 2 bestanden: moderiert und automatisch bis zum Dorfsieg                                       |
| WebKit 27.2 (Technik von Safari)                     | Einrichtung, Startliste, alle acht Karten und Diebstahl ohne Fehler                           |
| `npm audit --omit=dev`                               | 0 bekannte Schwachstellen im ausgelieferten Code, Hinweise nur bei Entwicklungswerkzeugen     |

Die Zufallspartien rechnen jede Nacht ein zweites Mal unabhängig nach (wer schläft wo, was trifft dieses Haus) und prüfen nach jedem Schritt Tote, Tränke, Wolfszahl, Diebstahl und Racheansprüche.

**Wo die Fälle aus dem Auftrag stehen**

| IDs                                                                         | Datei                                                                               |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| A01 bis A08, A10                                                            | `src/game/pool.test.ts`                                                             |
| A09                                                                         | `src/game/pool.test.ts` und `tests/e2e/briefing.spec.ts` (Fensterwechsel, Neuladen) |
| A03, A04, A10 in der Oberfläche                                             | `tests/e2e/briefing.spec.ts`                                                        |
| H01 bis H06, W01 bis W03, F01 bis F03, Beispielnacht mit Gegenprobe         | `src/game/nights.test.ts`                                                           |
| R01 bis R27                                                                 | `src/game/roles.test.ts`                                                            |
| P01 bis P04, Wiederaufnahme, Privatsphäre, Import, 18 lange Namen, Tastatur | `tests/e2e/briefing.spec.ts`                                                        |
| Neun ganze Partien mit zufälligem „Zurück“                                  | `tests/e2e/roles.spec.ts`                                                           |
| Gleiche Aufrufe bei toter, fehlender und verbrauchter Rolle                 | `src/laptop/moderation.test.ts`                                                     |
| Ältere Partien und Umwandlung                                               | `src/game/pool.test.ts` („Ältere Partien“)                                          |
| Online lehnt neue Rollen und Hausregeln ab                                  | `online/tests/laptop-rules.test.ts`                                                 |

**Beim Testen gefunden und behoben:** Wolfsjunges ohne erwachsenen Wolf in alten Einstellungen, überlappende Plätze im Sitzkreis bei 18 langen Namen. Zwei Läufe überschritten bei stark ausgelastetem Rechner nur ihre Zeitgrenze und bestanden bei der Wiederholung.

**Offen:** Die zweite Ausbaustufe (Eröffnungsdiskussion, Pechvogel, Medium, Barde, Pantomime, Aufschneider, Erbe) ist nicht umgesetzt. Echte Safari-Geräte, Tablets und Firefox wurden nicht geprüft. Die Hörprobe am Tisch, ob ein Scheinaufruf auffällt, können nur Menschen machen: Der Text ist gleich, die Pause macht der Moderator.

## Erste Veröffentlichung

Stand: 14. November 2026. Getestet auf dem Mac mit Node 24.10.0 und Google Chrome. Die Testprofile sind isoliert und enthalten ausschließlich fiktive Namen. Es werden keine Teststände im ausgelieferten Produkt mitgeliefert.

## Automatisierte Prüfungen

| Prüfung                            | Ergebnis                                                                |
| ---------------------------------- | ----------------------------------------------------------------------- |
| TypeScript (`npm run typecheck`)   | bestanden                                                               |
| ESLint (`npm run lint`)            | bestanden                                                               |
| Vitest (`npm test`)                | 47 Tests bestanden                                                      |
| Produktionsbuild (`npm run build`) | bestanden; statisches `dist/`                                           |
| Browser (`npm run test:e2e`)       | 10 Tests bestanden                                                      |
| Paketprüfung (`npm audit`)         | 0 bekannte Schwachstellen nach Korrektur einer Entwicklungsabhängigkeit |

Die Engine-Tests decken R01–R16, S01–S12 und T01–T06 des Bauauftrags ab. DOM- und Mehrtab-Aspekte von T04/T06 werden zusätzlich im Browser geprüft. Der Zufallstest verwendet 240 feste Seeds für Kartenanzahl, Wolfzahl, Ausschluss, eindeutige Spezialrollen und kontrollierte Reserven.

Zusätzlich geprüft: ungültiger Rollenpool und doppelte Namen, einzelne ausgelassene Spezialrolle, Schutzpause, Heilung ohne Angriff, ungültige Ziele, Enthaltungen, Selbstwahl bei der Bürgermeisterwahl, Mayor-Selbstentscheid im Gleichstand, Amtsnachfolge, Zusammenführen von Todesursachen, unveränderlicher Reducer, Timer-Ablaufzeit, Importkonsistenz, Speichervoll-Fehler und veraltete Schreibrevision.

## Browserabläufe

1. Acht Personen durch den vollständigen Einrichtungsassistenten, jede Karte über die zweistufige Freigabe öffnen und wieder verbergen, Bürgermeisterwahl, Nächte, Tagesabstimmungen bis zum Dorfsieg. Reload mitten in der Resolution, anschließend neue Partie mit denselben Namen.
2. Dieb übernimmt Hexe. Reservekarte und Hexeninformation ersetzen den gesamten Moderator-DOM; beide Tränke sind in derselben ersten Nacht verwendbar.
3. Gemischtes Paar auswählen und privat informieren; die Partnerrolle bleibt verborgen. Einen konstruierten gültigen Endspielstand importieren, Jägerverzicht abarbeiten, Paarsieg anzeigen.
4. Jester regulär per erfasster Tagesabstimmung wählen und Solosieg nach abgeschlossener Resolution anzeigen.
5. Öffentliche Ansicht auf fehlende private DOM-Inhalte prüfen. Reload bei offenem Jägerschuss erhält denselben Spielstand und löst keinen doppelten Schuss aus.
6. 390 × 844: Start und geheime Karte ohne horizontales Überlaufen. Fenster-blur entfernt den geheimen Kartentext aus dem DOM.
7. Zweiter Tab erhält Lesemodus; bewusste Übernahme überträgt den Schreibzugriff und sperrt den ersten Tab.
8. Beschädigtes localStorage zeigt eine verständliche Fehlermeldung und einen Rohdatenexport.
9. 390 × 844: Namensliste mit großen Sortiertasten, Rollenauswahl und Moderatoransicht ohne horizontales Überlaufen; Tagesabstimmung erreichbar.
10. Nach 15 Sekunden ist die Rollenkarte verdeckt. Doppelklick auf die Übergabe überspringt keine Person.

Die spezifischen Endspiele verwenden gültige, gezielt konstruierte JSON-Spielstände über den regulären Import. Das ist ergänzend zur vollständig durchgespielten Acht-Personen-Partie, keine Aussage, dass jeder mögliche Rollenpool manuell durchgespielt wurde.

## Sichtprüfung

Desktop 1366 × 768 und Smartphone 390 × 844 geprüft. Screenshots: `start-desktop.png`, `start-mobile.png`, `setup-mobile.png`, `roles-mobile.png`, `moderator-desktop.png`, `moderator-mobile.png`. Alle Screenshots wurden visuell kontrolliert. Hauptaktionen sind erreichbar, mobile Ansichten scrollen vertikal. Native Dialoge begrenzen den Fokus und lassen sich mit Esc schließen; geheime Einzelansichten und Karten sind ebenfalls per Esc verdeckbar. Reduzierte Bewegung wird berücksichtigt.

## Bereitstellung

Eigenes Vercel-Projekt `nachtrat`, Projekt-ID `prj_9ieCOJsPGzNKfDf9XuJY8oQcIEIV`, Team `quentinkleinerts-projects`. Statisches Vite-Projekt, Node 24, ohne Functions, Datenbank, Umgebungsgeheimnisse oder kostenpflichtige Erweiterungen. Der Website-Zugriff erfordert kein Vercel-Konto; die hochgeladenen Quellen sind nicht als öffentliche Source-Ansicht freigegeben.

**Live:** https://nachtrat.vercel.app

**Status:** READY · production. Deployment-ID: `dpl_Fmv9pWHvQzz7MhSneB52yuRu31o5`. Builddauer laut Vercel: ca. 18,5 Sekunden. Unveränderliche Deployment-Adresse: https://nachtrat-kwp9a82xn-quentinkleinerts-projects.vercel.app

**Nach Veröffentlichung:** Dieselben 10 Browsertests gegen die öffentliche Produktionsadresse bestanden (21,5 Sekunden). Damit wurden Einrichtung bis Dorfsieg, Sonderrollen, Reload, lokale Speicherung, Mehrtab-Schutz und mobile Layouts auch auf dem ausgelieferten Produktionsbuild geprüft. Die Live-Startseite wurde zusätzlich im sichtbaren Browser geöffnet, ohne Vercel-Anmeldung und ohne vorhandene Testpartie. Der vollständige Acht-Personen-Test meldete keine JavaScript-Fehler.

Reproduzieren: `npm run test:e2e -- --config playwright.production.config.ts`.

Es gibt keine Server-Functions oder Backend-Laufzeitlogs. Keine kostenpflichtigen Monitoring-Dienste oder Log-Drains eingerichtet. Die Prüfung ist eine Funktions- und Erreichbarkeitsprüfung zum Zeitpunkt der Abgabe, keine laufende Verfügbarkeitsüberwachung.

Der SHA-256 der zuletzt an Vercel übergebenen 29 Quelldateien steht in `source-sha256.txt`. Kein Git-Repository oder GitHub-Push wurde angelegt; die vollständigen Quellen und das Lockfile liegen lokal vor. Später hinzugefügte Prüfberichte und Produktions-Testkonfiguration sind nicht Bestandteil dieses ursprünglichen Upload-Hashes.

## Verbleibende Grenzen

Keine bekannte offene P0-Funktionsstörung nach den ausgeführten Prüfungen. Keine separate Safari-/Firefox- oder physische iPhone-Prüfung; responsive Prüfung erfolgte mit Chrome. Kein Mehrgeräte-Spiel, kein Service Worker und keine automatische Cloud-Sicherung. Lokaler PIN und JSON-Spielstand sind nicht verschlüsselt. Rückgängig umfasst höchstens 160 Schritte; Entwürfe und bereits erfahrene Informationen können nicht zurückgenommen werden. Browser-Sprachausgabe hängt von lokal verfügbaren Stimmen ab. Details zur Sieglogik und zum Wiederherstellen stehen in der README.

## Nachbesserung: alle lebenden Wölfe in der Aktionsüberschrift

Die private Wolfsaktion nennt jetzt alle lebenden Werwölfe in Sitzreihenfolge. Zwei Namen erscheinen beispielsweise als „Private Aktion · Dustin und Loris“. Nach dem Ausscheiden von Loris erscheint nur noch Dustin; ohne lebende Wölfe bleibt der Scheinaufruf. Auch längere Namenslisten können in der Überschrift umbrechen.

Die Änderung betrifft ausschließlich die Anzeige. Spielregeln, gespeicherte Partien, öffentliche Ansagen und Audio bleiben unverändert. Kein neues Datenformat und keine Migration. Die drei genannten Anzeigesituationen wurden mit der tatsächlichen React-Komponente gerendert und kontrolliert. Typecheck, Lint, alle 47 Engine-Tests und Produktionsbuild bestanden.

Die Korrektur wurde mit Deployment `dpl_81JRdXzdpRVRtyGZ13hiP3UWbxwp` veröffentlicht (READY, production; ca. 20 Sekunden Builddauer). Anschließend bestand der vorhandene vollständige Acht-Personen-Browsertest auf https://nachtrat.vercel.app erneut, einschließlich Nachtaktionen, Spielende, Reload und neuer Partie mit gleichen Namen. Dauer: 14,4 Sekunden.
