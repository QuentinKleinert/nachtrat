# Nachtrat

Nachtrat führt eine Werwolfrunde mit 5–18 aktiven Personen durch Rollenverteilung, Nachtaktionen, Abstimmung und Spielende. Beide Oberflächen sind auf Deutsch.

| Spielen                                               | Wer bedient das Spiel?                                                                                | Wo liegt der Spielstand?                                                                   |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [Nachtrat am Laptop](https://nachtrat.vercel.app)     | Eine zusätzliche Person moderiert und führt das Gerät.                                                | Im Browser auf diesem Gerät. Privater JSON-Export und Import sind möglich.                 |
| [Nachtrat Online](https://nachtrat-online.vercel.app) | Alle spielen auf ihren Handys. Wahlweise übernimmt eine zusätzliche Person die Spielleitung am Handy. | Im eigenen Nachtrat-Projekt auf Supabase. Jedes Mitglied erhält seine persönliche Ansicht. |

## Eine Online-Partie starten

**Ohne Spielleitung, mit Erzähler.** Ein Tischgerät (Handy, Tablet oder Laptop, gern an einer Bluetooth-Box) erstellt den Raum mit **Als Tischgerät**. Es spielt nicht mit, bekommt keine Rolle und sieht nichts Privates, leitet aber den Raum und erzählt laut: Begrüßung, jede Nachtrolle mit Aufwachen und Einschlafen, die Opfer am Morgen, Diskussionszeit mit Ansage eine Minute vor Schluss, Abstimmung, Stichwahl, Jäger, Nachfolge und Sieg. Der Erzähler nennt nur, was alle wissen dürfen; Scheinaufrufe klingen gleich. Unter **Erzähler** lassen sich Stimme und Tempo wählen und Probe hören. Der Bildschirm bleibt dabei an. Auf iPhones klingen die Premium-Stimmen (Einstellungen › Bedienungshilfen › Gesprochene Inhalte › Stimmen) am natürlichsten. Jedes Handy kann den Erzähler auch selbst einschalten, er sollte aber nur auf einem Gerät laufen.

1. Eine Person öffnet **Raum erstellen**, gibt ihren Namen ein und teilt den QR-Code, Link oder sechsstelligen Raumcode. Alle sitzen gemeinsam am Tisch.
2. Unter **Runde einstellen** wählt die Organisation die Wölfe, möglichen Spezialrollen, Hausregeln und das **Tempo**. Im automatischen Modus spielt die Organisation mit. Im moderierten Modus wird ein Mitglied zur Spielleitung bestimmt. Das kann auch eine andere Person als die Organisation sein.
3. Alle bestätigen **Ich bin bereit**. Änderungen an den Einstellungen setzen diese Bestätigung zurück. Die Organisation startet die Partie. Jede aktive Person öffnet **Privat öffnen**, liest ihre Karte in Ruhe und bestätigt sie. Die Karte hat keinen Timer und lässt sich jederzeit wieder aufdecken. Sobald alle bestätigt haben, beginnt die Nacht.
4. Nachts zeigen alle Geräte denselben Aufruf. Alle Lebenden tippen bei jedem Schritt auf **Bereit**, damit niemand sieht, wer gerade wirklich handelt. Wer eine Aktion hat, bestätigt sie privat.
   - **Entspannt (Standard):** Kein Zeitlimit. Ein Schritt endet, sobald alle bereit sind, frühestens nach einer zufälligen Mindestzeit von 8 bis 15 Sekunden. So verrät die Dauer nicht, ob eine Rolle lebt. Hängt es, kann die Organisation nach 30 Sekunden **Nicht mehr warten** wählen.
   - **Mit Zeitlimit:** Am Zeitende geht es ohne Pause weiter. Fehlende Aktionen verfallen.
   - Oben zeigt jedes Handy, was gerade zu tun ist: „Du bist dran. Augen auf!“ mit Sprung zur eigenen Aktion, sonst „Augen zu“ mit Bereit-Knopf, danach „Warten auf die anderen …“. Bei jedem neuen Schritt springt die Seite zu diesem Status.
   - Die Wölfe sehen die Vorschläge ihres Rudels. Am Ende zählt die Mehrheit der bestätigten Wölfe, bei Gleichstand gibt es keinen Angriff.
5. Am Morgen nennt ein Hinweis, wer gestorben ist, ob der Bär brummt und wen der Rabe markiert hat. Die Tagesdiskussion endet mit einer ausdrücklich gestarteten Wahl. Alle sehen, wie viele schon abgestimmt haben. Haben alle abgestimmt, folgt eine Bedenkzeit von 5 Sekunden, in der man noch umentscheiden kann, dann die Auswertung. Rollenkarte, Jägerschuss, Stichentscheid und Nachfolge haben nie ein Zeitlimit. Nach dem Ergebnis startet **Sofort nochmal, alles gleich** direkt eine neue Partie mit denselben Leuten und Regeln; **Zurück in die Lobby** erlaubt vorher Änderungen.

**Zwei Personen, ein Handy.** Vor dem Beitritt auf **Handy teilen** tippen. Jede Person legt einen eigenen Platz mit Namen und sechsstelliger PIN an und tritt demselben Raum bei. Mit **Sperren & weitergeben** kommt der Platzwähler zurück. Die nächste Person entsperrt ihren Zugang. Für mehrere Plätze am selben Tisch kann die Organisation längere Nachtzeiten einstellen. Die menschliche Spielleitung sollte für eine flüssige Moderation ein eigenes Gerät verwenden.

**Nach einem Verbindungsabbruch.** Den Raum im selben Browser wieder öffnen. Eine Aktion zählt, wenn ihre Serverbestätigung erscheint. Unter **Zugang sichern** kann man einen persönlichen Wiederherstellungscode für den Gerätewechsel erzeugen. Eine Übernahme rotiert den Code und entzieht dem vorherigen Zugang die Mitgliedschaft. Diesen Code privat aufbewahren. Beim Verteilen der Einladung ausschließlich den Raumcode oder den Einladungslink verwenden.

## Spielregeln, die beide Oberflächen teilen

**Rollen:** Werwolf, Dorfbewohner, Seherin, Hexe, Jäger, Amor, Dieb, Leibwächter, Jester sowie Dorfältester (übersteht den ersten Wolfsangriff still), Dorfdepp (überlebt die erste Abwahl, verliert dann sein Stimmrecht), Bärenführer (der Bär brummt morgens, wenn ein lebender Sitznachbar ein Wolf ist) und Rabe (markiert nachts eine Person, die in der ersten Runde der nächsten Abstimmung zwei Zusatzstimmen bekommt). Dazu Urwolf (infiziert einmal das Opfer des Rudels, statt es zu töten), Großer böser Wolf (reißt ein zweites Opfer, solange kein Wolf gestorben ist), Weißer Werwolf (spielt allein und darf jede zweite Nacht einen Wolf töten), Wildes Kind (wird zum Wolf, wenn sein Vorbild stirbt), zwei Schwestern (kennen einander), Fuchs (wittert Wölfe unter einer Person und ihren Nachbarn) und Sündenbock (stirbt bei Gleichstand am Tag). Nur am Laptop gibt es zusätzlich Flötenspieler, Ritter der rostigen Klinge, Wolfshund, Gaukler, Stotternden Richter, Kleines Mädchen, Engel, Wolfsjunges, Nachtgast und Totengräber (`laptopOnly` in `src/game/setup.ts`), dazu die Seherin-Regel „gut oder böse“ und Kartentexte, in denen die Hausregeln der Runde schon eingesetzt sind (`roleCard` in `src/content/roles.ts`). Urwolf, Großer böser Wolf und Weißer Werwolf ersetzen normale Wolfskarten; die Wolfszahl bleibt exakt. Infizierte und verwandelte Personen behalten ihre Karte, erfahren den Seitenwechsel privat und erwachen ab der nächsten Nacht mit dem Rudel. Dazu kommen dort ein Rollenpool mit geheimen Auslassungen und festen Rollen, der Sitzkreis und wählbare Regeln für Dieb, Flötenspieler und Ritter. Diese Hausregeln stehen als optionale Felder in `Config`: Fehlt eines, gilt die bisherige Regel, deshalb ändert sich online nichts.

**Hausregeln:** Stimme des Bürgermeisters (Stichentscheid oder doppelt wie offiziell), Siegbedingung der Wölfe (offiziell erst, wenn nur noch Wölfe leben, oder vorzeitig, sobald das Dorf sie weder per Abstimmung noch durch Gift, Jäger, Rabe oder Bürgermeister-Stichentscheid aufhalten kann), Amor darf sich selbst wählen, Diskussion mit oder ohne Timer, dazu die bisherigen Optionen für Seherin, Liebespaar, Bürgermeister, Rollenaufdeckung und Zufallsauslassung.

Der Nachtplan richtet sich nach dem eingestellten Rollenpool. Eine ausgeschiedene Seherin, eine verdeckt ausgelassene Hexe oder eine unbesetzte Reservekarte behalten ihren öffentlichen Aufruf. Die Spielleitung sieht bei einem leeren Schritt **Scheinaufruf**, spricht den gewöhnlichen Satz und wartet. Die automatische Spielleitung verwendet das übliche Zeitfenster. Ohne lebende Person in dieser Rolle entsteht keine Rollenaktion. Dieb, Amor und das Kennenlernen des Liebespaars gehören ausschließlich zur ersten Nacht. Jäger und Jester haben keine reguläre Nachtphase.

Wölfe greifen gemeinsam ein zulässiges Ziel an. Online zählt die Mehrheit der bestätigten Wölfe. Mit der offiziellen Siegregel geht die Partie bei zwei Wölfen und zwei Dorfmitgliedern weiter. Bleibt im Modus „Nur verbunden“ nur ein gemischtes Liebespaar übrig, endet die Partie unentschieden. Das normale Wolfteam gewinnt, wenn alle Überlebenden zu diesem Team gehören. Die Engine wertet vorher alle Todesfolgen und vorrangigen Siegbedingungen aus. Die vollständige Reihenfolge und die Hausregeln stehen im [Handbuch zur Laptop-Version](docs/LAPTOP.md).

## Einstieg in die Codebasis

| Bereich                                                 | Verantwortung                                                                                                                   |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `src/game/types.ts`, `setup.ts`                         | Rollen, Konfiguration, Spielzustände, Kartenzahl, Zufallsauslassung und Verteilung.                                             |
| `src/game/rules.ts`                                     | Nachtplan, zulässige Ziele, Paare, Tränke, Tod, Wahl, Siegprüfung und öffentliche Laptop-Ansicht.                               |
| `src/game/reducer.ts`                                   | Verarbeitet einen bestätigten Spielbefehl. Hier liegen Phasenübergänge und Ressourcenverbrauch.                                 |
| `src/content/roles.ts`                                  | Deutsche Rollenkarten und öffentliche Aufrufe.                                                                                  |
| `src/ui/`, `src/storage/`                               | Laptop-Einrichtung, private Rollenübergabe, Moderation und validierte lokale Speicherung.                                       |
| `online/src/game/`, `online/src/content/`               | Kurze Re-Exporte aus der gemeinsamen Quelle im Hauptverzeichnis.                                                                |
| `online/src/App.tsx`, `online/src/ui/`                  | Raum, privater Bereich, geräteübergreifende Moderation, Stimmzettel und Ergebnis.                                               |
| `online/src/client.ts`, `seats.ts`, `ui/DeviceGate.tsx` | Gastanmeldung, aktueller Spielstand, Wiederverbindung und PIN-geschützte Plätze.                                                |
| `online/api/game.ts`, `online/server/proxy.ts`          | Vercel-HTTP-Endpunkt. Leitet Anfragen mit dem Zugang der jeweiligen Person an Supabase weiter.                                  |
| `online/server/http.ts`, `service.ts`, `repository.ts`  | Authentifizierung, Mitgliedschaft, Befehlsquittungen, Wiederherstellung und Datenbankzugriff.                                   |
| `online/server/model.ts`, `views.ts`                    | Verbindet persönliche Eingaben mit der gemeinsamen Engine. Erzeugt getrennte öffentliche, persönliche und moderierte Ansichten. |
| `online/supabase/migrations/`                           | Privates Raumschema, Zugriffsschutz, atomare Speicherung, Fristen, Änderungsbenachrichtigungen und Bereinigung.                 |
| `online/scripts/bundle-edge.mjs`                        | Baut aus dem Servercode die ausführbare Supabase-Funktion.                                                                      |
| `online/server/local.ts`                                | Nur für die Entwicklung: Server, PGlite-Datenbank und Gast-Anmeldung vollständig lokal. Wird nicht gebündelt.                   |

### Eine Regel ändern

Beginne in `src/game` und bilde den konkreten Fall in `src/game/engine.test.ts` ab. Neue Texte gehören in `src/content/roles.ts`. Die Oberflächen übernehmen dieselbe Engine. Braucht eine Rolle eine neue Eingabe, ergänze für den Laptop den passenden Moderator-Schritt und online `taskFor`, Eingabeprüfung und `ActionForm`. Prüfe, welche Informationen beim Aufruf öffentlich sein dürfen, was nur die Person erfährt und wann die Wirkung feststeht. Bei inkompatiblen Änderungen an laufenden Partien die Engine- und Regelversion in `online/server/types.ts` berücksichtigen.

### Eine Online-Aktion verfolgen

Der Browser hält eine Auswahl zunächst lokal. Beim Bestätigen sendet er Raum, Partie, Phase, Befehls-ID und eigene Aktionsversion. Der Server verifiziert die Sitzung und ermittelt das Mitglied. Er prüft Phase, Berechtigung und Ziel, führt die Engine aus und schreibt den neuen Zustand mit Versionsprüfung. Die SQL-Funktion sperrt den Raum und prüft die Aktionsfrist nochmals anhand der Datenbankuhr. Gleiche Befehls-IDs können nach einer verlorenen Antwort wiederholt werden. Anschließend lädt der Browser seine Projektion. Realtime signalisiert Änderungen und ein regelmäßiger Abruf fängt Verbindungsunterbrechungen auf.

Der Server aktualisiert alle fünf Sekunden das Anwesenheitssignal der menschlichen Spielleitung, wenn diese den Raum abruft. Nach 15 Sekunden ohne Signal pausiert die moderierte Partie beim nächsten Abruf. Normale Ansichtsabrufe der Mitspielenden benötigen meist nur einen Lesezugriff.

Nachtschritte schreiten höchstens einmal pro Abruf fort. Nach längerem Schlaf des Handys startet das nächste Zeitfenster frisch. Abgelaufene Räume werden nach 24 Stunden Inaktivität unzugänglich und stündlich bereinigt. Die Löschung eines Raums entfernt auch seine Quittungen und Benachrichtigungen.

## Lokal entwickeln und testen

Node.js 24 und npm verwenden. Die Apps haben eigene Lockdateien. Befehle aus dem Wurzelverzeichnis ausführen.

```sh
npm ci
npm --prefix online ci
npm run dev                 # Laptop auf Port 5173
npm --prefix online run dev # Online auf Port 5174, in einem zweiten Terminal
```

Mit `npm --prefix online run dev:local` läuft die Online-Version komplett lokal auf Port 5175: eigener Spielserver mit dem aktuellen Code, Datenbank im Arbeitsspeicher (PGlite) und eine nachgebaute Gast-Anmeldung. Damit lassen sich Regel- und Serveränderungen im Browser testen, bevor die Supabase-Funktion veröffentlicht wird. Der Spielstand verschwindet beim Beenden.

Der lokale Online-Server `npm --prefix online run dev` nutzt dagegen standardmäßig den öffentlichen Nachtrat-Spieldienst. Für Entwicklung an der Datenbank und am Backend ein eigenes Supabase-Testprojekt konfigurieren. Die beiden optionalen Proxy-Variablen stehen in `online/.env.example`. Die URL und der Publishable Key sind öffentlich. Die Serverfunktion verwendet den von Supabase bereitgestellten Service-Schlüssel. Private Schlüssel gehören ausschließlich in die Serverumgebung.

```sh
npm test
npm run lint
npm run build
npm --prefix online test
npm --prefix online run lint
npm --prefix online run build
```

Für die Browsertests zuerst den jeweiligen Entwicklungsserver starten oder über `TEST_BASE_URL` die Adresse einer bereitgestellten Instanz setzen. Playwright verwendet vorhandenes Chrome auf dem Mac oder das mit `npx playwright install chromium` installierte Chromium.

Die Regeltests laufen ohne Netzwerk. Die Online-Tests vergleichen für beide Spielarten den Aufruf einer aktiven, ausgeschiedenen und ausgelassenen Seherin. Die Datenbanktests verwenden PostgreSQL über PGlite und prüfen unter anderem doppelte Befehle, konkurrierende Starts, die gleichzeitigen Bestätigungen von 18 Personen, Rechte und Geräteübernahme. Playwright verwendet getrennte Sitzungen mit fiktiven Personen. Die Online-Browsertests erstellen dafür echte temporäre Räume auf dem ausgewählten Spieldienst.

Zu beiden Regeltests gehören Suchläufe, die ganze Partien mit zufälligen Rollen, Hausregeln und Entscheidungen spielen und jeden Zwischenstand prüfen. Mit `FUZZ_GAMES=5000 npx vitest run src/game/fuzz.test.ts` lassen sie sich ausweiten.

```sh
npm run test:e2e
npm --prefix online run test:e2e
# TEST_BASE_URL überschreibt das Ziel, z. B. http://127.0.0.1:5175 für dev:local.
```

## Geprüfter Spielstand vom 9. Dezember 2026

Lokal bestanden 64 Engine-Tests, 28 Online-Tests (Spielablauf, Tempo, neue Rollen und Datenbank über PGlite) sowie alle Browsertests gegen `dev:local`. Nach der Veröffentlichung (Supabase-Funktion Version 6, danach beide Vercel-Seiten) bestanden auf den öffentlichen Adressen alle 12 Laptop-Browsertests und beide Online-Browsertests. Dort spielten acht getrennte Chrome-Sitzungen im Handyformat zuerst moderiert mit Zeitlimit und danach automatisch ohne Zeitlimit bis zum Dorfsieg. Beide Produktionsbuilds und Lint-Prüfungen waren erfolgreich. Physische iPhones und Android-Handys wurden nicht separat geprüft.

## Veröffentlichen und Fehler eingrenzen

Vercel bedient zwei eigenständige Projekte. Für `nachtrat` wird die Wurzel gebaut, für `nachtrat-online` das Verzeichnis `online`. Beide nutzen Vite, `npm ci`, `npm run build` und `dist`. Die Projekte sind **nicht** mit GitHub verbunden: Ein Push veröffentlicht nichts. `node online/scripts/stage-vercel.mjs online <Zielordner>` schreibt eine eigenständige App mit den aktuellen gemeinsamen Regeln in einen neuen Ordner, mit `laptop` die lokale Version. Dort mit der Vercel-CLI veröffentlichen, zum Beispiel `VERCEL_ORG_ID=<Team> VERCEL_PROJECT_ID=<Projekt> npx vercel deploy --prod`.

Die Online-Engine läuft zusätzlich als Supabase Edge Function `nachtrat-game`. Nach einer Änderung an `src/game`, am Online-Server oder den Rollentexten das Bundle aus `online/` mit `node scripts/bundle-edge.mjs` neu bauen und die Funktion zusammen mit ihrer `deno.json` im **Nachtrat-Online-Projekt** veröffentlichen: `npx supabase functions deploy nachtrat-game --remote=<Projekt-Ref> --no-verify-jwt --use-api` (nach einmaligem `npx supabase login`). Funktion und Vercel-Frontend gehören zusammen: zuerst die Funktion, dann das Frontend veröffentlichen. Eine neue `ENGINE_VERSION` pausiert laufende Partien der Vorversion; Räume in der Lobby übernehmen die neuen Einstellungen mit Standardwerten. Die Funktion verifiziert den Benutzer selbst mit Supabase Auth. Die Migrationen sind für dieses Projekt bestimmt. Neue Migrationen zuerst mit dem vorgesehenen Testschema prüfen. Anonyme Anmeldungen müssen im Nachtrat-Projekt aktiviert sein.

Wenn die Startseite lädt, aber kein Beitritt gelingt, zuerst `/api/game?op=config`, Gastanmeldung und die Funktionslogs prüfen. Scheint eine Wahl festzustecken, Phase, Zeitfenster, persönlichen Bestätigungsstatus und ausstehende Todesfolge prüfen. Die private Gesamtansicht darf ausschließlich der ernannten menschlichen Spielleitung zur Verfügung stehen. Zum Testen neuer Privatanzeigen immer zusätzlich die Antwort und den DOM einer unbeteiligten Person kontrollieren.
