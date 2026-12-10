/* global TrelloPowerUp, loadSettings, saveSettings, sortMembers, normalizeSpeakingTime, formatTime,
   transitionOptions, normalizeTransition */

const t = TrelloPowerUp.iframe();

const el = {
  showTimer: document.getElementById('showTimer'),
  speakingTime: document.getElementById('speakingTime'),
  speakingTimeFormatted: document.getElementById('speakingTimeFormatted'),
  autoAdvance: document.getElementById('autoAdvance'),
  transition: document.getElementById('transition'),
  members: document.getElementById('members'),
  count: document.getElementById('count'),
  lists: document.getElementById('lists'),
  listCount: document.getElementById('listCount'),
  saved: document.getElementById('saved'),
};

let settings;
let members = [];
let lists = [];
let savedTimeoutId;

function renderOptions() {
  el.showTimer.checked = settings.showTimer;
  el.speakingTime.value = settings.speakingTimeSeconds;
  el.speakingTimeFormatted.textContent = `(= ${formatTime(settings.speakingTimeSeconds)})`;
  el.autoAdvance.checked = settings.autoAdvance;
  el.transition.value = settings.transition;
  // Redezeit und automatischer Wechsel ergeben nur mit sichtbarem Timer Sinn.
  [el.speakingTime, el.autoAdvance].forEach((input) => {
    input.disabled = !settings.showTimer;
    input.closest('label').classList.toggle('disabled', !settings.showTimer);
  });
}

function renderCounts() {
  const activeMembers = members.filter((m) => !settings.disabledMemberIds.includes(m.id)).length;
  el.count.textContent = `(${activeMembers} von ${members.length} dabei)`;
  const visibleLists = lists.filter((l) => !settings.hiddenListIds.includes(l.id)).length;
  el.listCount.textContent = `(${visibleLists} von ${lists.length} sichtbar)`;
}

// Checkliste, in der ein Haken "dabei/sichtbar" bedeutet; gespeichert werden die abgewählten IDs.
function renderChecklist(container, items, settingsKey) {
  container.replaceChildren(...items.map((item) => {
    const li = document.createElement('li');
    const label = document.createElement('label');
    label.className = 'option';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = !settings[settingsKey].includes(item.id);
    input.addEventListener('change', () => {
      const others = settings[settingsKey].filter((id) => id !== item.id);
      settings[settingsKey] = input.checked ? others : [...others, item.id];
      renderCounts();
      persist();
    });
    const name = document.createElement('span');
    name.textContent = item.fullName || item.name;
    label.title = name.textContent; // voller Name, falls er in der Spalte abgekürzt wird
    label.append(input, name);
    li.append(label);
    return li;
  }));
}

async function persist() {
  // IDs von Personen/Listen, die es nicht mehr gibt, nicht weiter mitschleppen (4096-Zeichen-Limit).
  const memberIds = new Set(members.map((m) => m.id));
  const listIds = new Set(lists.map((l) => l.id));
  settings.disabledMemberIds = settings.disabledMemberIds.filter((id) => memberIds.has(id));
  settings.hiddenListIds = settings.hiddenListIds.filter((id) => listIds.has(id));
  await saveSettings(t, settings);
  el.saved.hidden = false;
  clearTimeout(savedTimeoutId);
  savedTimeoutId = setTimeout(() => { el.saved.hidden = true; }, 1500);
}

el.showTimer.addEventListener('change', () => {
  settings.showTimer = el.showTimer.checked;
  renderOptions();
  persist();
});
// 'change' statt 'input': gespeichert wird erst nach Enter oder Verlassen des Feldes, nicht bei jedem Tastendruck.
el.speakingTime.addEventListener('change', () => {
  // Ungültige Eingabe (leer, zu klein/groß): letzten gültigen Wert behalten statt auf den Standard zu springen.
  const seconds = Math.round(Number(el.speakingTime.value));
  if (seconds === normalizeSpeakingTime(seconds)) settings.speakingTimeSeconds = seconds;
  renderOptions();
  persist();
});
el.autoAdvance.addEventListener('change', () => {
  settings.autoAdvance = el.autoAdvance.checked;
  persist();
});
el.transition.replaceChildren(...transitionOptions().map((option) => new Option(option.label, option.id)));
el.transition.addEventListener('change', () => {
  settings.transition = normalizeTransition(el.transition.value);
  persist();
});

async function init() {
  const [board, boardLists, loaded] = await Promise.all([t.board('members'), t.lists('id', 'name'), loadSettings(t)]);
  settings = {
    ...loaded,
    speakingTimeSeconds: normalizeSpeakingTime(loaded.speakingTimeSeconds),
    transition: normalizeTransition(loaded.transition),
  };
  members = sortMembers(board.members);
  lists = boardLists;
  renderOptions();
  renderChecklist(el.members, members, 'disabledMemberIds');
  renderChecklist(el.lists, lists, 'hiddenListIds');
  renderCounts();
  t.sizeTo('#content');
}

init().catch((error) => {
  document.getElementById('content').textContent = 'Fehler beim Laden der Einstellungen';
  console.error(error);
});
