/* global TrelloPowerUp, loadSettings, saveSettings, sortMembers */

const t = TrelloPowerUp.iframe();

const el = {
  showTimer: document.getElementById('showTimer'),
  autoAdvance: document.getElementById('autoAdvance'),
  members: document.getElementById('members'),
  count: document.getElementById('count'),
  saved: document.getElementById('saved'),
};

let settings;
let members = [];
let savedTimeoutId;

function renderOptions() {
  el.showTimer.checked = settings.showTimer;
  el.autoAdvance.checked = settings.autoAdvance;
  // Automatischer Wechsel ergibt nur mit sichtbarem Timer Sinn.
  el.autoAdvance.disabled = !settings.showTimer;
  el.autoAdvance.closest('label').classList.toggle('disabled', !settings.showTimer);
}

function renderCount() {
  const active = members.filter((m) => !settings.disabledMemberIds.includes(m.id)).length;
  el.count.textContent = `(${active} von ${members.length} dabei)`;
}

function renderMembers() {
  el.members.replaceChildren(...members.map((member) => {
    const li = document.createElement('li');
    const label = document.createElement('label');
    label.className = 'option';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = !settings.disabledMemberIds.includes(member.id);
    input.addEventListener('change', () => {
      const others = settings.disabledMemberIds.filter((id) => id !== member.id);
      settings.disabledMemberIds = input.checked ? others : [...others, member.id];
      renderCount();
      persist();
    });
    const name = document.createElement('span');
    name.textContent = member.fullName;
    label.append(input, name);
    li.append(label);
    return li;
  }));
  renderCount();
}

async function persist() {
  // IDs von Personen, die das Board verlassen haben, nicht weiter mitschleppen.
  const memberIds = new Set(members.map((m) => m.id));
  settings.disabledMemberIds = settings.disabledMemberIds.filter((id) => memberIds.has(id));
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
el.autoAdvance.addEventListener('change', () => {
  settings.autoAdvance = el.autoAdvance.checked;
  persist();
});

async function init() {
  const [board, loaded] = await Promise.all([t.board('members'), loadSettings(t)]);
  settings = loaded;
  members = sortMembers(board.members);
  renderOptions();
  renderMembers();
  t.sizeTo('#content');
}

init().catch((error) => {
  document.getElementById('content').textContent = 'Fehler beim Laden der Einstellungen';
  console.error(error);
});
