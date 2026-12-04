/* exported DEFAULT_SPEAKING_TIME_SECONDS, normalizeSpeakingTime, createStandupSession, formatTime,
   renderAvatar, renderTimer */

// Gemeinsamer Ablauf für Lesezeichen und Board-Ansicht: Reihenfolge, Timer, automatischer Wechsel.
// Wird vom Lesezeichen mit eingebettet (install.html) – deshalb ohne Abhängigkeiten zu Trello.

const DEFAULT_SPEAKING_TIME_SECONDS = 90;
const MIN_SPEAKING_TIME_SECONDS = 10;
const MAX_SPEAKING_TIME_SECONDS = 3600;

// Redezeit aus den Einstellungen auf eine gültige ganze Sekundenzahl bringen, sonst der Standard.
function normalizeSpeakingTime(value) {
  const seconds = Math.round(Number(value));
  return Number.isFinite(seconds) && seconds >= MIN_SPEAKING_TIME_SECONDS && seconds <= MAX_SPEAKING_TIME_SECONDS
    ? seconds
    : DEFAULT_SPEAKING_TIME_SECONDS;
}

function createStandupSession({ members, settings, onSpeakerChange, onTick }) {
  const autoAdvance = settings.showTimer && settings.autoAdvance;
  const speakingTime = normalizeSpeakingTime(settings.speakingTimeSeconds);
  let index = 0;
  let remaining = speakingTime;
  let intervalId = null;

  const isLast = () => index === members.length - 1;

  const stop = () => {
    clearInterval(intervalId);
    intervalId = null;
  };

  function goTo(newIndex) {
    if (newIndex < 0 || newIndex >= members.length) return;
    stop();
    index = newIndex;
    remaining = speakingTime;
    onSpeakerChange(members[index]);
    start();
    onTick();
  }

  function tick() {
    remaining -= 1;
    if (remaining <= 0 && autoAdvance && !isLast()) {
      goTo(index + 1);
      return;
    }
    onTick();
  }

  function start() {
    if (!settings.showTimer || intervalId) return;
    intervalId = setInterval(tick, 1000);
  }

  return {
    get speaker() { return members[index]; },
    get index() { return index; },
    get count() { return members.length; },
    get remaining() { return remaining; },
    get running() { return intervalId !== null; },
    get isFirst() { return index === 0; },
    get isLast() { return isLast(); },
    begin: (startIndex = 0) => goTo(startIndex),
    next: () => goTo(index + 1),
    prev: () => goTo(index - 1),
    toggle: () => {
      if (intervalId) stop(); else start();
      onTick();
    },
    stop,
  };
}

function formatTime(seconds) {
  const sign = seconds < 0 ? '-' : '';
  const abs = Math.abs(seconds);
  return `${sign}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, '0')}`;
}

function renderTimer(timerEl, remaining) {
  timerEl.textContent = formatTime(remaining);
  timerEl.classList.toggle('warning', remaining <= 15 && remaining > 0);
  timerEl.classList.toggle('overtime', remaining <= 0);
}

// Trello liefert die Avatar-URL vollständig (…/170.png) oder null bei privatem Avatar.
function renderAvatar(imgEl, initialsEl, member) {
  const showInitials = () => {
    imgEl.hidden = true;
    initialsEl.textContent = member.initials || '?';
    initialsEl.hidden = false;
  };
  if (!member.avatar) {
    showInitials();
    return;
  }
  initialsEl.hidden = true;
  imgEl.onerror = showInitials;
  imgEl.src = member.avatar;
  imgEl.hidden = false;
}
