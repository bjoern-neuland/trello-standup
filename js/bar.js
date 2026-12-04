/* global TrelloPowerUp, loadSettings, sortMembers */

const SPEAKING_TIME_SECONDS = 90;

const t = TrelloPowerUp.iframe();

const el = {
  bar: document.getElementById('bar'),
  avatar: document.getElementById('avatar'),
  initials: document.getElementById('initials'),
  name: document.getElementById('name'),
  position: document.getElementById('position'),
  timer: document.getElementById('timer'),
  prev: document.getElementById('prev'),
  next: document.getElementById('next'),
  toggle: document.getElementById('toggle'),
  end: document.getElementById('end'),
};

const state = {
  boardUrl: null,
  members: [],
  settings: null,
  index: 0,
  remaining: SPEAKING_TIME_SECONDS,
  intervalId: null,
};

function formatTime(seconds) {
  const sign = seconds < 0 ? '-' : '';
  const abs = Math.abs(seconds);
  return `${sign}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, '0')}`;
}

function isLast() {
  return state.index === state.members.length - 1;
}

function renderTimer() {
  el.timer.textContent = formatTime(state.remaining);
  el.timer.classList.toggle('warning', state.remaining <= 15 && state.remaining > 0);
  el.timer.classList.toggle('overtime', state.remaining <= 0);
  el.toggle.textContent = state.intervalId ? 'Pause' : 'Fortsetzen';
}

function showInitials(member) {
  el.avatar.hidden = true;
  el.initials.textContent = member.initials || '?';
  el.initials.hidden = false;
}

function renderSpeaker() {
  const member = state.members[state.index];
  el.name.textContent = member.fullName;
  el.position.textContent = `${state.index + 1} von ${state.members.length}`;
  // Trello liefert die Avatar-URL bereits vollständig (…/170.png) oder null bei privatem Avatar.
  if (member.avatar) {
    el.initials.hidden = true;
    el.avatar.onerror = () => showInitials(member);
    el.avatar.src = member.avatar;
    el.avatar.hidden = false;
  } else {
    showInitials(member);
  }
  el.prev.disabled = state.index === 0;
  el.next.disabled = isLast();
}

function stopTimer() {
  clearInterval(state.intervalId);
  state.intervalId = null;
}

function tick() {
  state.remaining -= 1;
  if (state.remaining <= 0 && state.settings.autoAdvance && !isLast()) {
    goTo(state.index + 1);
    return;
  }
  renderTimer();
}

function startTimer() {
  if (!state.settings.showTimer || state.intervalId) return;
  state.intervalId = setInterval(tick, 1000);
}

// Board-Filter über die URL setzen; Trello nutzt dafür ?filter=member:<username>.
// Zum Entfernen braucht es ein explizit leeres ?filter=, sonst stellt Trello den zuletzt
// gemerkten Filter des Boards wieder her.
function applyFilter(member) {
  const filter = member ? `member:${encodeURIComponent(member.username)}` : '';
  return t.navigate({ url: `${state.boardUrl}?filter=${filter}` });
}

function goTo(index) {
  stopTimer();
  state.index = index;
  state.remaining = SPEAKING_TIME_SECONDS;
  renderSpeaker();
  applyFilter(state.members[index]);
  startTimer();
  renderTimer();
}

el.prev.addEventListener('click', () => goTo(state.index - 1));
el.next.addEventListener('click', () => goTo(state.index + 1));
el.toggle.addEventListener('click', () => {
  if (state.intervalId) stopTimer(); else startTimer();
  renderTimer();
});
el.end.addEventListener('click', async () => {
  stopTimer();
  await applyFilter(null);
  t.closeBoardBar();
});

async function init() {
  const [board, settings] = await Promise.all([t.board('url', 'members'), loadSettings(t)]);
  state.boardUrl = board.url.split('?')[0];
  state.settings = { ...settings, autoAdvance: settings.showTimer && settings.autoAdvance };
  const disabled = new Set(settings.disabledMemberIds);
  state.members = sortMembers(board.members.filter((m) => !disabled.has(m.id)));

  el.bar.classList.toggle('no-timer', !state.settings.showTimer);

  if (state.members.length === 0) {
    el.name.textContent = 'Keine aktiven Mitglieder – bitte in den Einstellungen auswählen';
    [el.prev, el.next, el.toggle].forEach((b) => { b.disabled = true; });
    return;
  }
  goTo(0);
}

init().catch((error) => {
  el.name.textContent = 'Fehler beim Laden';
  console.error(error);
});
