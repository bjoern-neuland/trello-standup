/* global registerTransition, randomBetween, pickRandom */

// Emoji-Regen: Emojis platzen aus der Karte heraus und fallen leicht.
registerTransition({
  id: 'emoji',
  label: 'Emoji-Regen',
  build: ({ stage, member, createCard, particles }) => {
    stage.append(createCard(member, 'st-pop'));
    particles((width, height) => {
      const emojis = ['🎉', '🚀', '☕', '💪', '⭐', '🙌', '✨', '🔥'];
      return Array.from({ length: 18 }, (_, i) => {
        const angle = (i / 18) * Math.PI * 2 + randomBetween(-0.15, 0.15);
        const speed = randomBetween(750, 1100);
        return {
          kind: 'emoji', x: width / 2, y: height / 2, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * 0.8,
          gravity: 500, drag: 0.955, size: randomBetween(28, 44), born: 60 + randomBetween(0, 80), life: 840,
          emoji: pickRandom(emojis), rotation: randomBetween(-0.4, 0.4), spin: randomBetween(-3, 3),
        };
      });
    });
  },
});
