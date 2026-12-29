const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* Phone: each plate gets six stacked copies underneath, which read as its thickness. */
document.querySelectorAll('.plate').forEach((plate) => {
  for (let z = 12; z >= 0; z -= 2) {
    const slice = document.createElement('i');
    slice.style.transform = `translateZ(${-z}px)`;
    plate.prepend(slice);
  }
});

{
  const model = $('model'), phone = $('phone');
  let rx = 60, rz = -36, last = null;
  model.addEventListener('pointerdown', (e) => { last = e; model.setPointerCapture(e.pointerId); });
  model.addEventListener('pointermove', (e) => {
    if (!last) return;
    rz -= (e.clientX - last.clientX) * 0.4;
    rx = Math.max(12, Math.min(84, rx - (e.clientY - last.clientY) * 0.3));
    last = e;
    phone.style.setProperty('--rx', rx + 'deg');
    phone.style.setProperty('--rz', rz + 'deg');
  });
  for (const type of ['pointerup', 'pointercancel']) model.addEventListener(type, () => { last = null; });
  // no easing while the slider is held, so the plates follow the thumb
  $('gap').addEventListener('input', (e) => { phone.classList.add('live'); phone.style.setProperty('--gap', e.target.value + 'px'); });
  $('gap').addEventListener('change', () => phone.classList.remove('live'));
}

/* Face: a height field built from bumps, flat-shaded and painted back to front. */
{
  const canvas = $('face'), g = canvas.getContext('2d');
  const ROWS = 64, COLS = 56, DARK = [74, 16, 4], LIGHT = [255, 243, 236];
  let yaw = 0.42, pitch = 0.04, queued = false;
  const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
  const base = [];
  for (let r = 0; r <= ROWS; r++) for (let k = 0; k <= COLS; k++) {
    const y = -1.32 + 2.64 * r / ROWS, t = y / 1.34, angle = (k / COLS * 2 - 1) * 1.3;
    const w = Math.sqrt(1 - Math.abs(t) ** 2.7) * (t > 0 ? 1 - 0.3 * t ** 1.5 : 1) * 0.98;
    const x = w * Math.sin(angle) / Math.sin(1.3), ax = Math.abs(x);
    let z = 0.8 * w ** 0.6 * Math.cos(angle);
    z += 0.4 * bump(x, y, 0, 0.2, 0.13, 0.17) + 0.24 * bump(x, y, 0, -0.06, 0.1, 0.26) + 0.12 * bump(ax, y, 0.15, 0.26, 0.08, 0.08); // nose
    z += -0.22 * bump(ax, y, 0.4, -0.18, 0.19, 0.13) + 0.17 * bump(ax, y, 0.4, -0.17, 0.14, 0.075) + 0.05 * bump(ax, y, 0.38, -0.42, 0.28, 0.08); // eyes, brows
    z += 0.18 * bump(x, y, 0, 0.6, 0.22, 0.06) + 0.19 * bump(x, y, 0, 0.77, 0.18, 0.07) - 0.12 * bump(x, y, 0, 0.68, 0.26, 0.03); // lips
    z += 0.13 * bump(x, y, 0, 1.05, 0.24, 0.14) + 0.07 * bump(ax, y, 0.5, 0.18, 0.22, 0.2); // chin, cheeks
    const h = Math.sin(r * 127.1 + k * 311.7) * 43758.5453;
    base.push([x, y, z, (h - Math.floor(h) - 0.5) * 0.06]);
  }
  const draw = () => {
    queued = false;
    const rough = 1 - $('smooth').value / 100;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const pts = base.map(([x, y, z0, n]) => { const z = z0 + n * rough, z1 = z * cy - x * sy; return [x * cy + z * sy, y * cp - z1 * sp, y * sp + z1 * cp]; });
    const quads = [];
    for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) {
      const i = r * (COLS + 1) + k, a = pts[i], b = pts[i + 1], d = pts[i + COLS + 1], e = pts[i + COLS + 2];
      const ux = e[0] - a[0], uy = e[1] - a[1], uz = e[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz) || 1;
      if (nz <= 0) continue;
      const lit = Math.min(1, 0.1 + 0.95 * Math.max(0, (-0.46 * nx - 0.42 * ny + 0.78 * nz) / len) ** 1.5);
      quads.push([a[2] + b[2] + d[2] + e[2], lit, a, b, e, d]);
    }
    quads.sort((m, n) => m[0] - n[0]);
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const [, lit, ...corners] of quads) {
      g.fillStyle = g.strokeStyle = `rgb(${DARK.map((v, i) => Math.round(v + (LIGHT[i] - v) * lit))})`;
      g.beginPath();
      for (const p of corners) g.lineTo(520 + p[0] * 385, 560 + p[1] * 385);
      g.closePath(); g.fill(); g.stroke();
    }
  };
  const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  canvas.addEventListener('pointermove', (e) => {
    yaw = (e.offsetX / canvas.clientWidth - 0.5) * 1.7;
    pitch = (e.offsetY / canvas.clientHeight - 0.5) * 0.7;
    redraw();
  });
  $('smooth').addEventListener('input', (e) => { $('smoothText').value = e.target.value + '%'; redraw(); });
  draw();
}

/* Room: every phone to every phone, or every phone to one server. */
{
  let direct = false;
  const top = (x, y, a, b) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`;
  const side = (x, y, a, b, d) => `M${x - a} ${y}v${d}a${a} ${b} 0 0 0 ${2 * a} 0v${-d}Z`;
  const draw = () => {
    const n = +$('people').value;
    const pts = Array.from({ length: n }, (_, i) => {
      const a = Math.PI * 2 * i / n - Math.PI / 2;
      return [Math.round(320 + 272 * Math.cos(a)), Math.round(208 + 158 * Math.sin(a))];
    });
    $('links').setAttribute('d', direct
      ? pts.flatMap((p, i) => pts.slice(i + 1).map((q) => `M${p}L${q}`)).join('')
      : pts.map((p) => `M${p}L320 208`).join(''));
    $('seatSides').setAttribute('d', pts.map(([x, y]) => side(x, y, 27, 16, 16)).join(''));
    $('seatTops').setAttribute('d', pts.map(([x, y]) => top(x, y, 27, 16)).join(''));
    $('hub').style.display = direct ? 'none' : '';
    $('sfu').setAttribute('aria-pressed', !direct);
    $('mesh').setAttribute('aria-pressed', direct);
    $('count').textContent = `${n} people`;
    $('roomText').textContent = direct ? `Each phone sends its video ${n - 1} ${n === 2 ? 'time' : 'times'}.` : 'Each phone sends its video once.';
  };
  $('hubSide').setAttribute('d', side(320, 194, 58, 34, 30));
  $('hubTop').setAttribute('d', top(320, 194, 58, 34));
  $('people').addEventListener('input', draw);
  $('sfu').addEventListener('click', () => { direct = false; draw(); });
  $('mesh').addEventListener('click', () => { direct = true; draw(); });
  draw();
}

/* Call: both bars run at the true speed. */
{
  let timers = [];
  const run = (bar, text, ms) => {
    if (calm.matches) { text.textContent = 'Connected'; return; }
    text.textContent = 'Ringing';
    bar.getAnimations().forEach((a) => a.cancel());
    bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], ms);
    timers.push(setTimeout(() => { text.textContent = 'Connected'; }, ms));
  };
  $('call').addEventListener('click', () => {
    timers.forEach(clearTimeout); timers = [];
    run($('oldBar'), $('oldText'), 3000);
    run($('newBar'), $('newText'), 800);
  });
}

/* Database: a toy of what rtdb does. Writes show at once, queue while offline, and replay on reconnect. */
{
  const STATUS = ['Clean', 'Occupied', 'Needs cleaning'];
  const desks = [$('deskA'), $('deskB')], view = [[0, 1, 2, 0], [0, 1, 2, 0]];
  let online = true, pending = [], missed = 0;
  const paint = () => {
    desks.forEach((desk, d) => desk.querySelectorAll('button').forEach((b, i) => {
      b.dataset.s = view[d][i];
      b.lastChild.data = STATUS[view[d][i]];
    }));
    desks[0].querySelector('p').textContent = online ? 'Online, in sync' : `Offline. ${pending.length} ${pending.length === 1 ? 'write' : 'writes'} waiting, ${missed} missed`;
    $('net').textContent = online ? 'Take front desk offline' : 'Reconnect front desk';
  };
  const tap = (d, i) => {
    const v = view[d][i] = (view[d][i] + 1) % 3;
    if (!online) { if (d === 0) pending.push([i, v]); else missed++; }
    // the pause lets you see the change arrive on the other phone
    else setTimeout(() => { view[1 - d][i] = v; paint(); }, 160);
    paint();
  };
  desks.forEach((desk, d) => view[d].forEach((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<strong>Room ${101 + i}</strong> `;
    b.addEventListener('click', () => tap(d, i));
    desk.querySelector('p').before(b);
  }));
  $('net').addEventListener('click', () => {
    if (online) online = false;
    else {
      for (const [i, v] of pending) view[1][i] = v;
      view[0] = view[1].slice();
      online = true; pending = []; missed = 0;
    }
    paint();
  });
  paint();
}
