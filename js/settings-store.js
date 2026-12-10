/* exported DEFAULT_SETTINGS, loadSettings, saveSettings, sortMembers, loadStandupMembers */

// Einstellungen pro Benutzer und Board im Power-Up-Speicher von Trello ("board" + "private").
// Gespeichert werden nur die deaktivierten Mitglieder, damit neue Board-Mitglieder automatisch dabei sind.

const SETTINGS_KEY = 'settings';

const DEFAULT_SETTINGS = Object.freeze({
  disabledMemberIds: [],
  showTimer: true,
  speakingTimeSeconds: 90,
  autoAdvance: false,
  // Übergangsanimation beim Sprecherwechsel (siehe js/transitions/).
  transition: 'none',
  // Nur für die Board-Ansicht: ausgeblendete Listen (Spalten).
  hiddenListIds: [],
});

async function loadSettings(t) {
  const stored = await t.get('board', 'private', SETTINGS_KEY, {});
  return { ...DEFAULT_SETTINGS, ...stored };
}

function saveSettings(t, settings) {
  return t.set('board', 'private', SETTINGS_KEY, settings);
}

function sortMembers(members) {
  return [...members].sort((a, b) => a.fullName.localeCompare(b.fullName, 'de', { sensitivity: 'base' }));
}

// Aktive Teilnehmer in alphabetischer Reihenfolge plus Einstellungen.
async function loadStandupMembers(t) {
  const [board, settings] = await Promise.all([t.board('members'), loadSettings(t)]);
  const disabled = new Set(settings.disabledMemberIds);
  return {
    settings,
    members: sortMembers(board.members.filter((m) => !disabled.has(m.id))),
  };
}
