/* exported registerTransition, transitionOptions, normalizeTransition, createSpeakerTransition,
   randomBetween, pickRandom, TRANSITION_COLORS */

// Übergangsanimation beim Sprecherwechsel: ein Overlay mit Avatar und Name, je nach Effekt mit
// Feuerwerk, Konfetti usw. Dauer höchstens 1 Sekunde, Klicks gehen durch (pointer-events: none).
//
// Diese Datei enthält das Gemeinsame (Overlay, Karte, Partikel, Auswahl). Die Effekte liegen je in einer
// eigenen Datei in js/transitions/ und melden sich mit registerTransition() an; sie müssen nach dieser
// Datei geladen werden (view.html, settings.html, install.html). Ohne Abhängigkeiten zu Trello und ohne
// fremde Bibliotheken, weil das Lesezeichen alles mit einbettet (Trellos CSP verbietet Nachladen).

const TRANSITION_DURATION_MS = 1000;
const TRANSITION_COLORS = ['#579dff', '#4bce97', '#f5cd47', '#fea362', '#f87168', '#9f8fef', '#6cc3e0', '#e774bb'];

const randomBetween = (min, max) => min + Math.random() * (max - min);
const pickRandom = (items) => items[Math.floor(Math.random() * items.length)];

// ---------- Registrierung der Effekte ----------

const registeredTransitions = [];

// effect: { id, label, css?, build(context) } – build hängt seine Elemente an context.stage/context.overlay
// und kann über context.particles(factory) Canvas-Partikel anfordern (siehe runParticles).
function registerTransition(effect) {
  registeredTransitions.push(effect);
}

// Auswahl für die Einstellungen: Aus, alle Effekte in Ladereihenfolge, Zufällig.
function transitionOptions() {
  return [
    { id: 'none', label: 'Aus' },
    ...registeredTransitions.map(({ id, label }) => ({ id, label })),
    { id: 'random', label: 'Zufällig' },
  ];
}

function normalizeTransition(value) {
  return transitionOptions().some((option) => option.id === value) ? value : 'none';
}

// ---------- Gemeinsames CSS ----------

const TRANSITION_BASE_CSS = `
  .st-overlay { position: fixed; inset: 0; z-index: 2147483001; pointer-events: none; overflow: hidden;
    display: flex; align-items: center; justify-content: center;
    font: 14px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #172b4d;
    animation: st-overlay ${TRANSITION_DURATION_MS}ms linear both; }
  .st-canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  .st-stage { position: relative; display: grid; place-items: center; }
  .st-stage > * { grid-area: 1 / 1; }
  .st-card { display: flex; flex-direction: column; align-items: center; gap: 10px; min-width: 200px; max-width: 80vw;
    padding: 20px 28px; border-radius: 16px; background: #fff; box-shadow: 0 12px 40px #091e4259, 0 0 1px #091e424f; }
  .st-avatar { width: 96px; height: 96px; border-radius: 50%; object-fit: cover; }
  .st-initials { display: flex; align-items: center; justify-content: center; background: #dfe1e6;
    font-size: 36px; font-weight: 600; }
  .st-name { font-size: 22px; font-weight: 700; text-align: center; white-space: nowrap; overflow: hidden;
    text-overflow: ellipsis; max-width: 100%; }
  .st-pop { animation: st-pop 450ms cubic-bezier(.34, 1.56, .64, 1) both; }
  .st-fade { animation: st-fade 250ms ease-out both; }
  @keyframes st-overlay { 0% { opacity: 0; } 8% { opacity: 1; } 80% { opacity: 1; } 100% { opacity: 0; } }
  @keyframes st-pop { from { opacity: 0; transform: scale(.5); } to { opacity: 1; transform: scale(1); } }
  @keyframes st-fade { from { opacity: 0; } to { opacity: 1; } }
`;

// ---------- Partikel (Canvas) ----------
//
// Ein Partikel: { kind: 'spark' | 'rect' | 'emoji', x, y, vx, vy (px/s), gravity (px/s²), drag (pro Frame bei 60 fps),
// size, born, life (ms), color?, emoji?, rotation?, spin? (rad/s) }. Es verblasst zum Ende seiner Lebenszeit.

function drawParticle(ctx, p) {
  switch (p.kind) {
    case 'spark': // Funke mit kurzem Schweif
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      break;
    case 'rect': // Konfetti: Breite pendelt, als würde sich das Papier drehen
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size * Math.abs(Math.cos(p.rotation * 2)) + 1, p.size * 0.6);
      ctx.restore();
      break;
    case 'emoji':
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.font = `${p.size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.emoji, 0, 0);
      ctx.restore();
      break;
    default:
  }
}

// Spielt Partikel bis TRANSITION_DURATION_MS ab; gibt eine Abbruchfunktion zurück.
// createParticles(width, height) liefert die Partikel in Fensterkoordinaten.
function runParticles(canvas, createParticles) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  ctx.scale(ratio, ratio);
  const particles = createParticles(width, height).map((p) => ({ ...p, px: p.x, py: p.y }));

  const start = performance.now();
  let last = start;
  let frameId = requestAnimationFrame(function frame(now) {
    const elapsed = now - start;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, width, height);
    particles.forEach((p) => {
      const age = elapsed - p.born;
      if (age < 0 || age > p.life) return;
      const damping = p.drag ** (dt * 60);
      p.px = p.x;
      p.py = p.y;
      p.vx *= damping;
      p.vy = p.vy * damping + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.spin) p.rotation += p.spin * dt;
      ctx.globalAlpha = Math.max(0, 1 - (age / p.life) ** 2);
      drawParticle(ctx, p);
    });
    ctx.globalAlpha = 1;
    if (elapsed < TRANSITION_DURATION_MS) frameId = requestAnimationFrame(frame);
  });
  return () => cancelAnimationFrame(frameId);
}

// ---------- Overlay ----------

// Karte mit Avatar (bzw. Initialen) und Name.
function createTransitionCard(member, className) {
  const card = document.createElement('div');
  card.className = `st-card ${className || ''}`;
  const initials = document.createElement('div');
  initials.className = 'st-avatar st-initials';
  initials.textContent = member.initials || '?';
  if (member.avatar) {
    const img = document.createElement('img');
    img.className = 'st-avatar';
    img.alt = '';
    img.src = member.avatar;
    img.onerror = () => img.replaceWith(initials);
    card.append(img);
  } else {
    card.append(initials);
  }
  const name = document.createElement('div');
  name.className = 'st-name';
  name.textContent = member.fullName;
  card.append(name);
  return card;
}

// Ersatz für die vorherige Person, wenn es keine gibt (erste Person der Runde).
const TRANSITION_START_CARD = Object.freeze({ fullName: 'Los geht’s!', initials: '🎬', avatar: null });

// Bei "Bewegung reduzieren" nur sanft einblenden.
const reducedTransition = {
  build: ({ stage, member, createCard }) => stage.append(createCard(member, 'st-fade')),
};

const prefersReducedMotion = () => Boolean(window.matchMedia
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

// container: Element oder ShadowRoot, in das Stil und Overlay eingehängt werden.
function createSpeakerTransition(container) {
  let current = null;

  const ensureStyle = () => {
    if (container.querySelector('style[data-standup-transition]')) return;
    const style = document.createElement('style');
    style.dataset.standupTransition = '';
    style.textContent = TRANSITION_BASE_CSS + registeredTransitions.map((effect) => effect.css || '').join('\n');
    container.append(style);
  };

  const cancel = () => {
    if (!current) return;
    current.stopParticles();
    clearTimeout(current.timeoutId);
    current.overlay.remove();
    current = null;
  };

  const resolveEffect = (type) => {
    const id = normalizeTransition(type);
    if (id === 'none' || registeredTransitions.length === 0) return null;
    if (prefersReducedMotion()) return reducedTransition;
    if (id === 'random') return pickRandom(registeredTransitions);
    return registeredTransitions.find((effect) => effect.id === id);
  };

  // Spielt die Animation für den Wechsel previous → member. previous darf fehlen (erste Person).
  const play = (type, member, previous) => {
    cancel();
    const effect = member && resolveEffect(type);
    if (!effect) return;
    ensureStyle();

    const overlay = document.createElement('div');
    overlay.className = 'st-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    const stage = document.createElement('div');
    stage.className = 'st-stage';
    let particleFactory = null;

    effect.build({
      overlay,
      stage,
      member,
      previous: previous || null,
      startCard: TRANSITION_START_CARD,
      createCard: createTransitionCard,
      particles: (factory) => { particleFactory = factory; },
    });

    let stopParticles = () => {};
    if (particleFactory) {
      const canvas = document.createElement('canvas');
      canvas.className = 'st-canvas';
      overlay.append(canvas);
      stopParticles = runParticles(canvas, particleFactory);
    }
    overlay.append(stage);
    container.append(overlay);
    current = { overlay, stopParticles, timeoutId: setTimeout(cancel, TRANSITION_DURATION_MS) };
  };

  return { play, cancel };
}
