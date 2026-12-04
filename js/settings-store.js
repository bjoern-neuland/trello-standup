// Einstellungen pro Benutzer und Board im Power-Up-Speicher von Trello ("board" + "private").
// Gespeichert werden nur die deaktivierten Mitglieder, damit neue Board-Mitglieder automatisch dabei sind.

const SETTINGS_KEY = 'settings';

const DEFAULT_SETTINGS = Object.freeze({
  disabledMemberIds: [],
  showTimer: true,
  autoAdvance: false,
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
