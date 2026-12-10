/* global createStandupSession, renderAvatar, renderTimer, formatTime, normalizeSpeakingTime,
   DEFAULT_SPEAKING_TIME_SECONDS, transitionOptions, normalizeTransition, createSpeakerTransition */
/* exported runStandupBookmarklet */

/*
 * Eigenständiges Lesezeichen (ohne Power-Up): blendet auf einem Trello-Board eine Sprecher-Leiste ein
 * und filtert das echte Board auf die Person, die dran ist – direkt über Trellos internen Filterspeicher,
 * ersatzweise über den Filter-Dialog.
 *
 * install.html setzt den javascript:-Link aus js/standup-session.js und dieser Datei zusammen
 * und ruft runStandupBookmarklet() auf. Trellos CSP verbietet das Nachladen von Code, deshalb
 * steckt alles im Lesezeichen selbst.
 */
function runStandupBookmarklet() {
  const INSTANCE_KEY = '__trelloStandup';
  // Stand des Lesezeichens; install.html ersetzt den Platzhalter beim Zusammensetzen.
  const BUILD = '__BUILD__';
  const SETTINGS_PREFIX = 'trello-standup:settings:';
  const DEFAULT_SETTINGS = {
    disabledMemberIds: [], showTimer: true, speakingTimeSeconds: DEFAULT_SPEAKING_TIME_SECONDS, autoAdvance: false,
    transition: 'none',
  };

  // Zweiter Klick aufs Lesezeichen beendet das Standup.
  if (window[INSTANCE_KEY]) {
    window[INSTANCE_KEY].end();
    return;
  }

  const boardMatch = location.pathname.match(/^\/b\/([^/]+)/);
  if (!boardMatch) {
    alert('Standup: Bitte zuerst ein Trello-Board öffnen.');
    return;
  }
  const shortLink = boardMatch[1];

  // ---------- Einstellungen (LocalStorage von trello.com, pro Board) ----------

  const settingsKey = SETTINGS_PREFIX + shortLink;
  const loadSettings = () => {
    try {
      const loaded = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(settingsKey) || '{}') };
      return {
        ...loaded,
        speakingTimeSeconds: normalizeSpeakingTime(loaded.speakingTimeSeconds),
        transition: normalizeTransition(loaded.transition),
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  };
  const saveSettings = (settings) => {
    try {
      localStorage.setItem(settingsKey, JSON.stringify(settings));
    } catch {
      // Ohne Speicher gelten die Einstellungen nur bis zum Beenden.
    }
  };

  // ---------- Trellos Filter setzen ----------

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const waitFor = async (fn, timeoutMs = 3000) => {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      const value = fn();
      if (value) return value;
      await sleep(50);
    }
    return null;
  };
  const filterButton = () => document.querySelector('[data-testid="filter-popover-button"]');
  const clearButton = () => document.querySelector('[data-testid="filter-popover-button-x"]');
  const filterDialog = () => [...document.querySelectorAll('[role="dialog"]')]
    .find((d) => d.querySelector('input[role="combobox"]'));

  const closeFilterDialog = async () => {
    if (filterDialog()) {
      filterButton().click();
      await waitFor(() => !filterDialog());
    }
  };

  // ---------- Weg 1: direkt in Trellos Filterspeicher ----------
  //
  // Trellos Filter-Dialog bekommt ein Objekt "viewFilters" (setFilter, clearFilters, filters.members).
  // Es ist nur erreichbar, solange der Dialog offen ist. Deshalb wird der Dialog beim Start einmal
  // unsichtbar geöffnet und die Referenz gemerkt; danach wechselt der Filter ohne Dialog und ohne Flackern.
  // Das ist eine interne Trello-Struktur: Fehlt sie, greift Weg 2 (Dialog bedienen).

  const fiberOf = (el) => el && el[Object.keys(el).find((k) => k.startsWith('__reactFiber$'))];
  const isViewFilters = (vf) => vf && typeof vf.setFilter === 'function' && typeof vf.clearFilters === 'function'
    && vf.filters && vf.filters.members && typeof vf.filters.members.enable === 'function';

  const captureViewFilters = async () => {
    if (!filterButton()) return null;
    const hide = document.createElement('style');
    hide.textContent = '[role="dialog"]:has(input[role="combobox"]) { opacity: 0 !important; pointer-events: none !important; }';
    document.head.append(hide);
    try {
      if (!filterDialog()) filterButton().click();
      const dialog = await waitFor(filterDialog);
      if (!dialog) return null;
      let fiber = fiberOf(dialog.querySelector('input[role="combobox"]'));
      for (let depth = 0; fiber && depth < 80; depth += 1, fiber = fiber.return) {
        const candidate = fiber.memoizedProps && fiber.memoizedProps.viewFilters;
        if (isViewFilters(candidate)) return candidate;
      }
      return null;
    } finally {
      await closeFilterDialog();
      hide.remove();
    }
  };

  let viewFiltersPromise = null;
  const getViewFilters = () => {
    viewFiltersPromise = viewFiltersPromise || captureViewFilters().catch(() => null);
    return viewFiltersPromise;
  };

  const setFilterDirect = (viewFilters, member) => {
    viewFilters.clearFilters();
    if (member) {
      const MembersFilter = viewFilters.filters.members.constructor;
      viewFilters.setFilter(new MembersFilter(new Set([member.id])));
    }
    return true;
  };

  // ---------- Weg 2 (Rückfall): Filter-Dialog bedienen ----------

  const setFilterViaDialog = async (username) => {
    if (!filterButton()) return false;
    await closeFilterDialog();
    if (clearButton()) {
      clearButton().click();
      await waitFor(() => !clearButton());
    }
    if (!username) return true;

    filterButton().click();
    const dialog = await waitFor(filterDialog);
    if (!dialog) return false;

    // Der eigene Benutzer steht nicht in der Auswahlliste, sondern als Checkbox "mir zugewiesen".
    const ownCheckbox = [...dialog.querySelectorAll('label')]
      .find((l) => l.querySelector(`[title$="(${username})"], [aria-label$="(${username})"]`));
    if (ownCheckbox) {
      ownCheckbox.click();
    } else {
      const combo = dialog.querySelector('input[role="combobox"]');
      combo.closest('[class*="control"]').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
      const option = await waitFor(() => [...document.querySelectorAll('[role="option"]')]
        .find((o) => o.textContent.endsWith(`@${username}`)), 1500);
      if (!option) {
        await closeFilterDialog();
        return false;
      }
      option.click();
    }
    await sleep(150);
    await closeFilterDialog();
    return true;
  };

  // Es zählt nur der zuletzt gewünschte Filter: Während ein Wechsel läuft, werden weitere Wünsche
  // gesammelt und danach nur der letzte ausgeführt. So hinkt der Filter bei schnellem Klicken nicht hinterher.
  const setFilter = async (member) => {
    const viewFilters = await getViewFilters();
    if (viewFilters) {
      try {
        return setFilterDirect(viewFilters, member);
      } catch (error) {
        console.warn('Standup-Lesezeichen: direkter Filter fehlgeschlagen, nutze Filter-Dialog', error);
      }
    }
    return setFilterViaDialog(member ? member.username : null);
  };

  const NO_REQUEST = Symbol('none');
  let requestedMember = NO_REQUEST;
  let filterRunning = false;
  const queueFilter = async (member) => {
    requestedMember = member;
    if (filterRunning) return;
    filterRunning = true;
    while (requestedMember !== NO_REQUEST) {
      const next = requestedMember;
      requestedMember = NO_REQUEST;
      const ok = await setFilter(next).catch(() => false);
      ui.filterError.hidden = ok;
    }
    filterRunning = false;
  };

  // ---------- Oberfläche (Shadow DOM, damit Trellos CSS nicht hineinwirkt) ----------

  const host = document.createElement('div');
  host.id = 'trello-standup-bookmarklet';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      :host { all: initial; }
      * { box-sizing: border-box; }
      [hidden] { display: none !important; }
      .wrap { position: fixed; left: 50%; bottom: 84px; transform: translateX(-50%); z-index: 2147483000;
        width: min(760px, calc(100vw - 32px)); font: 14px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #172b4d; }
      .bar, .panel { background: #fff; border-radius: 12px; box-shadow: 0 8px 24px #091e4240, 0 0 1px #091e424f; }
      .bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 16px; padding: 10px 14px; }
      .speaker { grid-column: 1; display: flex; align-items: center; gap: 10px; min-width: 0; }
      .timer { grid-column: 2; font-size: 28px; font-weight: 700; font-variant-numeric: tabular-nums; }
      .controls { grid-column: 3; justify-self: end; display: flex; gap: 6px; }
      .bar.no-timer .speaker { grid-column: 2; }
      .bar.no-timer .timer, .bar.no-timer .toggle { display: none; }
      .timer.warning { color: #b65c02; }
      .timer.overtime { color: #c9372c; }
      .avatar { flex: none; width: 36px; height: 36px; border-radius: 50%; }
      .initials { display: flex; align-items: center; justify-content: center; background: #dfe1e6; font-weight: 600; font-size: 13px; }
      .text { min-width: 0; }
      .name { font-size: 17px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .position { font-size: 12px; color: #626f86; }
      .error { color: #c9372c; }
      button { font: inherit; color: inherit; padding: 6px 10px; border: 0; border-radius: 4px; background: #091e420f; cursor: pointer; white-space: nowrap; }
      button:hover:not(:disabled) { background: #091e4224; }
      button:disabled { opacity: 0.4; cursor: default; }
      .end { background: #c9372c; color: #fff; }
      .end:hover { background: #ae2e24 !important; }
      .panel { margin-bottom: 8px; padding: 12px 16px; max-height: 60vh; overflow-y: auto; }
      .panel h2 { margin: 0 0 6px; font-size: 13px; }
      .panel section + section { margin-top: 10px; padding-top: 8px; border-top: 1px solid #091e4224; }
      .option { display: flex; align-items: center; gap: 8px; padding: 3px 0; cursor: pointer; }
      .option.indented { padding-left: 24px; }
      .seconds, select { padding: 2px 4px; font: inherit; }
      .seconds { width: 64px; }
      .option.disabled { color: #a5adba; cursor: default; }
      .members { list-style: none; margin: 0; padding: 0; columns: 2; }
      .muted { color: #626f86; font-weight: 400; font-size: 12px; }
      .panel-footer { display: flex; justify-content: space-between; align-items: center; margin-top: 10px; }
    </style>
    <div class="wrap">
      <div class="panel" hidden>
        <section>
          <label class="option"><input class="show-timer" type="checkbox"> Timer anzeigen</label>
          <label class="option indented speaking-time-label">Redezeit pro Person
            <input class="speaking-time seconds" type="number" min="10" max="3600" step="5" inputmode="numeric">
            Sekunden <span class="speaking-time-formatted muted"></span></label>
          <label class="option indented auto-advance-label"><input class="auto-advance" type="checkbox"> Nach Ablauf automatisch zur nächsten Person</label>
          <label class="option">Übergang zwischen Personen <select class="transition"></select></label>
        </section>
        <section>
          <h2>Teilnehmer <span class="count muted"></span></h2>
          <ul class="members"></ul>
        </section>
        <div class="panel-footer">
          <span class="muted">Gilt für dieses Board in diesem Browser. <span class="build"></span></span>
          <button class="close-panel" type="button">Fertig</button>
        </div>
      </div>
      <div class="bar">
        <div class="speaker">
          <img class="avatar" alt="" hidden>
          <div class="avatar initials" hidden></div>
          <div class="text">
            <div class="name">Lade Mitglieder …</div>
            <div class="position"><span class="pos"></span><span class="filter-error error" hidden> · Filter konnte nicht gesetzt werden</span></div>
          </div>
        </div>
        <div class="timer">1:30</div>
        <div class="controls">
          <button class="prev" type="button" title="Vorherige Person">◀</button>
          <button class="toggle" type="button" title="Timer pausieren/fortsetzen">Pause</button>
          <button class="next" type="button" title="Nächste Person">Weiter ▶</button>
          <button class="settings" type="button" title="Einstellungen">⚙</button>
          <button class="end" type="button" title="Standup beenden und Filter entfernen">Beenden</button>
        </div>
      </div>
    </div>`;
  const $ = (selector) => root.querySelector(selector);
  const ui = {
    bar: $('.bar'), panel: $('.panel'),
    avatar: $('img.avatar'), initials: $('.initials'), name: $('.name'), pos: $('.pos'), filterError: $('.filter-error'),
    timer: $('.timer'), prev: $('.prev'), toggle: $('.toggle'), next: $('.next'), settings: $('.settings'), end: $('.end'),
    showTimer: $('.show-timer'), autoAdvance: $('.auto-advance'), autoAdvanceLabel: $('.auto-advance-label'),
    transition: $('select.transition'),
    speakingTime: $('.speaking-time'), speakingTimeLabel: $('.speaking-time-label'),
    speakingTimeFormatted: $('.speaking-time-formatted'),
    members: $('.members'), count: $('.count'), closePanel: $('.close-panel'),
  };
  $('.build').textContent = `Stand: ${BUILD}`;
  ui.transition.replaceChildren(...transitionOptions().map((option) => new Option(option.label, option.id)));
  document.body.append(host);

  // ---------- Ablauf ----------

  let settings = loadSettings();
  let allMembers = [];
  let session = null;
  // Übergangsanimation nur bei echtem Wechsel, nicht wenn eine Einstellungsänderung die Runde neu startet.
  const transition = createSpeakerTransition(root);
  let shownSpeaker = null;

  const renderSpeaker = (member) => {
    ui.name.textContent = member.fullName;
    ui.pos.textContent = `${session.index + 1} von ${session.count}`;
    renderAvatar(ui.avatar, ui.initials, member);
    ui.prev.disabled = session.isFirst;
    ui.next.disabled = session.isLast;
  };
  const renderTick = () => {
    renderTimer(ui.timer, session.remaining);
    ui.toggle.textContent = session.running ? 'Pause' : 'Fortsetzen';
  };

  // Startet (neu) mit den aktiven Teilnehmern, bei Bedarf ab einer bestimmten Person.
  const startSession = (preferredMemberId) => {
    if (session) session.stop();
    const disabled = new Set(settings.disabledMemberIds);
    const members = allMembers.filter((m) => !disabled.has(m.id));
    ui.bar.classList.toggle('no-timer', !settings.showTimer);
    if (members.length === 0) {
      session = null;
      ui.name.textContent = 'Keine Teilnehmer ausgewählt (⚙)';
      ui.pos.textContent = '';
      ui.avatar.hidden = true;
      ui.initials.hidden = true;
      [ui.prev, ui.next, ui.toggle].forEach((b) => { b.disabled = true; });
      queueFilter(null);
      return;
    }
    ui.toggle.disabled = false;
    session = createStandupSession({
      members,
      settings,
      onSpeakerChange: (member) => {
        if (!shownSpeaker || shownSpeaker.id !== member.id) transition.play(settings.transition, member, shownSpeaker);
        shownSpeaker = member;
        renderSpeaker(member);
        queueFilter(member);
      },
      onTick: renderTick,
    });
    session.begin(startIndexFor(members, preferredMemberId));
  };

  // Bleibt die Person dabei, geht es mit ihr weiter; wurde sie abgewählt, mit der nächsten in der Reihenfolge.
  const startIndexFor = (members, preferredMemberId) => {
    const preferredPosition = allMembers.findIndex((m) => m.id === preferredMemberId);
    if (preferredPosition < 0) return 0;
    const index = members.findIndex((m) => allMembers.indexOf(m) >= preferredPosition);
    return index < 0 ? members.length - 1 : index;
  };

  const renderSettings = () => {
    ui.showTimer.checked = settings.showTimer;
    ui.autoAdvance.checked = settings.autoAdvance;
    ui.transition.value = settings.transition;
    ui.speakingTime.value = settings.speakingTimeSeconds;
    ui.speakingTimeFormatted.textContent = `(= ${formatTime(settings.speakingTimeSeconds)})`;
    // Redezeit und automatischer Wechsel ergeben nur mit sichtbarem Timer Sinn.
    ui.autoAdvance.disabled = !settings.showTimer;
    ui.speakingTime.disabled = !settings.showTimer;
    ui.autoAdvanceLabel.classList.toggle('disabled', !settings.showTimer);
    ui.speakingTimeLabel.classList.toggle('disabled', !settings.showTimer);
    const active = allMembers.filter((m) => !settings.disabledMemberIds.includes(m.id)).length;
    ui.count.textContent = `(${active} von ${allMembers.length} dabei)`;
    ui.members.replaceChildren(...allMembers.map((member) => {
      const li = document.createElement('li');
      const label = document.createElement('label');
      label.className = 'option';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !settings.disabledMemberIds.includes(member.id);
      input.addEventListener('change', () => {
        const others = settings.disabledMemberIds.filter((id) => id !== member.id);
        updateSettings({ disabledMemberIds: input.checked ? others : [...others, member.id] });
      });
      label.append(input, document.createTextNode(member.fullName));
      li.append(label);
      return li;
    }));
  };

  // Änderungen gelten sofort; die aktuelle Person bleibt dran, wenn sie noch teilnimmt.
  const updateSettings = (changes) => {
    settings = { ...settings, ...changes };
    saveSettings(settings);
    renderSettings();
    const current = session ? session.speaker.id : null;
    startSession(current);
  };

  const end = () => {
    if (session) session.stop();
    transition.cancel();
    delete window[INSTANCE_KEY];
    host.remove();
    queueFilter(null);
  };
  window[INSTANCE_KEY] = { end };

  ui.prev.addEventListener('click', () => session && session.prev());
  ui.next.addEventListener('click', () => session && session.next());
  ui.toggle.addEventListener('click', () => session && session.toggle());
  ui.end.addEventListener('click', end);
  ui.settings.addEventListener('click', () => { ui.panel.hidden = !ui.panel.hidden; });
  ui.closePanel.addEventListener('click', () => { ui.panel.hidden = true; });
  ui.showTimer.addEventListener('change', () => updateSettings({ showTimer: ui.showTimer.checked }));
  // 'change' statt 'input', damit nicht jeder Tastendruck die Runde neu startet.
  ui.speakingTime.addEventListener('change', () => {
    const seconds = Math.round(Number(ui.speakingTime.value));
    // Ungültige Eingabe: letzten gültigen Wert behalten.
    if (seconds === normalizeSpeakingTime(seconds)) updateSettings({ speakingTimeSeconds: seconds });
    else renderSettings();
  });
  ui.autoAdvance.addEventListener('change', () => updateSettings({ autoAdvance: ui.autoAdvance.checked }));
  // Nach der Auswahl einmal als Vorschau mit der aktuellen Person abspielen.
  ui.transition.addEventListener('change', () => {
    updateSettings({ transition: normalizeTransition(ui.transition.value) });
    if (session) transition.play(settings.transition, session.speaker, null);
  });

  fetch(`/1/boards/${shortLink}/members?fields=fullName,username,initials,avatarUrl,nonPublic`, { credentials: 'include' })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((members) => {
      allMembers = members
        // Wie die Trello-Oberfläche: nicht-öffentliche Angaben (für Leute im selben Workspace sichtbar)
        // haben Vorrang, sonst hätte man z.B. nur Initialenbilder oder abgekürzte Namen.
        .map((m) => {
          const np = m.nonPublic || {};
          const avatarUrl = np.avatarUrl || m.avatarUrl;
          return {
            ...m,
            fullName: np.fullName || m.fullName,
            initials: np.initials || m.initials,
            avatar: avatarUrl ? `${avatarUrl}/170.png` : null,
          };
        })
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'de', { sensitivity: 'base' }));
      // IDs von Personen, die das Board verlassen haben, nicht weiter mitschleppen.
      const ids = new Set(allMembers.map((m) => m.id));
      settings.disabledMemberIds = settings.disabledMemberIds.filter((id) => ids.has(id));
      renderSettings();
      startSession(null);
    })
    .catch((error) => {
      ui.name.textContent = 'Mitglieder konnten nicht geladen werden';
      console.error('Standup-Lesezeichen:', error);
    });
}
