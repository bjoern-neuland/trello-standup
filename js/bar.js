/* global TrelloPowerUp */

const SPEAKING_TIME_SECONDS = 90;

const t = TrelloPowerUp.iframe();

const el = {
  avatar: document.getElementById('avatar'),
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
  index: 0,
  remaining: SPEAKING_TIME_SECONDS,
  intervalId: null,
};

function formatTime(seconds) {
  const sign = seconds < 0 ? '-' : '';
  const abs = Math.abs(seconds);
  return `${sign}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, '0')}`;
}

function renderTimer() {
  el.timer.textContent = formatTime(state.remaining);
  el.timer.classList.toggle('warning', state.remaining <= 15 && state.remaining > 0);
  el.timer.classList.toggle('overtime', state.remaining <= 0);
  el.toggle.textContent = state.intervalId ? 'Pause' : 'Start';
}

function renderSpeaker() {
  const member = state.members[state.index];
  el.name.textContent = member.fullName;
  el.position.textContent = `${state.index + 1} von ${state.members.length}`;
  if (member.avatar) {
    el.avatar.src = `${member.avatar}/50.png`;
    el.avatar.hidden = false;
  } else {
    el.avatar.hidden = true;
  }
  el.prev.disabled = state.index === 0;
  el.next.disabled = state.index === state.members.length - 1;
}

function stopTimer() {
  clearInterval(state.intervalId);
  state.intervalId = null;
}

function startTimer() {
  if (state.intervalId) return;
  state.intervalId = setInterval(() => {
    state.remaining -= 1;
    renderTimer();
  }, 1000);
}

// Board-Filter über die URL setzen; Trello nutzt dafür ?filter=member:<username>.
function applyFilter(member) {
  const url = member
    ? `${state.boardUrl}?filter=member:${encodeURIComponent(member.username)}`
    : state.boardUrl;
  return t.navigate({ url });
}

function goTo(index) {
  state.index = index;
  state.remaining = SPEAKING_TIME_SECONDS;
  renderSpeaker();
  renderTimer();
  applyFilter(state.members[index]);
  startTimer();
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
  const board = await t.board('url', 'members');
  state.boardUrl = board.url.split('?')[0];
  state.members = [...board.members]
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'de', { sensitivity: 'base' }));

  if (state.members.length === 0) {
    el.name.textContent = 'Keine Mitglieder gefunden';
    return;
  }
  // Erst auf Start/Weiter klicken lässt den Timer laufen; Filter wird aber sofort gesetzt.
  state.index = 0;
  renderSpeaker();
  renderTimer();
  applyFilter(state.members[0]);
}

init().catch((error) => {
  el.name.textContent = 'Fehler beim Laden';
  console.error(error);
});
