# CLAUDE.md

Hinweise für Claude Code zu diesem Repo. Nutzerdoku steht in `README.md`; hier steht, was man zum Weiterentwickeln
wissen muss, inklusive der Sackgassen, die schon untersucht wurden.

## Arbeitsregeln

- **Sprache:** Kommunikation, Kommentare und Doku auf Deutsch. Bezeichner im Code englisch.
- **Kein Commit, kein Push** durch Claude. Der Nutzer committet und pusht selbst; nach jedem Push muss er ggf. das
  Lesezeichen neu ziehen (siehe unten). Am Ende einer Änderung den passenden `git`-Befehl als Vorschlag nennen.
- Bei Unklarheiten nachfragen statt raten. Bevor man Trello-Interna anfasst: erst untersuchen (Playwright), dann ändern.
- **Das Repo ist öffentlich** (GitHub Pages): keine Board-URLs, Namen/Benutzernamen von Teammitgliedern, App-IDs,
  E-Mail-Adressen oder sonstige interne Daten in Code, Doku oder Commits schreiben. Für Tests die Board-URL beim Nutzer
  erfragen.

## Was das Projekt ist

Hilfe für das Daily Standup in Trello (ähnlich Jiras Standup-Funktion): Board-Mitglieder kommen alphabetisch dran, mit
Timer (Standard 90 s, einstellbar), und angezeigt werden nur die Karten der Person, die gerade spricht.

Zwei **voneinander unabhängige** Lösungen im selben Repo:

1. **Lesezeichen „Standup“** (Bookmarklet, ohne Power-Up) – die Hauptlösung. Läuft direkt auf trello.com, blendet eine
   Sprecher-Leiste über dem echten Board ein und setzt den **echten Trello-Filter**.
2. **Power-Up „Standup“** (ohne Lesezeichen) – Board-Button öffnet eine **eigene Board-Ansicht** im Vollbild
   (`t.modal`), die selbst filtert. Nutzt nur dokumentierte Power-Up-Funktionen, ist aber ein Nachbau (nur ansehen).

Hosting: statische Dateien auf GitHub Pages, `https://bjoern-neuland.github.io/trello-standup/`. Kein Build-Schritt,
kein Backend, keine Abhängigkeiten außer der Trello-Client-Library (`https://p.trellocdn.com/power-up.min.js`).

## Dateien

```
js/standup-session.js   Gemeinsam: Reihenfolge, Timer, Auto-Wechsel, normalizeSpeakingTime, formatTime,
                        renderTimer, renderAvatar. Keine Trello-Abhängigkeit (wird ins Lesezeichen eingebettet).
js/transitions/         Übergangsanimationen beim Sprecherwechsel (gemeinsam, keine Trello-Abhängigkeit).
  core.js               Overlay mit Avatar/Name, Canvas-Partikel-Engine, registerTransition(),
                        transitionOptions(), createSpeakerTransition(container). ≤ 1 s, pointer-events: none,
                        bei prefers-reduced-motion nur Einblenden. Bewusst keine fremde Bibliothek (CSP, Größe,
                        Lizenz – Animate.css steht unter Hippocratic License).
  <effekt>.js           Ein Effekt pro Datei, nur ein Aufruf registerTransition({ id, label, css, build }),
                        keine eigenen Globals (im Lesezeichen landet alles in einer IIFE).
                        Neuer Effekt: Datei anlegen und in view.html, settings.html und install.html
                        (TRANSITION_FILES) eintragen – die Reihenfolge dort ist die Reihenfolge in der Auswahl.

Lesezeichen
  js/bookmarklet.js     function runStandupBookmarklet(): Leiste (Shadow DOM), Einstellungen (localStorage),
                        Mitglieder (Trello-REST mit Session-Cookie), Filter setzen (siehe unten).
  install.html          Baut den javascript:-Link: lädt standup-session.js + transitions/*.js + bookmarklet.js
                        (cache: 'no-store'), ersetzt '__BUILD__' durch das neueste Last-Modified-Datum,
                        wickelt alles in eine IIFE.

Power-Up
  index.html, js/client.js      Iframe-Connector: Capability board-buttons (Text "Standup" → t.modal fullscreen
                                view.html) und show-settings (t.popup settings.html).
  view.html, js/view.js, css/view.css   Eigene Board-Ansicht: t.lists('id','name','cards'), filtert nach Mitglied,
                                        t.render() lädt bei Board-Änderungen neu, Karte öffnet in neuem Tab.
  settings.html, js/settings.js, css/settings.css   Einstellungs-Popup (zweispaltige Checklisten).
  js/settings-store.js  t.get/t.set('board', 'private', 'settings') + DEFAULT_SETTINGS + loadStandupMembers().
img/                    Icons für den Board-Button.
```

Skripte werden klassisch per `<script>` geladen (keine Module); geteilte Funktionen sind Globals. Die Kopfzeilen
`/* global … */` und `/* exported … */` pflegen.

## Einstellungen

| Feld | Standard | Lesezeichen | Power-Up |
|---|---|---|---|
| `disabledMemberIds` | `[]` | ✔ | ✔ (gespeichert werden Abgewählte, neue Mitglieder sind automatisch dabei) |
| `showTimer` | `true` | ✔ | ✔ |
| `speakingTimeSeconds` | `90` (gültig 10–3600, sonst Standard) | ✔ | ✔ |
| `autoAdvance` | `false` (nur mit Timer wirksam) | ✔ | ✔ |
| `transition` | `'none'` (`spotlight`, `fireworks`, `confetti`, `emoji`, `flip`, `swipe`, `random`) | ✔ | ✔ |
| `hiddenListIds` | `[]` | – | ✔ (Spalten der Board-Ansicht) |

- Lesezeichen: `localStorage['trello-standup:settings:<shortLink>']` auf trello.com, wirkt sofort (Runde startet bei
  der aktuellen Person neu; wurde sie abgewählt, mit der nächsten). Die Übergangsanimation läuft nur bei echtem
  Personenwechsel (auch beim Start), nicht beim Neustart durch eine Einstellungsänderung; bei Auswahl einmal als Vorschau.
- Power-Up: Trello-Plugin-Data, Scope `board`/`private` (pro Person und Board, geräteübergreifend), Limit 4096 Zeichen;
  verwaiste IDs werden beim Speichern entfernt. Wirkt beim nächsten Öffnen.

## Kern-Erkenntnisse (nicht erneut untersuchen)

**Ein Power-Up kann den Board-Filter nicht setzen.**
- `t.navigate({url: '…?filter=member:<username>'})` ändert nur die URL. Trello liest `?filter=` nur beim kompletten
  Laden der Seite; danach ist die URL nur Spiegel des internen Zustands (React Router `replaceState`).
  Auch Zurück/Vor, künstliches `popstate`, anderer Slug, Umweg über eine Karte: wirkungslos.
- Die Client-Library kennt keinen Filter-Befehl (Host-Befehle: alert, board-bar, modal, popup, navigate, showCard,
  set, confetti, …). Iframes haben kein `allow-top-navigation`.
- Trello-Staff bestätigt: https://community.developer.atlassian.com/t/applying-card-filters-using-t-navigate/31619 und
  https://community.developer.atlassian.com/t/is-it-possible-to-hide-a-card/39012 (Empfehlung: eigene Ansicht im
  `t.modal` – genau das ist Lösung 2). Kein REST-Endpunkt für den Board-Filter.

**Wie das Lesezeichen den echten Filter setzt** (`js/bookmarklet.js`):
- Weg 1 (normal): Trellos Filter-Dialog bekommt per React-Props ein Objekt `viewFilters` mit `setFilter`,
  `clearFilters`, `filters.members` (Klasse mit `idMembers: Set`, unveränderlich). Es ist nur erreichbar, solange der
  Dialog offen ist. Daher: beim Start Dialog **einmal unsichtbar** öffnen (`<style>` mit
  `[role="dialog"]:has(input[role="combobox"]) { opacity: 0 }`), vom Combobox-Fiber (`__reactFiber$…`) nach oben
  `memoizedProps.viewFilters` suchen (Tiefe ~31), Referenz merken, Dialog schließen. Danach pro Wechsel:
  `viewFilters.clearFilters(); viewFilters.setFilter(new MembersFilter(new Set([memberId])))` – ~10 ms, kein
  sichtbarer Dialog, URL zieht Trello selbst nach.
- Weg 2 (Rückfall, wenn Weg 1 scheitert): Filter-Dialog per DOM bedienen – `[data-testid="filter-popover-button-x"]`
  löscht, `[data-testid="filter-popover-button"]` öffnet, Mitglied in der react-select-Liste (Option endet auf
  `@<username>`) per `mousedown` auf das Control öffnen und Option klicken. Der eigene Benutzer steht nicht in der Liste,
  sondern als Checkbox „Karten, die mir zugewiesen wurden“ (Label mit `[title$="(<username>)"]`). Dialog blinkt dabei.
- Filterwünsche werden zusammengefasst: Es läuft immer nur der zuletzt gewünschte (schnelles Klicken hinkt nicht nach).
- Beide Wege hängen an Trello-Interna. Bricht etwas nach einem Trello-Update, zuerst mit Playwright prüfen, ob
  `viewFilters` noch gefunden wird.

**Weitere Fakten**
- Trellos CSP: `script-src 'strict-dynamic' 'nonce-…'` → im Lesezeichen nichts nachladen, alles inline;
  `style-src 'unsafe-inline'` erlaubt `<style>`; `img-src https:` erlaubt Avatare; `connect-src 'self'` erlaubt
  `fetch('/1/…')` mit Session-Cookie.
- Mitglieder im Lesezeichen: `GET /1/boards/<shortLink>/members?fields=fullName,username,initials,avatarUrl,nonPublic`.
  `nonPublic` (Workspace-sichtbare Angaben) hat Vorrang – so zeigt es auch die Trello-Oberfläche (sonst z.B.
  abgekürzte Namen oder Initialenbilder). Avatar: `<avatarUrl>/170.png` (kleinere Größen sind teils nur Initialenbilder).
- Power-Up bekommt nur **öffentliche** Profilangaben (`t.board('members')`) – dort bleiben Initialen/abgekürzte Namen.
  Nicht lösbar.
- `t.showCard` schließt das Vollbild-Modal → Karten öffnen in neuem Tab (`window.open(card.url)`).
- Schließen-Button des Modals gehört zu Trellos Dokument (nicht zum iframe) – nicht stylebar. Fokus programmatisch in
  den iframe zu holen blockiert Chrome (`focus-without-user-activation`). Deshalb: Fokusring akzeptiert; Escape im
  iframe ruft `t.closeModal()`.
- GitHub Pages liefert mit `cache-control: max-age=600`. Darum lädt `install.html` mit `cache: 'no-store'`. Nach
  Updates von `bookmarklet.js`/`standup-session.js` muss das Lesezeichen neu gezogen werden; der „Stand“ steht auf der
  Installationsseite und im ⚙-Bereich des Lesezeichens.
- Trello merkt sich den letzten Filter pro Board über Seitenneuladen hinweg (nicht unser Code).

## Power-Up-Einrichtung (bereits erledigt, zur Referenz)

Adminportal `https://trello.com/apps/admin`, App im Workspace des Boards, Iframe-Connector-URL = GitHub-Pages-URL,
Capabilities **Board-Schaltflächen** und **Einstellungen anzeigen**. OAuth wird nicht gebraucht. Ändert sich der Text
des Board-Buttons, nichts weiter nötig (das Lesezeichen hängt nicht mehr am Power-Up).

## Testen

Kein Test-Framework. Prüfen:
1. `for f in js/*.js js/transitions/*.js; do node --check "$f"; done`
2. Logik von `standup-session.js` per Node mit gestubbtem `setInterval` (Datei mit `eval` laden).
3. Im echten Trello per **Playwright-MCP** (Nutzer ist im Playwright-Chrome eingeloggt; Board-URL erfragen):
   - Lesezeichen testen: Code **von der (lokal oder live ausgelieferten) Installationsseite** holen, nicht selbst
     zusammensetzen – sonst übersieht man Probleme wie den Cache-Fehler. Lokal: `python3 -m http.server 8765` im Repo,
     `install.html` öffnen, `href` von `#bookmarklet` dekodieren, mit `page.evaluate(src)` auf dem Board ausführen.
   - Leiste steckt im Shadow DOM: `document.getElementById('trello-standup-bookmarklet').shadowRoot`.
   - Filter verifizieren über die Texte „N Karten entsprechen den Filtern“ (Summe je Liste) und vergleichen mit
     `GET /1/boards/<id>/cards?fields=idMembers`. Die Zahl der `list-card`-Elemente ändert sich beim Filtern nicht.
   - Sichtbarkeit von Overlays mit einem `requestAnimationFrame`-Beobachter prüfen (Screenshots sind zu langsam).
   - Power-Up: iframe über `page.frames()` mit URL `…/view.html` bzw. `…/settings.html` finden.
   - **Vorsicht:** Playwright-`evaluate` hat Sonderrechte (z.B. Fokus ohne Nutzeraktion) – Ergebnisse dazu nicht
     verallgemeinern, sondern die Konsole (Permissions-Policy-Fehler) prüfen.
   - Vor Tests Einstellungen des Nutzers sichern (`localStorage`-Schlüssel bzw. `t.get`) und danach exakt
     wiederherstellen; am Ende darf kein Filter am Board hängen bleiben.
   - Testskripte und Screenshots nicht im Repo ablegen.

## Offene Ideen

- Feinschliff der Board-Ansicht (näher am Original, z.B. Board-Hintergrund).
- Optional grauer statt blauer Modal-Kopf (`accentColor` weglassen), damit der Fokusring weniger auffällt.
