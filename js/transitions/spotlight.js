/* global registerTransition */

// Spotlight: Der Hintergrund wird abgedunkelt, ein runder Lichtkegel öffnet sich, die Karte springt hinein.
registerTransition({
  id: 'spotlight',
  label: 'Spotlight',
  css: `
    .st-spot { position: absolute; left: 50%; top: 50%; width: 0; height: 0; border-radius: 50%;
      transform: translate(-50%, -50%);
      box-shadow: 0 0 60px 40px #091e4299, 0 0 0 200vmax #091e4299;
      animation: st-spot 380ms ease-out both; }
    @keyframes st-spot { from { width: 0; height: 0; } to { width: 340px; height: 340px; } }
  `,
  build: ({ overlay, stage, member, createCard }) => {
    const spot = document.createElement('div');
    spot.className = 'st-spot';
    overlay.append(spot);
    stage.append(createCard(member, 'st-pop'));
  },
});
