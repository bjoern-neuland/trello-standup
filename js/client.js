/* global TrelloPowerUp */

// Absolute URLs relativ zum Connector, damit es lokal (Tunnel) und auf GitHub Pages gleich funktioniert.
const absolute = (path) => new URL(path, window.location.href).href;

TrelloPowerUp.initialize({
  'board-buttons': () => [{
    icon: {
      dark: absolute('./img/icon-light.svg'),
      light: absolute('./img/icon-dark.svg'),
    },
    text: 'Standup',
    condition: 'signedIn',
    callback: (t) => t.boardBar({
      url: absolute('./bar.html'),
      height: 72,
      title: 'Daily Standup',
      accentColor: 'blue',
      resizable: false,
    }),
  }],
  'show-settings': (t) => t.popup({
    title: 'Standup-Einstellungen',
    url: absolute('./settings.html'),
    height: 420,
  }),
});
