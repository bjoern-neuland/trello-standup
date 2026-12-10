# Trello Standup

Hilfen für das Daily Standup mit Trello, ähnlich der Standup-Funktion in Jira: Alle Mitglieder eines Boards kommen in
alphabetischer Reihenfolge dran, jede Person hat einen Timer (Standard 1:30 Minuten, einstellbar), und angezeigt werden nur die Karten der
Person, die gerade spricht.

Das Repo enthält zwei voneinander unabhängige Lösungen:

| | **Lesezeichen** | **Power-Up „Standup“** |
|---|---|---|
| Darstellung | Sprecher-Leiste über dem echten Trello-Board | Eigene Board-Ansicht im Vollbild |
| Filtern | Echter Trello-Filter (über Trellos internen Filterspeicher) | Die Ansicht zeigt selbst nur die Karten der Person |
| Einrichtung | Lesezeichen ziehen, fertig | Power-Up im Trello-Adminportal anlegen (Workspace-Admin/Collaborator) |
| Einstellungen | pro Board im Browser (LocalStorage) | pro Person und Board bei Trello |
| Karten bearbeiten | ja, es ist das echte Board | nur ansehen; Klick öffnet die echte Karte |
| Robust bei Trello-Updates | hängt an Trello-Interna (mit Rückfallweg) | ja, nur dokumentierte Power-Up-Funktionen |

## Lesezeichen

### Installieren

**[→ Installationsseite öffnen](https://bjoern-neuland.github.io/trello-standup/install.html)** und den blauen Button
„Standup“ in die Lesezeichenleiste ziehen (`Cmd+Shift+B` bzw. `Strg+Shift+B` blendet sie ein). Auf der Seite gibt es auch
eine Anleitung, um das Lesezeichen von Hand anzulegen.

(GitHub entfernt `javascript:`-Links aus READMEs, deshalb liegt der Button auf der Installationsseite.)

### Benutzen

- Trello-Board öffnen, Lesezeichen klicken: Die Leiste erscheint und das Board filtert auf die erste Person.
- **Weiter** / **◀** wechselt die Person, **Pause** hält den Timer an, **Beenden** (oder erneuter Klick aufs Lesezeichen)
  entfernt Leiste und Filter.
- **⚙** Einstellungen, wirken sofort:
  - Timer anzeigen (Standard: an). Ohne Timer steht der Name mittig.
  - Redezeit pro Person in Sekunden (Standard: 90 = 1:30, erlaubt 10–3600; nur mit Timer).
  - Nach Ablauf automatisch zur nächsten Person (Standard: aus, nur mit Timer wählbar).
  - Übergang zwischen Personen (Standard: aus): kurze Animation (≤ 1 s) mit Avatar und Name – Spotlight, Feuerwerk,
    Konfetti-Kanone, Emoji-Regen, Karten-Flip, Wisch oder zufällig. Nach der Auswahl läuft sie einmal als Vorschau.
  - Teilnehmer: Wer abgewählt ist, wird übersprungen. Neue Board-Mitglieder sind automatisch dabei.

### Wie es funktioniert

Ein Power-Up kann den Board-Filter von Trello nicht setzen. Das ist in der Power-Up-API nicht vorgesehen
([Trello-Team dazu](https://community.developer.atlassian.com/t/applying-card-filters-using-t-navigate/31619)), und
`?filter=` in der URL liest Trello nur beim kompletten Laden der Seite. Das Lesezeichen läuft deshalb direkt auf trello.com:

- Mitglieder holt es mit der bestehenden Anmeldung über `GET /1/boards/{board}/members`.
- Den Filter setzt es direkt in Trellos internem Filterspeicher – demselben, den der Filter-Dialog benutzt
  (`viewFilters.setFilter(...)` mit einem Mitglieder-Filter). Dieses Objekt ist nur erreichbar, solange der Dialog offen
  ist; deshalb öffnet das Lesezeichen ihn beim Start einmal unsichtbar und merkt sich die Referenz. Danach wechselt der
  Filter ohne sichtbaren Dialog in wenigen Millisekunden.
- Klappt das nicht (etwa weil Trello intern umgebaut hat), bedient es ersatzweise den Filter-Dialog: alten Filter löschen,
  Person auswählen, Dialog schließen. Das funktioniert, der Dialog blinkt dabei aber kurz auf.
- Die Leiste liegt in einem Shadow DOM, damit sich Trellos CSS und die Leiste nicht gegenseitig stören.
- Trellos Content-Security-Policy verbietet das Nachladen von Code; deshalb steckt alles im Lesezeichen selbst.
  `install.html` setzt es aus `js/standup-session.js` und `js/bookmarklet.js` zusammen.

Nach Änderungen an diesen beiden Dateien muss das Lesezeichen neu von der Installationsseite gezogen werden.

## Power-Up „Standup“

### Einrichten

Einmalig pro Trello-Workspace, durch einen Workspace-Admin oder Collaborator der App:

1. Im [Power-Up-Adminportal](https://trello.com/apps/admin) eine neue App im Workspace des Boards anlegen.
2. **Iframe-Konnektor-URL:** `https://bjoern-neuland.github.io/trello-standup/`
3. Unter **Funktionen** aktivieren: **Board-Schaltflächen** (`board-buttons`) und **Einstellungen anzeigen** (`show-settings`).
   OAuth und Autorisierung werden nicht gebraucht.
4. Auf dem Board: Power-Ups → „Power-Ups hinzufügen“ → bei den eigenen Power-Ups die App hinzufügen.

### Benutzen

Button **Standup** oben am Board: Die Ansicht öffnet sich im Vollbild und zeigt die Listen mit den Karten der Person,
die dran ist. Ein Klick auf eine Karte öffnet die echte Karte.

Einstellungen: Board → Power-Ups → bei der App „Einstellungen“ → „Power-Up-Einstellungen bearbeiten“. Sie gelten pro Person
und Board (`t.set('board', 'private', …)`) und greifen beim nächsten Öffnen:

- Timer anzeigen, Redezeit pro Person, automatischer Wechsel, Übergang zwischen Personen, Teilnehmer (wie beim
  Lesezeichen).
- **Spalten in der Board-Ansicht:** Listen wie Backlog oder Done ausblenden.

## Aufbau

```
js/standup-session.js         Gemeinsam: Reihenfolge, Timer, automatischer Wechsel (ohne Trello-Abhängigkeit)
js/transitions/core.js        Gemeinsam: Übergangsanimationen beim Sprecherwechsel (ohne Trello-Abhängigkeit)
js/transitions/<effekt>.js    je ein Effekt (Spotlight, Feuerwerk, Konfetti, Emoji, Karten-Flip, Wisch)

Lesezeichen
  js/bookmarklet.js           Sprecher-Leiste, Einstellungen, Steuerung des Trello-Filters
  install.html                Installationsseite, baut den javascript:-Link

Power-Up "Standup"
  index.html, js/client.js    Iframe-Konnektor: Board-Button und Einstellungs-Popup
  view.html, js/view.js       Eigene Board-Ansicht
  settings.html, js/settings.js  Einstellungs-Popup
  js/settings-store.js        Einstellungen im Power-Up-Speicher von Trello
```

Alles ist statisches HTML/JS ohne Build-Schritt und läuft auf GitHub Pages. Änderungen am Power-Up sind nach dem Push und
dem Neuladen des Boards aktiv (Cache ggf. mit `Cmd+Shift+R` umgehen).

## Grenzen

- Das Lesezeichen bedient Trellos Oberfläche über interne Merkmale (`data-testid` der Filter-Buttons, Mitgliederauswahl).
  Der direkte Filter nutzt eine interne Trello-Struktur (`viewFilters`); fällt sie weg, greift automatisch die Bedienung
  des Filter-Dialogs. Baut Trello auch den Dialog um, muss `js/bookmarklet.js` angepasst werden. Nach einem Neuladen der Seite muss das
  Lesezeichen erneut geklickt werden.
- Die Board-Ansicht ist ein Nachbau: Abzeichen anderer Power-Ups und Cover-Bilder fehlen, Karten lassen sich dort nicht
  verschieben. Gezeigt werden nur offene Karten in offenen Listen. Ein Klick auf eine Karte öffnet sie in einem neuen Tab,
  weil Trellos Kartenansicht (`t.showCard`) das Vollbild schließen würde.
- Das Power-Up bekommt von Trello nur die öffentlichen Profilangaben. Wer Name oder Avatar nicht öffentlich freigegeben hat,
  erscheint dort mit abgekürztem Namen bzw. Initialen. Das Lesezeichen nutzt wie die Trello-Oberfläche die Angaben, die im
  selben Workspace sichtbar sind.
