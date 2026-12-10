/* global registerTransition, randomBetween, pickRandom, TRANSITION_COLORS */

// Konfetti-Kanone: aus beiden unteren Ecken schräg nach oben zur Mitte.
registerTransition({
  id: 'confetti',
  label: 'Konfetti-Kanone',
  build: ({ stage, member, createCard, particles }) => {
    stage.append(createCard(member, 'st-pop'));
    particles((width, height) => {
      // Startgeschwindigkeit an die Fenstergröße anpassen, damit das Konfetti bis etwa zur Mitte fliegt.
      const gravity = 2400;
      return [0, width].flatMap((x0) => {
        const direction = x0 === 0 ? 1 : -1;
        return Array.from({ length: 80 }, () => ({
          kind: 'rect', x: x0, y: height + 10,
          vx: direction * width * randomBetween(0.3, 0.75),
          vy: -Math.sqrt(2 * gravity * height * randomBetween(0.45, 0.85)),
          gravity, drag: 0.985, size: randomBetween(7, 11), born: randomBetween(0, 100), life: 880,
          color: pickRandom(TRANSITION_COLORS), rotation: randomBetween(0, Math.PI), spin: randomBetween(-12, 12),
        }));
      });
    });
  },
});
