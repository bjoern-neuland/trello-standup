/* global registerTransition */

// Wisch: Die vorherige Person rutscht nach links hinaus, die neue kommt mit Bewegungsunschärfe von rechts.
registerTransition({
  id: 'swipe',
  label: 'Wisch',
  css: `
    .st-swipe-out { animation: st-swipe-out 420ms ease-in both; }
    .st-swipe-in { animation: st-swipe-in 460ms cubic-bezier(.2, .8, .3, 1) 90ms both; }
    @keyframes st-swipe-out { from { transform: none; filter: none; opacity: 1; }
      to { transform: translateX(-60vw) skewX(12deg); filter: blur(6px); opacity: 0; } }
    @keyframes st-swipe-in { from { transform: translateX(60vw) skewX(-12deg); filter: blur(6px); opacity: 0; }
      to { transform: none; filter: none; opacity: 1; } }
  `,
  build: ({ stage, member, previous, createCard }) => {
    if (previous) stage.append(createCard(previous, 'st-swipe-out'));
    stage.append(createCard(member, 'st-swipe-in'));
  },
});
