/* global TrelloPowerUp, loadStandupMembers, createStandupSession, renderAvatar, renderTimer,
   createSpeakerTransition */

// Modus "Board-Ansicht": eigene Darstellung des Boards im Vollbild-Fenster, die nur die Karten
// des aktuellen Sprechers zeigt. Nutzt ausschließlich dokumentierte Power-Up-Funktionen.

const t = TrelloPowerUp.iframe();

const el = {
  header: document.getElementById('header'),
  avatar: document.getElementById('avatar'),
  initials: document.getElementById('initials'),
  name: document.getElementById('name'),
  position: document.getElementById('position'),
  timer: document.getElementById('timer'),
  prev: document.getElementById('prev'),
  next: document.getElementById('next'),
  toggle: document.getElementById('toggle'),
  end: document.getElementById('end'),
  board: document.getElementById('board'),
};

// Trello-Labelfarben (inkl. _light/_dark-Varianten) als Hintergrund/Textfarbe.
const LABEL_COLORS = {
  green: ['#4bce97', '#164b35'], yellow: ['#f5cd47', '#533f04'], orange: ['#fea362', '#702e00'],
  red: ['#f87168', '#5d1f1a'], purple: ['#9f8fef', '#352c63'], blue: ['#579dff', '#09326c'],
  sky: ['#6cc3e0', '#164555'], lime: ['#94c748', '#37471f'], pink: ['#e774bb', '#50253f'],
  black: ['#8590a2', '#091e42'],
  green_light: ['#baf3db', '#164b35'], yellow_light: ['#f8e6a0', '#533f04'], orange_light: ['#fedec8', '#702e00'],
  red_light: ['#ffd5d2', '#5d1f1a'], purple_light: ['#dfd8fd', '#352c63'], blue_light: ['#cce0ff', '#09326c'],
  sky_light: ['#c6edfb', '#164555'], lime_light: ['#d3f1a7', '#37471f'], pink_light: ['#fdd0ec', '#50253f'],
  black_light: ['#dcdfe4', '#091e42'],
  green_dark: ['#1f845a', '#fff'], yellow_dark: ['#946f00', '#fff'], orange_dark: ['#c25100', '#fff'],
  red_dark: ['#c9372c', '#fff'], purple_dark: ['#6e5dc6', '#fff'], blue_dark: ['#0c66e4', '#fff'],
  sky_dark: ['#227d9b', '#fff'], lime_dark: ['#5b7f24', '#fff'], pink_dark: ['#ae4787', '#fff'],
  black_dark: ['#626f86', '#fff'],
};

let session = null;
let lists = [];
let hiddenListIds = new Set();
const transition = createSpeakerTransition(document.body);
let previousSpeaker = null;

const create = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

function formatDue(due) {
  return new Date(due).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
}

function renderLabel(label) {
  const [background, color] = LABEL_COLORS[label.color] || ['#dcdfe4', '#091e42'];
  const chip = create('span', 'label', label.name || '');
  chip.style.background = background;
  chip.style.color = color;
  if (!label.name) chip.classList.add('label-empty');
  return chip;
}

function renderMemberAvatar(member) {
  if (member.avatar) {
    const img = create('img', 'card-avatar');
    img.src = member.avatar;
    img.alt = member.fullName;
    img.title = member.fullName;
    return img;
  }
  const initials = create('span', 'card-avatar card-initials', member.initials || '?');
  initials.title = member.fullName;
  return initials;
}

function renderCard(card) {
  const node = create('button', 'card');
  node.type = 'button';
  node.title = 'Karte in neuem Tab öffnen';
  // t.showCard würde das Vollbild schließen und den Standup-Stand verwerfen; daher neuer Tab.
  node.addEventListener('click', () => window.open(card.url, '_blank', 'noopener'));

  if (card.labels && card.labels.length) {
    const labels = create('div', 'labels');
    card.labels.forEach((label) => labels.append(renderLabel(label)));
    node.append(labels);
  }
  node.append(create('div', 'card-title', card.name));

  const footer = create('div', 'card-footer');
  const badges = create('div', 'badges');
  if (card.due) {
    const due = create('span', 'badge due', formatDue(card.due));
    if (card.dueComplete) due.classList.add('done');
    else if (new Date(card.due) < new Date()) due.classList.add('overdue');
    badges.append(due);
  }
  const b = card.badges || {};
  if (b.description) badges.append(create('span', 'badge', '≡'));
  if (b.comments) badges.append(create('span', 'badge', `💬 ${b.comments}`));
  if (b.attachments) badges.append(create('span', 'badge', `📎 ${b.attachments}`));
  if (b.checkItems) {
    const checklist = create('span', 'badge', `☑ ${b.checkItemsChecked || 0}/${b.checkItems}`);
    if (b.checkItemsChecked === b.checkItems) checklist.classList.add('done');
    badges.append(checklist);
  }
  if (card.idShort) badges.append(create('span', 'badge', `#${card.idShort}`));
  footer.append(badges);

  const members = create('div', 'card-members');
  (card.members || []).forEach((m) => members.append(renderMemberAvatar(m)));
  footer.append(members);
  node.append(footer);
  return node;
}

function renderBoard() {
  if (!session) return;
  const speakerId = session.speaker.id;
  const columns = lists.filter((list) => !hiddenListIds.has(list.id)).map((list) => {
    const cards = (list.cards || []).filter((c) => (c.members || []).some((m) => m.id === speakerId));
    const column = create('section', 'list');
    if (cards.length === 0) column.classList.add('list-empty');
    const header = create('h2', 'list-title');
    header.append(create('span', '', list.name), create('span', 'list-count', String(cards.length)));
    column.append(header);
    const body = create('div', 'list-cards');
    cards.forEach((card) => body.append(renderCard(card)));
    column.append(body);
    return column;
  });
  el.board.replaceChildren(...columns);
}

function renderSpeaker(member) {
  el.name.textContent = member.fullName;
  el.position.textContent = `${session.index + 1} von ${session.count}`;
  renderAvatar(el.avatar, el.initials, member);
  el.prev.disabled = session.isFirst;
  el.next.disabled = session.isLast;
}

function renderTick() {
  renderTimer(el.timer, session.remaining);
  el.toggle.textContent = session.running ? 'Pause' : 'Fortsetzen';
}

async function loadLists() {
  // Liste mit ihren Karten in Board-Reihenfolge; Archiviertes liefert Trello hier nicht mit.
  lists = await t.lists('id', 'name', 'cards');
  renderBoard();
}

el.prev.addEventListener('click', () => session.prev());
el.next.addEventListener('click', () => session.next());
el.toggle.addEventListener('click', () => session.toggle());
// Hinweis: Trello fokussiert beim Öffnen seinen Schließen-Button (Fokusring). Den Fokus programmatisch
// zu uns zu holen, blockiert Chrome für fremde iframes ohne Klick darin (focus-without-user-activation).
// Nach dem ersten Klick in die Ansicht liegt der Fokus hier; dann erreicht Escape Trellos Dialog nicht
// mehr – deshalb hier selbst schließen.
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (session) session.stop();
    t.closeModal();
  }
});

el.end.addEventListener('click', () => {
  if (session) session.stop();
  t.closeModal();
});

async function init() {
  const [{ settings, members }] = await Promise.all([loadStandupMembers(t), loadLists()]);
  hiddenListIds = new Set(settings.hiddenListIds);
  el.header.classList.toggle('no-timer', !settings.showTimer);

  if (members.length === 0) {
    el.name.textContent = 'Keine aktiven Mitglieder – bitte in den Einstellungen auswählen';
    [el.prev, el.next, el.toggle].forEach((btn) => { btn.disabled = true; });
    return;
  }
  session = createStandupSession({
    members,
    settings,
    onSpeakerChange: (member) => {
      transition.play(settings.transition, member, previousSpeaker);
      previousSpeaker = member;
      renderSpeaker(member);
      renderBoard();
    },
    onTick: renderTick,
  });
  session.begin();

  // Trello ruft t.render erneut auf, wenn sich Board-Daten ändern: Karten aktuell halten.
  t.render(() => loadLists().catch((error) => console.error(error)));
}

init().catch((error) => {
  el.name.textContent = 'Fehler beim Laden';
  console.error(error);
});
