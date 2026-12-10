/* global registerTransition, randomBetween, pickRandom, TRANSITION_COLORS */

// Feuerwerk: drei zeitversetzte Explosionen rund um die Karte, Funken mit Schweif.
registerTransition({
  id: 'fireworks',
  label: 'Feuerwerk',
  build: ({ stage, member, createCard, particles }) => {
    stage.append(createCard(member, 'st-pop'));
    particles((width, height) => {
      const cx = width / 2;
      const cy = height / 2;
      // [Versatz x, Versatz y, Start in ms] je Explosion
      const bursts = [[-190, -90, 0], [200, -50, 170], [10, -180, 330]];
      return bursts.flatMap(([dx, dy, born]) => {
        const color = pickRandom(TRANSITION_COLORS);
        return Array.from({ length: 48 }, (_, i) => {
          const angle = (i / 48) * Math.PI * 2 + randomBetween(-0.08, 0.08);
          const speed = randomBetween(220, 400);
          return {
            kind: 'spark', x: cx + dx, y: cy + dy, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
            gravity: 260, drag: 0.955, size: randomBetween(2.5, 4), born, life: 600,
            color: Math.random() < 0.25 ? '#fff' : color,
          };
        });
      });
    });
  },
});
