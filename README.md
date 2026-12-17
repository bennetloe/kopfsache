# Kopfsache – Lern-App fürs Handy

Eine Web-App (PWA), die sich auf dem iPhone wie eine normale App verhält:
eigenes Icon, Vollbild, funktioniert offline. Kein App Store, kein Developer-Account.

Drei Bereiche: **Wissen**, **Englisch** und **Rechnen** – plus Statistik und Optionen.

## Englisch – aktiv statt passiv

Ziel: Wörter nicht nur verstehen, sondern selbst schreiben und sprechen können.
Jedes Wort durchläuft Stufen, immer vom Deutschen ins Englische:

1. **Lückentext** – englischer Satz mit Lücke, deutsche Bedeutung und erster Buchstabe als Hilfe
2. **Aktiv abrufen** – nur das deutsche Wort, ohne Kontext
3. **Satz übersetzen** und **Sprechen** (laut sagen, dann Musterlösung anhören) im Wechsel

Dazu: **Typische Fehler** (Sätze korrigieren), **Aussprache** per 🔊, **eigene Wörter** hinzufügen.
Tipps sind erlaubt, zählen aber nur als „mühsam“. Beim Sprechen kannst du über das 🎤 der Tastatur diktieren.

## Kopfrechnen – Technik + Übung

22 Techniken (Runden & Ausgleichen, Verdoppeln/Halbieren, Kommazahlen, Prozent-Bausteine,
Rabatt & MwSt., Dreisatz, Überschlag …). Jede Technik: kurze Erklärung mit Beispiel → 8 Aufgaben →
**Lösungsweg** nach jeder Aufgabe. Stufe 2 und 3 schaltest du frei, wenn 7 von 8 Aufgaben stimmen
und du im Mittel schnell genug bist. Das **Rechentraining** mischt deine Techniken und wiederholt sie
in wachsenden Abständen.

## Allgemeinwissen

- **Tagestraining:** fällige Wiederholungen + 10 neue Fragen (einstellbar), Themen gemischt.
- **Wiederholung mit wachsendem Abstand (FSRS):** Was sitzt, kommt erst nach Wochen oder Monaten wieder;
  was wackelt, schon morgen. Falsche Antworten kommen in derselben Runde noch einmal.
- **Vom Wiedererkennen zum Abrufen:** Neue Fragen sind Multiple Choice. Nach zwei richtigen
  Antworten in Folge musst du die Antwort selbst eintippen (Tippfehler werden toleriert).
- **„Geraten“ oder „Gewusst“:** Ehrlich angeben – geratene Antworten kommen früher wieder.
- **Erklärung + Eselsbrücke** nach jeder Frage, mit Link zu Wikipedia.
- **Fragen bewerten:** 👍 / 👎 / ⚑ Melden. Unter Optionen exportierst du das Feedback.

## Veröffentlichen mit GitHub Pages (einmalig, ~10 Minuten)

1. Auf <https://github.com/new> ein neues Repository anlegen: Name `kopfsache`, **Public**,
   „Add a README file“ **nicht** anhaken → **Create repository**.
2. Ein Zugangs-Token anlegen (GitHub akzeptiert im Terminal kein normales Passwort):
   <https://github.com/settings/tokens/new> → Note: „kopfsache“, Expiration nach Wunsch,
   Haken bei **repo** → **Generate token** → Token kopieren (wird nur einmal angezeigt).
3. Im Terminal auf dem Mac (DEIN-NAME durch deinen GitHub-Benutzernamen ersetzen):
   ```bash
   cd ~/Documents/Claude/Allgemeinwissensapp
   git init
   git add .
   git commit -m "Erste Version"
   git branch -M main
   git remote add origin https://github.com/DEIN-NAME/kopfsache.git
   git push -u origin main
   ```
   Bei der Abfrage: Username = dein GitHub-Name, Password = das Token aus Schritt 2.
   Falls git nach Name/E-Mail fragt, vorher einmalig:
   `git config --global user.name "Dein Name"` und `git config --global user.email "deine@mail.de"`.
4. Auf GitHub im Repository: **Settings → Pages → Build and deployment → Source: „Deploy from a branch“**,
   Branch **main**, Ordner **/ (root)** → **Save**.
5. Nach 1–2 Minuten ist die App erreichbar unter
   `https://DEIN-NAME.github.io/kopfsache/`

## Aufs iPhone holen

1. Die Adresse in **Safari** öffnen.
2. **Teilen**-Symbol → **Zum Home-Bildschirm** → Hinzufügen.
3. Ab jetzt immer über das Icon „Kopfsache“ starten (nur dann bleibt der Lernstand dauerhaft gespeichert).

## Updates

Nach jeder Änderung:
```bash
cd ~/Documents/Claude/Allgemeinwissensapp
git add . && git commit -m "Update" && git push
```
Neue Inhalte holt sich die App beim nächsten Öffnen; Code-Änderungen greifen spätestens beim übernächsten Start.

## Dein Lernstand

Der Fortschritt liegt nur auf deinem Handy. Unter **Optionen → Sicherung** kannst du ihn als
Datei sichern (z. B. in iCloud Drive) und wieder laden – auch auf einem neuen Gerät.

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `content/*.json` | Wissensfragen, eine Datei pro Thema (Quelle zum Bearbeiten) |
| `content-en/*.json` | Englisch-Einträge, eine Datei pro Wortgruppe |
| `data/*.json` | daraus gebaute Dateien, die die App lädt |
| `tools/build.mjs` | prüft alle Inhalte und baut `data/` – nach Änderungen ausführen: `node tools/build.mjs` |
| `tools/test.mjs` | Tests für Lernlogik und Antwortprüfung |
| `js/srs.js` | Wiederholungsplanung (FSRS-4.5) |
| `js/match.js` | tolerante Prüfung getippter Antworten |
| `js/app.js` | Start, Tabs, Statistik, Einstellungen |
| `js/knowledge.js` / `js/english.js` / `js/math.js` | die drei Bereiche |
| `js/mathskills.js` | Rechentechniken: Erklärung, Aufgabengenerator, Lösungsweg |
| `js/ui.js` | gemeinsame Bausteine (Melden, Aussprache, Teilen …) |
| `feedback/` | hier exportiertes Feedback ablegen |

### Fragenformat

```json
{ "id": "ges-001", "lvl": 1, "r": "eu", "q": "Frage?", "a": "Antwort", "alt": ["Varianten"],
  "w": ["falsch 1", "falsch 2", "falsch 3"], "x": "Erklärung", "m": "Eselsbrücke (optional)" }
```
Weitere Typen: `"t": "tf"` (Stimmt das?), `"t": "num"` (Schätzfrage mit `min`, `max`, `step`, `tol`, `unit`),
`"t": "order"` (Reihenfolge mit `items: [{ "l": "Text", "v": Wert, "d": "Anzeige" }]`).
`"inp": false` verhindert den Freitext-Modus (für lange Antworten).
`lvl`: 1 = Basis, 2 = Erweitert, 3 = Experte. `r`: de / eu / welt.
