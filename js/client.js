/* global TrelloPowerUp */

// Power-Up "Standup-Board": eigene Board-Ansicht im Vollbild, unabhängig vom Lesezeichen.

// Absolute URLs relativ zum Connector, damit es lokal (Tunnel) und auf GitHub Pages gleich funktioniert.
const absolute = (path) => new URL(path, window.location.href).href;

TrelloPowerUp.initialize({
  'board-buttons': () => [{
    icon: {
      dark: absolute('./img/icon-light.svg'),
      light: absolute('./img/icon-dark.svg'),
    },
    text: 'Standup-Board',
    condition: 'signedIn',
    callback: (t) => t.modal({
      url: absolute('./view.html'),
      fullscreen: true,
      title: 'Daily Standup',
      accentColor: 'blue',
    }),
  }],
  'show-settings': (t) => t.popup({
    title: 'Standup-Einstellungen',
    url: absolute('./settings.html'),
    height: 480,
  }),
});
