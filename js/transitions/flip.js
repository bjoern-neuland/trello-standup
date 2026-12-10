/* global registerTransition */

// Karten-Flip: Die Karte der vorherigen Person dreht sich um, auf der Rückseite steht die nächste.
// Bei der ersten Person zeigt die Vorderseite "Los geht's!".
registerTransition({
  id: 'flip',
  label: 'Karten-Flip',
  css: `
    .st-flip { perspective: 900px; }
    .st-flip-inner { display: grid; transform-style: preserve-3d;
      animation: st-flip 520ms cubic-bezier(.45, .05, .35, 1) 120ms both; }
    .st-flip-inner > .st-card { grid-area: 1 / 1; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
    .st-flip-inner > .st-back { transform: rotateY(180deg); }
    @keyframes st-flip { from { transform: rotateY(0); } to { transform: rotateY(180deg); } }
  `,
  build: ({ stage, member, previous, startCard, createCard }) => {
    const flip = document.createElement('div');
    flip.className = 'st-flip';
    const inner = document.createElement('div');
    inner.className = 'st-flip-inner';
    inner.append(createCard(previous || startCard), createCard(member, 'st-back'));
    flip.append(inner);
    stage.append(flip);
  },
});
