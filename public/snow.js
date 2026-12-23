// A few purple snowflakes drifting down behind the page. Visitors who ask for less motion get none.
const canvas = document.getElementById('snow'), ctx = canvas.getContext('2d');
const between = (a, b) => a + Math.random() * (b - a);
let width, height, flakes = [], last;

function flake(y) {
  const size = between(4, 9); // bigger flakes seem closer: they fall faster and show more
  return { x: between(0, width), y, size, speed: size * between(2.2, 3.4), alpha: 0.14 + size * 0.03, sway: between(6, 22), phase: between(0, 6.28), turn: between(-0.4, 0.4) };
}
function resize() {
  const scale = Math.min(devicePixelRatio || 1, 2), before = width;
  width = innerWidth; height = innerHeight;
  canvas.width = width * scale; canvas.height = height * scale;
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#957DDE'; ctx.lineCap = 'round';
  // A phone's address bar changes only the height. The flakes then carry on where they are.
  if (width !== before) flakes = Array.from({ length: Math.min(40, Math.max(14, Math.round(width / 30))) }, () => flake(between(0, height)));
}
function draw({ x, y, size, alpha, sway, phase, turn }, time) {
  ctx.save();
  ctx.globalAlpha = alpha; ctx.lineWidth = size / 7;
  ctx.translate(x + Math.sin(time * 0.5 + phase) * sway, y); ctx.rotate(phase + time * turn);
  ctx.beginPath();
  for (let arm = 0; arm < 6; arm++) {
    ctx.moveTo(0, 0); ctx.lineTo(0, -size);
    ctx.moveTo(-size * 0.3, -size * 0.9); ctx.lineTo(0, -size * 0.6); ctx.lineTo(size * 0.3, -size * 0.9);
    ctx.rotate(Math.PI / 3);
  }
  ctx.stroke();
  ctx.restore();
}
function frame(now) {
  const time = now / 1000, step = Math.min(time - (last ?? time), 0.1); // no jump after the tab was hidden
  last = time;
  ctx.clearRect(0, 0, width, height);
  flakes.forEach((f, i) => {
    f.y += f.speed * step;
    if (f.y > height + 20) flakes[i] = flake(-20);
    draw(flakes[i], time);
  });
  requestAnimationFrame(frame);
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  resize(); addEventListener('resize', resize); requestAnimationFrame(frame);
}
