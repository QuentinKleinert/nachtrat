# Nachtrat

Nachtrat führt eine Werwolfrunde mit 5–18 aktiven Personen durch Rollenverteilung, Nachtaktionen, Abstimmung und Spielende. Beide Oberflächen sind auf Deutsch.

| Spielen | Wer bedient das Spiel? | Wo liegt der Spielstand? |
| --- | --- | --- |
| [Nachtrat am Laptop](https://nachtrat.vercel.app) | Eine zusätzliche Person moderiert und führt das Gerät. | Im Browser auf diesem Gerät. Privater JSON-Export und Import sind möglich. |
| [Nachtrat Online](https://nachtrat-online.vercel.app) | Alle spielen auf ihren Handys. Wahlweise übernimmt eine zusätzliche Person die Spielleitung am Handy. | Im eigenen Nachtrat-Projekt auf Supabase. Jedes Mitglied erhält seine persönliche Ansicht. |

## Eine Online-Partie starten

1. Eine Person öffnet **Raum erstellen**, gibt ihren Namen ein und teilt den QR-Code, Link oder sechsstelligen Raumcode. Alle sitzen gemeinsam am Tisch.
2. Unter **Runde einstellen** wählt die Organisation die Wölfe, möglichen Spezialrollen, Hausregeln und Zeiten. Im automatischen Modus spielt die Organisation mit. Im moderierten Modus wird ein Mitglied zur Spielleitung bestimmt. Das kann auch eine andere Person als die Organisation sein.
3. Alle bestätigen **Ich bin bereit**. Änderungen an den Einstellungen setzen diese Bestätigung zurück. Die Organisation startet die Partie. Jede aktive Person öffnet **Privat öffnen**, liest ihre Karte und bestätigt sie auf ihrem Gerät.
4. Nachts zeigen alle Geräte denselben Aufruf. Im automatischen Modus bestätigen die lebenden Personen ihre Bereitschaft. Wer eine Aktion hat, bestätigt sie privat. Bei fehlenden Bestätigungen pausiert die Runde am Zeitende. Die Organisation kann Zeit geben oder ausdrücklich die angezeigten Standardaktionen anwenden.
5. Die Tagesdiskussion endet mit einer ausdrücklich gestarteten Wahl. Lebende Personen stimmen auf ihrem Gerät ab. Gleichstände, Jägerschüsse und die Amtsnachfolge folgen den gemeinsamen Spielregeln. Nach dem Ergebnis kann die Gruppe im selben Raum neu starten.

**Zwei Personen, ein Handy.** Vor dem Beitritt auf **Handy teilen** tippen. Jede Person legt einen eigenen Platz mit Namen und sechsstelliger PIN an und tritt demselben Raum bei. Mit **Sperren & weitergeben** kommt der Platzwähler zurück. Die nächste Person entsperrt ihren Zugang. Für mehrere Plätze am selben Tisch kann die Organisation längere Nachtzeiten einstellen. Die menschliche Spielleitung sollte für eine flüssige Moderation ein eigenes Gerät verwenden.

**Nach einem Verbindungsabbruch.** Den Raum im selben Browser wieder öffnen. Eine Aktion zählt, wenn ihre Serverbestätigung erscheint. Unter **Zugang sichern** kann man einen persönlichen Wiederherstellungscode für den Gerätewechsel erzeugen. Eine Übernahme rotiert den Code und entzieht dem vorherigen Zugang die Mitgliedschaft. Diesen Code privat aufbewahren. Beim Verteilen der Einladung ausschließlich den Raumcode oder den Einladungslink verwenden.

## Spielregeln, die beide Oberflächen teilen

Der Nachtplan richtet sich nach dem eingestellten Rollenpool. Eine ausgeschiedene Seherin, eine verdeckt ausgelassene Hexe oder eine unbesetzte Reservekarte behalten ihren öffentlichen Aufruf. Die Spielleitung sieht bei einem leeren Schritt **Scheinaufruf**, spricht den gewöhnlichen Satz und wartet. Die automatische Spielleitung verwendet das übliche Zeitfenster. Ohne lebende Person in dieser Rolle entsteht keine Rollenaktion. Dieb, Amor und das Kennenlernen des Liebespaars gehören ausschließlich zur ersten Nacht. Jäger und Jester haben keine reguläre Nachtphase.

Wölfe greifen gemeinsam ein zulässiges Ziel an. Online müssen alle lebenden Wölfe dasselbe Ziel bestätigen. Bei zwei Wölfen und zwei Dorfmitgliedern geht die Partie weiter. Das normale Wolfteam gewinnt, wenn alle Überlebenden zu diesem Team gehören. Die Engine wertet vorher alle Todesfolgen und vorrangigen Siegbedingungen aus. Die vollständige Reihenfolge und die Hausregeln stehen im [Handbuch zur Laptop-Version](docs/LAPTOP.md).

## Einstieg in die Codebasis

| Bereich | Verantwortung |
| --- | --- |
| `src/game/types.ts`, `setup.ts` | Rollen, Konfiguration, Spielzustände, Kartenzahl, Zufallsauslassung und Verteilung. |
| `src/game/rules.ts` | Nachtplan, zulässige Ziele, Paare, Tränke, Tod, Wahl, Siegprüfung und öffentliche Laptop-Ansicht. |
| `src/game/reducer.ts` | Verarbeitet einen bestätigten Spielbefehl. Hier liegen Phasenübergänge und Ressourcenverbrauch. |
| `src/content/roles.ts` | Deutsche Rollenkarten und öffentliche Aufrufe. |
| `src/ui/`, `src/storage/` | Laptop-Einrichtung, private Rollenübergabe, Moderation und validierte lokale Speicherung. |
| `online/src/game/`, `online/src/content/` | Kurze Re-Exporte aus der gemeinsamen Quelle im Hauptverzeichnis. |
| `online/src/App.tsx`, `online/src/ui/` | Raum, privater Bereich, geräteübergreifende Moderation, Stimmzettel und Ergebnis. |
| `online/src/client.ts`, `seats.ts`, `ui/DeviceGate.tsx` | Gastanmeldung, aktueller Spielstand, Wiederverbindung und PIN-geschützte Plätze. |
| `online/api/game.ts`, `online/server/proxy.ts` | Vercel-HTTP-Endpunkt. Leitet Anfragen mit dem Zugang der jeweiligen Person an Supabase weiter. |
| `online/server/http.ts`, `service.ts`, `repository.ts` | Authentifizierung, Mitgliedschaft, Befehlsquittungen, Wiederherstellung und Datenbankzugriff. |
| `online/server/model.ts`, `views.ts` | Verbindet persönliche Eingaben mit der gemeinsamen Engine. Erzeugt getrennte öffentliche, persönliche und moderierte Ansichten. |
| `online/supabase/migrations/` | Privates Raumschema, Zugriffsschutz, atomare Speicherung, Fristen, Änderungsbenachrichtigungen und Bereinigung. |
| `online/scripts/bundle-edge.mjs` | Baut aus dem Servercode die ausführbare Supabase-Funktion. |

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

Der lokale Online-Server nutzt standardmäßig den öffentlichen Nachtrat-Spieldienst. Für Entwicklung an der Datenbank und am Backend ein eigenes Supabase-Testprojekt konfigurieren. Die beiden optionalen Proxy-Variablen stehen in `online/.env.example`. Die URL und der Publishable Key sind öffentlich. Die Serverfunktion verwendet den von Supabase bereitgestellten Service-Schlüssel. Private Schlüssel gehören ausschließlich in die Serverumgebung.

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

```sh
npm run test:e2e
npm --prefix online run test:e2e
# TEST_BASE_URL überschreibt das Ziel, z. B. für eine Vorschau.
```

## Geprüfter Spielstand vom 9. Dezember 2026

Auf der öffentlichen Online-Adresse haben acht getrennte Chrome-Sitzungen im Handyformat denselben Raum genutzt. Zuerst spielten sieben Personen mit einer achten Person als Spielleitung, danach alle acht ohne Spielleitung. Beide Partien endeten nach Rollenverteilung, Nacht und Tageswahl mit einem Dorfsieg. Ein weiterer Browsertest hat zwei Plätze auf einem Gerät angelegt, zwischen ihnen gewechselt und die Entsperrung mit richtiger und falscher PIN geprüft.

Auf der öffentlichen Laptop-Adresse bestanden alle zehn Browsertests. Hinzu kamen 48 Tests für die gemeinsame Engine und 15 Online-Tests für Spielablauf und Datenbank. Beide Produktionsbuilds und beide Lint-Prüfungen waren erfolgreich. Die Browserläufe verwendeten Chrome. Physische iPhones und Android-Handys wurden in diesem Durchlauf nicht separat geprüft.

## Veröffentlichen und Fehler eingrenzen

Vercel bedient zwei eigenständige Projekte. Für `nachtrat` wird die Wurzel gebaut, für `nachtrat-online` das Verzeichnis `online`. Beide nutzen Vite, `npm ci`, `npm run build` und `dist`. Bei einem Git-basierten Build der Online-App muss Vercel Zugriff auf die gemeinsamen Quellen oberhalb von `online/` haben. Für direkte Datei-Deployments erzeugt `node online/scripts/stage-vercel.mjs online` das Dateimanifest einer eigenständigen App mit den aktuellen gemeinsamen Regeln. Mit `laptop` erzeugt das Skript das Manifest für die lokale Version.

Die Online-Engine läuft zusätzlich als Supabase Edge Function `nachtrat-game`. Nach einer Änderung an `src/game`, am Online-Server oder den Rollentexten das Bundle aus `online/` mit `node scripts/bundle-edge.mjs` neu bauen und die Funktion zusammen mit ihrer `deno.json` im **Nachtrat-Online-Projekt** veröffentlichen. Die Funktion verifiziert den Benutzer selbst mit Supabase Auth. Die Migrationen sind für dieses Projekt bestimmt. Neue Migrationen zuerst mit dem vorgesehenen Testschema prüfen. Anonyme Anmeldungen müssen im Nachtrat-Projekt aktiviert sein.

Wenn die Startseite lädt, aber kein Beitritt gelingt, zuerst `/api/game?op=config`, Gastanmeldung und die Funktionslogs prüfen. Scheint eine Wahl festzustecken, Phase, Zeitfenster, persönlichen Bestätigungsstatus und ausstehende Todesfolge prüfen. Die private Gesamtansicht darf ausschließlich der ernannten menschlichen Spielleitung zur Verfügung stehen. Zum Testen neuer Privatanzeigen immer zusätzlich die Antwort und den DOM einer unbeteiligten Person kontrollieren.
