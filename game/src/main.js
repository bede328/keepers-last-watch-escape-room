// The Keeper's Last Watch — a one-room escape game.
// You are the lighthouse keeper, locked in your own cabin by the storm surge
// mechanism. Three locks seal the door: an iron chain, a keypad, and the
// keeper's deadbolt. Everything you need is hidden in plain sight: the code
// is counted off the room itself (books, stars, stripes), the safe dial
// follows the tide chart, and the keys are where a keeper would leave them.
// Mouse: click to search / use. Keyboard: Tab cycles hotspots, Enter uses,
// digits type on the keypad, H asks for a hint, Esc closes a close-up.
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const statusEl = document.getElementById('status');
const W = 1280, H = 480;
let scale = 1, ox = 0, oy = 0;
function resize() {
  cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio;
  scale = Math.min(cv.width / W, cv.height / H);
  ox = (cv.width - W * scale) / 2; oy = (cv.height - H * scale) / 2;
}
addEventListener('resize', resize); resize();

const S = {
  inv: [],            // 'silver' | 'driver' | 'note' | 'iron' | 'keeper'
  drawerOpen: false, ventOpen: false, safeOpen: false,
  chain: false, keypad: false, deadbolt: false, // locks released
  overlay: null,      // 'note' | 'keypad' | 'safe'
  code: '', dials: [0, 1, 2], // symbol indexes, answer moon/wave/star = 1/2/3
  msg: 'The storm door slammed shut. Three locks. Dawn is coming — get out.',
  msgT: 0, moves: 0, hints: 0, start: performance.now(), won: 0, shake: 0,
  hover: null, focus: -1, flash: null, flashT: 0,
};
const SYMS = ['sun', 'moon', 'wave', 'star', 'anchor'];
const has = (i) => S.inv.includes(i);
function say(m) { S.msg = m; S.msgT = performance.now(); statusEl.textContent = m; }
function give(item, m) { if (!has(item)) S.inv.push(item); S.flash = item; S.flashT = performance.now(); say(m); sfx('pick'); }

// ---- procedural sound (WebAudio, no assets) ----
let AC = null;
function sfx(kind) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.connect(g); g.connect(AC.destination);
    const seq = { pick: [660, 880], unlock: [220, 330, 520], deny: [160, 130], click: [900], open: [180, 240, 360, 540], win: [523, 659, 784, 1046] }[kind] || [440];
    seq.forEach((f, i) => { const oo = AC.createOscillator(), gg = AC.createGain(); oo.connect(gg); gg.connect(AC.destination); oo.type = kind === 'deny' ? 'sawtooth' : 'sine'; oo.frequency.value = f; gg.gain.setValueAtTime(0.12, t + i * 0.09); gg.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.22); oo.start(t + i * 0.09); oo.stop(t + i * 0.09 + 0.25); });
    o.stop(t);
  } catch (e) { /* sound is optional */ }
}

// ---- drawing helpers ----
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function box(x, y, w, h, fill, stroke, lw = 2) { rr(x, y, w, h, Math.min(8, h / 3)); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } }
function txt(s, x, y, size, color, align = 'center', weight = 700, font = 'Georgia,serif') {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function line(x1, y1, x2, y2, color, lw = 2) { ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function circ(x, y, r, fill, stroke, lw = 2) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } }
function star(x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
  ctx.closePath(); ctx.fill();
}
function drawSymbol(sym, x, y, r, color) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(2, r / 6);
  if (sym === 'moon') { ctx.beginPath(); ctx.arc(x, y, r, 0.6, 5.7); ctx.arc(x + r * 0.45, y - r * 0.25, r * 0.78, 5.5, 0.9, true); ctx.closePath(); ctx.fill(); }
  else if (sym === 'sun') { circ(x, y, r * 0.55, color); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15, color, r / 5); } }
  else if (sym === 'wave') { for (const dy of [-0.35, 0.25]) { ctx.beginPath(); for (let i = 0; i <= 24; i++) { const px = x - r + (2 * r * i) / 24, py = y + dy * r + Math.sin(i / 24 * Math.PI * 2) * r * 0.28; ctx[i ? 'lineTo' : 'moveTo'](px, py); } ctx.stroke(); } }
  else if (sym === 'star') star(x, y, r, color);
  else { circ(x, y - r * 0.75, r * 0.28, 'none', color); line(x, y - r * 0.5, x, y + r * 0.8, color, r / 4); line(x - r * 0.55, y - r * 0.1, x + r * 0.55, y - r * 0.1, color, r / 4); ctx.beginPath(); ctx.arc(x, y + r * 0.15, r * 0.75, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
}
function drawKey(x, y, s, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.arc(x - 14 * s, y, 9 * s, 0, 7); ctx.stroke();
  line(x - 6 * s, y, x + 20 * s, y, color, 4 * s);
  line(x + 13 * s, y, x + 13 * s, y + 8 * s, color, 4 * s);
  line(x + 20 * s, y, x + 20 * s, y + 10 * s, color, 4 * s);
}
function drawPadlock(x, y, s, open, color = '#c8ccd4') {
  ctx.strokeStyle = open ? '#7ee2a0' : color; ctx.lineWidth = 5 * s;
  ctx.beginPath(); ctx.arc(x, y - 6 * s, 11 * s, Math.PI, open ? Math.PI * 1.65 : 0); ctx.stroke();
  box(x - 16 * s, y - 6 * s, 32 * s, 26 * s, open ? '#2e5d43' : '#3a4152', open ? '#7ee2a0' : color, 2);
  circ(x, y + 5 * s, 4.5 * s, '#0e1420'); line(x, y + 5 * s, x, y + 13 * s, '#0e1420', 3 * s);
}

// ---- the room ----
function drawRoom(now) {
  const t = now / 1000;
  // wall: deep teal stone with courses
  const wall = ctx.createLinearGradient(0, 44, 0, 350); wall.addColorStop(0, '#1d3a44'); wall.addColorStop(1, '#152a33');
  ctx.fillStyle = wall; ctx.fillRect(0, 44, W, 306);
  ctx.strokeStyle = 'rgba(255,255,255,0.045)'; ctx.lineWidth = 2;
  for (let y = 84; y < 350; y += 40) line(0, y, W, y, 'rgba(255,255,255,0.045)', 2);
  for (let r = 0; r < 8; r++) for (let x = (r % 2) * 60; x < W; x += 120) line(x, 44 + r * 40, x, 84 + r * 40, 'rgba(255,255,255,0.035)', 2);
  // floor: warm planks in perspective
  const fl = ctx.createLinearGradient(0, 350, 0, 432); fl.addColorStop(0, '#5a3d26'); fl.addColorStop(1, '#7a5330');
  ctx.fillStyle = fl; ctx.fillRect(0, 350, W, 82);
  for (let i = 0; i <= 16; i++) line(i * 80, 350, i * 80 + (i - 8) * 14, 432, 'rgba(0,0,0,0.28)', 2);
  line(0, 350, W, 350, '#0d1c22', 4);
  // rug
  ctx.fillStyle = '#7c2d35'; ctx.beginPath(); ctx.moveTo(430, 392); ctx.lineTo(850, 392); ctx.lineTo(900, 428); ctx.lineTo(380, 428); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(217,164,65,0.5)';
  for (let x = 470; x < 840; x += 46) { ctx.beginPath(); ctx.moveTo(x, 402); ctx.lineTo(x + 14, 412); ctx.lineTo(x, 422); ctx.lineTo(x - 14, 412); ctx.closePath(); ctx.fill(); }

  drawWindow(t); drawShelf(); drawClock(); drawPainting(t); drawChart();
  drawDesk(t); drawSafe(); drawVent(); drawDoor(now);
  // lamp glow over desk
  const glow = ctx.createRadialGradient(600, 250, 10, 600, 250, 330);
  glow.addColorStop(0, `rgba(255,190,90,${0.20 + Math.sin(t * 9) * 0.02})`); glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow; ctx.fillRect(240, 44, 760, 388);
}
function drawWindow(t) {
  // arched window: night sea, moon, FOUR bright stars (a code clue)
  ctx.save(); rr(38, 66, 196, 252, 90); ctx.clip();
  const sky = ctx.createLinearGradient(0, 66, 0, 318); sky.addColorStop(0, '#0a1830'); sky.addColorStop(0.62, '#123a5c'); sky.addColorStop(0.63, '#0d4a5e'); sky.addColorStop(1, '#08303f');
  ctx.fillStyle = sky; ctx.fillRect(38, 66, 196, 252);
  circ(188, 112, 21, '#f4ead0'); circ(180, 105, 18, '#0d2140');
  const stars = [[70, 104], [112, 84], [150, 138], [86, 168]];
  stars.forEach(([x, y], i) => { star(x, y, 11, '#ffe9a8'); circ(x, y, 17, 'rgba(255,233,168,0.14)'); });
  for (let i = 0; i < 26; i++) circ(48 + ((i * 67) % 176), 76 + ((i * 41) % 130), 1.4, 'rgba(255,255,255,0.55)');
  // sea + beam sweeping in
  ctx.strokeStyle = 'rgba(160,220,240,0.5)'; ctx.lineWidth = 2;
  for (let r = 0; r < 5; r++) { ctx.beginPath(); for (let x = 38; x <= 234; x += 8) ctx.lineTo(x, 240 + r * 16 + Math.sin(x / 22 + t * 2 + r) * 3); ctx.stroke(); }
  const beamA = 0.5 + Math.sin(t * 0.55) * 0.35;
  ctx.fillStyle = 'rgba(255,240,190,0.13)'; ctx.beginPath(); ctx.moveTo(234, 96); ctx.lineTo(38, 96 + Math.tan(beamA) * 150); ctx.lineTo(38, 170 + Math.tan(beamA) * 150); ctx.closePath(); ctx.fill();
  // rain
  ctx.strokeStyle = 'rgba(190,220,255,0.4)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 22; i++) { const x = 46 + ((i * 53 + t * 130) % 180), y = 70 + ((i * 71 + t * 260) % 240); line(x, y, x - 5, y + 13, 'rgba(190,220,255,0.4)', 1.5); }
  ctx.restore();
  rr(38, 66, 196, 252, 90); ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 10; ctx.stroke();
  line(136, 70, 136, 316, '#8a6a42', 7); line(42, 196, 230, 196, '#8a6a42', 7);
  box(26, 314, 220, 14, '#6e5230', '#4a351c');
  // plant on sill
  box(196, 292, 30, 24, '#a34a32', '#6e2f1e');
  ctx.strokeStyle = '#3f9e5f'; ctx.lineWidth = 4;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(211, 294); ctx.quadraticCurveTo(211 + i * 12, 272, 211 + i * 18, 258 + Math.abs(i) * 6); ctx.stroke(); }
}
function drawShelf() {
  // bookshelf with exactly SEVEN big books (a code clue)
  box(262, 84, 168, 252, '#4a3220', '#2c1c10', 3);
  box(274, 96, 144, 228, '#241708');
  const cols = ['#b03a3a', '#d9822b', '#d9b23a', '#3f9e5f', '#2b7fb8', '#5b4fa6', '#a64f8f'];
  cols.forEach((c, i) => {
    const x = 282 + i * 19, h = 78 - (i % 3) * 7;
    box(x, 190 - h, 16, h, c, 'rgba(0,0,0,0.4)');
    line(x + 2, 190 - h + 12, x + 14, 190 - h + 12, 'rgba(255,240,200,0.75)', 2.5);
    line(x + 2, 178, x + 14, 178, 'rgba(255,240,200,0.5)', 2);
  });
  box(274, 190, 144, 9, '#5a3d26');
  // jars + hourglass on lower shelf
  [292, 330, 368].forEach((x, i) => { box(x, 222, 30, 44, ['#7fb8a4', '#c9a86a', '#8fa8c8'][i], 'rgba(0,0,0,0.4)'); box(x + 4, 214, 22, 9, '#6e5230'); });
  box(274, 268, 144, 9, '#5a3d26');
  box(288, 290, 52, 36, '#33566b', '#1c3444'); txt('LOG', 314, 309, 13, '#cfe6f2', 'center', 700, 'Georgia,serif');
  circ(382, 306, 19, '#d9c9a0', '#8a6a42', 3); line(382, 306, 382, 293, '#5a3d26', 3); line(382, 306, 392, 312, '#5a3d26', 3);
}
function drawClock() {
  circ(492, 122, 44, '#f2e7cd', '#6e5230', 7);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line(492 + Math.cos(a) * 34, 122 + Math.sin(a) * 34, 492 + Math.cos(a) * 40, 122 + Math.sin(a) * 40, '#5a4630', i % 3 ? 2 : 4); }
  // stopped at 11:58 — two minutes to dawn
  line(492, 122, 492 + Math.cos(-Math.PI / 2 - 0.105) * 24, 122 + Math.sin(-Math.PI / 2 - 0.105) * 24, '#26303c', 6);
  line(492, 122, 492 + Math.cos(-Math.PI / 2 - 0.21) * 36, 122 + Math.sin(-Math.PI / 2 - 0.21) * 36, '#26303c', 4);
  circ(492, 122, 5, '#b03a3a');
  txt('11:58', 492, 182, 15, '#e8d9b0');
}
function drawPainting(t) {
  // lighthouse painting with exactly TWO red stripes (a code clue)
  box(560, 70, 150, 122, '#6e5230', '#3d2a14', 3);
  const g = ctx.createLinearGradient(0, 78, 0, 184); g.addColorStop(0, '#f2b879'); g.addColorStop(0.7, '#e8845c'); g.addColorStop(1, '#2b6b7d');
  ctx.fillStyle = g; ctx.fillRect(568, 78, 134, 106);
  circ(592, 100, 13, '#fff3cf');
  ctx.fillStyle = '#31424e'; ctx.beginPath(); ctx.moveTo(568, 184); ctx.lineTo(640, 150); ctx.lineTo(702, 184); ctx.closePath(); ctx.fill();
  // tower: white, two red stripes
  ctx.fillStyle = '#f4efe2'; ctx.beginPath(); ctx.moveTo(648, 168); ctx.lineTo(654, 102); ctx.lineTo(668, 102); ctx.lineTo(674, 168); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c23b3b';
  ctx.fillRect(652, 116, 18, 13); ctx.fillRect(650, 140, 22, 13);
  box(652, 90, 18, 13, '#26303c'); circ(661, 96, 4.5, '#ffe9a8');
  ctx.fillStyle = 'rgba(255,240,190,0.35)'; ctx.beginPath(); ctx.moveTo(661, 96); ctx.lineTo(702, 82); ctx.lineTo(702, 112); ctx.closePath(); ctx.fill();
}
function drawChart() {
  // tide chart: moon -> wave -> star, the safe-dial order
  box(732, 74, 128, 128, '#e9dcbc', '#8a6a42', 3);
  txt('TIDE CHART', 796, 92, 14, '#5a4630');
  line(746, 104, 846, 104, '#b39b6a', 2);
  ['moon', 'wave', 'star'].forEach((s, i) => {
    circ(762 + i * 34, 132, 15, '#fff8e2', '#b39b6a', 2);
    drawSymbol(s, 762 + i * 34, 132, 9, '#33566b');
    if (i < 2) txt('›', 779 + i * 34, 132, 18, '#8a6a42');
  });
  txt('when the light', 796, 164, 12.5, '#6b5636', 'center', 400, 'Georgia,serif');
  txt('goes out…', 796, 181, 12.5, '#6b5636', 'center', 400, 'Georgia,serif');
}
function drawDesk(t) {
  // desk with teapot (silver key), oil lamp, locked drawer
  box(448, 292, 220, 16, '#6e4a2c', '#402a14', 2);
  box(458, 308, 16, 74, '#54381f'); box(642, 308, 16, 74, '#54381f');
  // drawer front
  const dy = S.drawerOpen ? 330 : 312;
  box(486, dy, 140, 44, S.drawerOpen ? '#7a5636' : '#5f4126', '#33200e', 2);
  if (S.drawerOpen) { box(492, dy + 5, 128, 15, '#2c1c10'); if (!has('driver')) line(516, dy + 12, 566, dy + 12, '#d9b23a', 5); }
  circ(556, dy + 26, 6, '#d9a441', '#8a6414', 2);
  if (!S.drawerOpen) drawPadlock(556, dy + 12, 0.62, false, '#d9c9a0');
  txt(S.drawerOpen ? 'drawer open' : 'locked drawer', 556, 386, 12, 'rgba(240,225,190,0.75)', 'center', 400);
  // teapot
  ctx.fillStyle = '#2b7fb8'; ctx.beginPath(); ctx.ellipse(500, 272, 30, 21, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#1c5a86'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(472, 268); ctx.quadraticCurveTo(450, 258, 448, 246); ctx.lineTo(460, 244); ctx.quadraticCurveTo(466, 256, 478, 260); ctx.closePath(); ctx.fillStyle = '#2b7fb8'; ctx.fill();
  ctx.beginPath(); ctx.arc(532, 270, 13, -1.2, 1.2); ctx.strokeStyle = '#1c5a86'; ctx.lineWidth = 5; ctx.stroke();
  circ(500, 250, 7, '#d9a441', '#8a6414', 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.5;
  for (const dx of [-8, 6]) { ctx.beginPath(); ctx.moveTo(500 + dx, 238); ctx.quadraticCurveTo(494 + dx, 226, 502 + dx, 216 - Math.sin(t * 3 + dx) * 3); ctx.stroke(); }
  // mug + papers
  box(548, 274, 24, 19, '#b03a3a', '#6e1f1f'); ctx.beginPath(); ctx.arc(576, 283, 7, -1.2, 1.2); ctx.strokeStyle = '#6e1f1f'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.save(); ctx.translate(592, 286); ctx.rotate(-0.06); box(-26, -6, 52, 12, '#efe4c4', '#b39b6a'); ctx.restore();
  // oil lamp
  box(616, 282, 30, 11, '#8a6414', '#5a400c');
  ctx.fillStyle = `rgba(255,${190 + Math.sin(t * 11) * 25},80,0.95)`;
  ctx.beginPath(); ctx.ellipse(631, 264, 7, 13 + Math.sin(t * 13) * 2, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(240,230,200,0.8)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(620, 282); ctx.quadraticCurveTo(618, 252, 631, 244); ctx.quadraticCurveTo(644, 252, 642, 282); ctx.stroke();
}
function drawSafe() {
  // floor safe with a three-symbol dial
  box(692, 248, 122, 134, '#2e3d4a', '#141f28', 3);
  box(702, 258, 102, 114, S.safeOpen ? '#10181f' : '#3a4d5e', '#141f28', 2);
  if (S.safeOpen) {
    if (!has('keeper')) drawKey(753, 316, 1.5, '#ffd76a');
    txt('SAFE OPEN', 753, 282, 13, '#7ee2a0');
  } else {
    circ(753, 306, 34, '#22303c', '#c8ccd4', 3);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line(753 + Math.cos(a) * 27, 306 + Math.sin(a) * 27, 753 + Math.cos(a) * 32, 306 + Math.sin(a) * 32, '#8fa8ba', 2.5); }
    S.dials.forEach((d, i) => drawSymbol(SYMS[d], 729 + i * 24, 306, 8, '#ffe9a8'));
    circ(753, 306, 4, '#c8ccd4');
    txt('SYMBOL DIAL', 753, 356, 11.5, '#a9c2d4');
  }
  box(692, 248, 122, 16, '#22303c'); txt('KEEPER’S SAFE', 753, 257, 11, '#d7e6f0');
}
function drawVent() {
  box(838, 286, 96, 82, '#3d4a54', '#1e282f', 3);
  if (S.ventOpen) {
    box(846, 294, 80, 66, '#0d141a');
    if (!has('iron')) drawKey(886, 328, 1.4, '#d7dde6');
    txt('vent open', 886, 380, 12, 'rgba(240,225,190,0.75)', 'center', 400);
  } else {
    for (let i = 0; i < 5; i++) box(848, 298 + i * 13, 76, 7, '#141f28');
    for (const [x, y] of [[846, 294], [926, 294], [846, 360], [926, 360]]) { circ(x, y, 5, '#c8ccd4', '#5a6672', 1.5); line(x - 3.5, y, x + 3.5, y, '#3d4a54', 2); }
    txt('screwed vent', 886, 380, 12, 'rgba(240,225,190,0.75)', 'center', 400);
  }
}
function drawDoor(now) {
  const open = S.won > 0;
  // frame + dawn beyond
  box(956, 54, 232, 378, '#3d2a14');
  if (open) {
    const g = ctx.createLinearGradient(0, 62, 0, 432); g.addColorStop(0, '#ffe3a3'); g.addColorStop(0.55, '#ffb37a'); g.addColorStop(1, '#5e8fa8');
    ctx.fillStyle = g; ctx.fillRect(966, 62, 212, 370);
    circ(1072, 210, 46, '#fff6d8'); circ(1072, 210, 70, 'rgba(255,240,200,0.35)');
    ctx.fillStyle = '#2b5a6e'; ctx.beginPath(); ctx.moveTo(966, 432); ctx.lineTo(966, 356); ctx.quadraticCurveTo(1072, 326, 1178, 360); ctx.lineTo(1178, 432); ctx.closePath(); ctx.fill();
    // door swung inward (left slab in perspective)
    ctx.fillStyle = '#5f4126'; ctx.beginPath(); ctx.moveTo(966, 62); ctx.lineTo(1032, 92); ctx.lineTo(1032, 402); ctx.lineTo(966, 432); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#33200e'; ctx.lineWidth = 3; ctx.stroke();
  } else {
    const sh = S.shake && now - S.shake < 350 ? Math.sin((now - S.shake) / 28) * 3 : 0;
    ctx.save(); ctx.translate(sh, 0);
    const g = ctx.createLinearGradient(966, 0, 1178, 0); g.addColorStop(0, '#6b4a2a'); g.addColorStop(0.5, '#7d5834'); g.addColorStop(1, '#5a3d22');
    ctx.fillStyle = g; ctx.fillRect(966, 62, 212, 370);
    for (let i = 1; i < 5; i++) line(966 + i * 42.4, 62, 966 + i * 42.4, 432, 'rgba(0,0,0,0.3)', 3);
    box(966, 108, 212, 20, '#4a3220'); box(966, 330, 212, 20, '#4a3220');
    for (const y of [118, 340]) for (let i = 0; i < 5; i++) circ(988 + i * 42, y, 4, '#2c1c10');
    // porthole
    circ(1072, 168, 34, '#0d2c44', '#8a6414', 7);
    star(1056, 156, 8, '#ffe9a8'); star(1090, 180, 6, '#ffe9a8'); circ(1092, 150, 7, '#f4ead0');
    // chain across the door + padlock
    if (!S.chain) {
      ctx.strokeStyle = '#9aa4b2'; ctx.lineWidth = 7; ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.moveTo(962, 238); ctx.quadraticCurveTo(1072, 262, 1182, 238); ctx.stroke(); ctx.setLineDash([]);
      drawPadlock(1072, 252, 1.25, false);
    } else {
      ctx.strokeStyle = 'rgba(154,164,178,0.75)'; ctx.lineWidth = 6; ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.moveTo(962, 238); ctx.quadraticCurveTo(990, 330, 978, 420); ctx.stroke(); ctx.setLineDash([]);
      drawPadlock(1072, 252, 1.1, true);
    }
    lockTag(1072, 292, '1 · CHAIN', S.chain);
    // deadbolt
    box(1132, 368, 38, 52, '#2e3d4a', '#141f28', 2);
    circ(1151, 388, 11, S.deadbolt ? '#2e5d43' : '#141f28', S.deadbolt ? '#7ee2a0' : '#d9a441', 3);
    line(1151, 382, 1151, 394, S.deadbolt ? '#7ee2a0' : '#d9a441', 4);
    lockTag(1102, 394, '3 · DEADBOLT', S.deadbolt);
    ctx.restore();
  }
  // keypad panel beside the door
  box(1196, 176, 72, 148, '#22303c', '#0d161e', 3);
  box(1204, 184, 56, 26, S.keypad ? '#123d28' : '#3d1420', '#0d161e');
  txt(S.keypad ? 'OPEN' : (S.code || '···'), 1232, 198, 16, S.keypad ? '#7ee2a0' : '#ff9d9d', 'center', 700, 'monospace');
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    box(1206 + c * 18, 218 + r * 22, 15, 18, '#3a4d5e', '#141f28', 1.5);
    txt(String(r * 3 + c + 1), 1213.5 + c * 18, 228 + r * 22, 11, '#d7e6f0', 'center', 700, 'monospace');
  }
  circ(1232, 296, 5, S.keypad ? '#3fe07a' : '#e04a4a');
  lockTag(1216, 338, '2 · KEYPAD', S.keypad);
}
function lockTag(x, y, label, open) {
  const w = label.length * 8.4 + 26;
  box(x - w / 2, y - 12, w, 24, open ? 'rgba(24,70,44,0.92)' : 'rgba(16,24,34,0.92)', open ? '#3fe07a' : '#e0a44a', 2);
  circ(x - w / 2 + 13, y, 5, open ? '#3fe07a' : '#e04a4a');
  txt(label, x + 8, y + 0.5, 12.5, open ? '#a9f0c2' : '#f0d9a8', 'center', 700, 'monospace');
}
const ITEMS = {
  silver: ['Silver key', '#d7dde6'], driver: ['Screwdriver', '#d9b23a'], note: ['Keeper’s note', '#efe4c4'],
  iron: ['Iron key', '#9aa4b2'], keeper: ['Keeper’s key', '#ffd76a'],
};
function objective() {
  if (S.won) return 'You are out. The light is yours again.';
  if (S.chain && S.keypad && S.deadbolt) return 'All three locks are open — click the door!';
  if (!has('silver')) return 'Search the room for a way into the desk.';
  if (!S.drawerOpen) return 'The silver key fits something in this room…';
  if (!has('iron') && !S.ventOpen) return 'Read the note. Count what the room shows you.';
  if (!S.chain && has('iron')) return 'The iron key belongs to the chain.';
  if (!S.keypad) return 'Books, stars, stripes — the keypad code is in plain sight.';
  if (!S.deadbolt) return 'The deadbolt wants the keeper’s key. Check the safe.';
  return 'Release the remaining locks.';
}
function drawHUD(now) {
  box(-4, -4, W + 8, 48, '#101c28', '#2b4356', 2);
  txt('THE KEEPER’S LAST WATCH', 18, 22, 19, '#f0d9a8', 'left');
  txt('escape the lighthouse cabin', 18, 38, 11, '#8fa8ba', 'left', 400, 'Georgia,serif');
  const locks = [S.chain, S.keypad, S.deadbolt].filter(Boolean).length;
  box(408, 8, 464, 30, 'rgba(255,255,255,0.06)', 'rgba(217,164,65,0.55)', 1.5);
  txt(`LOCKS ${locks}/3   ·   ${objective()}`, 640, 24, 14.5, '#f4ead0');
  const secs = Math.floor(((S.won || now) - S.start) / 1000);
  txt(`${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')} · ${S.moves} moves`, 1082, 17, 14, '#a9c2d4', 'center', 700, 'monospace');
  box(1178, 6, 88, 32, '#2b4356', '#d9a441', 2); txt('HINT  (H)', 1222, 23, 14, '#ffe9a8', 'center', 700, 'monospace');
  // message strip (hidden under a close-up panel)
  if (!S.overlay && !S.won) { box(150, 396, 700, 30, 'rgba(10,18,28,0.88)', 'rgba(217,164,65,0.6)', 1.5);
  txt(S.msg, 500, 412, 14.5, '#f4ead0'); }
  drawInventory(now);
  if (S.hover && !S.overlay && !S.won) {
    const label = S.hover.label;
    const w = label.length * 8 + 24;
    box(Math.min(Math.max(S.hover.x + S.hover.w / 2 - w / 2, 6), W - w - 6), 362, w, 26, 'rgba(16,28,40,0.94)', '#d9a441', 2);
    txt(label, Math.min(Math.max(S.hover.x + S.hover.w / 2, w / 2 + 6), W - w / 2 - 6), 376, 14, '#ffe9a8');
    rr(S.hover.x, S.hover.y, S.hover.w, S.hover.h, 10); ctx.strokeStyle = 'rgba(255,217,106,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
  }
}
function drawInventory(now) {
  box(-4, 430, W + 8, 54, '#101c28', '#2b4356', 2);
  txt('INVENTORY', 18, 456, 14, '#d9a441', 'left', 700, 'monospace');
  const slots = ['silver', 'driver', 'note', 'iron', 'keeper'];
  slots.forEach((id, i) => {
    const x = 140 + i * 168, owned = has(id);
    const fresh = S.flash === id && now - S.flashT < 1400;
    box(x, 437, 156, 40, owned ? (fresh ? '#3d3418' : '#1d2f3f') : 'rgba(255,255,255,0.03)', owned ? (fresh ? '#ffd76a' : '#d9a441') : 'rgba(255,255,255,0.14)', fresh ? 3 : 1.5);
    if (!owned) { txt('· · ·', x + 78, 458, 15, 'rgba(255,255,255,0.25)'); return; }
    if (id === 'driver') { line(x + 18, 458, x + 44, 458, '#c8ccd4', 5); box(x + 42, 451, 22, 14, '#d9822b', '#8a4d14'); }
    else if (id === 'note') { box(x + 26, 444, 30, 28, '#efe4c4', '#b39b6a'); line(x + 31, 452, x + 51, 452, '#8a6a42', 2); line(x + 31, 459, x + 51, 459, '#8a6a42', 2); line(x + 31, 466, x + 44, 466, '#8a6a42', 2); }
    else drawKey(x + 42, 458, 1.05, ITEMS[id][1]);
    txt(ITEMS[id][0], x + 72, 458, 13.5, '#f4ead0', 'left');
  });
  txt('Tab + Enter works too', 1150, 456, 12, '#8fa8ba', 'center', 400);
}
function panel(x, y, w, h, title) {
  ctx.fillStyle = 'rgba(5,10,18,0.62)'; ctx.fillRect(0, 44, W, 386);
  box(x, y, w, h, '#16242f', '#d9a441', 3);
  txt(title, x + w / 2, y + 28, 21, '#ffe9a8');
  box(x + w - 44, y + 10, 34, 30, '#2b4356', '#d9a441', 2); txt('✕', x + w - 27, y + 26, 16, '#ffe9a8');
}
function drawOverlay(now) {
  if (S.overlay === 'note') {
    panel(340, 78, 600, 322, 'THE KEEPER’S NOTE');
    box(382, 122, 516, 196, '#efe4c4', '#b39b6a', 2);
    txt('“If the storm door locks you in,', 640, 152, 20, '#4a3820', 'center', 400, 'Georgia,serif');
    txt('count what the room already shows you:', 640, 182, 20, '#4a3820', 'center', 400, 'Georgia,serif');
    const rows = [['the books on my shelf', '7 big spines'], ['the bright stars in the window', '4'], ['the red stripes on my painting', '2']];
    rows.forEach(([a, b], i) => { txt(a, 430, 222 + i * 34, 18, '#4a3820', 'left', 400, 'Georgia,serif'); txt('— ' + b, 800, 222 + i * 34, 18, '#8a3b2b', 'left'); });
    txt('That order opens the keypad. The safe follows the tide chart.', 640, 342, 16.5, '#d7e6f0', 'center', 400, 'Georgia,serif');
    txt('click ✕ or press Esc', 640, 374, 13, '#8fa8ba', 'center', 400);
  } else if (S.overlay === 'keypad') {
    panel(400, 66, 480, 346, 'DOOR KEYPAD');
    box(500, 108, 280, 54, S.keypad ? '#123d28' : '#2a1420', '#d9a441', 2);
    txt(S.keypad ? 'OPEN ✓' : (S.code.padEnd(3, '·').split('').join(' ')), 640, 136, 34, S.keypad ? '#7ee2a0' : '#ffb3b3', 'center', 700, 'monospace');
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const d = String(r * 3 + c + 1), x = 528 + c * 82, y = 178 + r * 58;
      box(x, y, 66, 46, '#2b4356', '#5a7a94', 2); txt(d, x + 33, y + 24, 24, '#f4ead0', 'center', 700, 'monospace');
    }
    box(528, 352, 66, 40, '#4a2b2b', '#a65a5a', 2); txt('⌫', 561, 373, 20, '#ffb3b3');
    box(610, 352, 66, 40, '#2b4356', '#5a7a94', 2); txt('0', 643, 373, 22, '#f4ead0', 'center', 700, 'monospace');
    box(692, 352, 66, 40, '#2e5d43', '#7ee2a0', 2); txt('⏎', 725, 373, 20, '#a9f0c2');
    if (has('note')) txt('note: books · stars · stripes', 640, 403, 14, '#a9c2d4', 'center', 400, 'Georgia,serif');
  } else if (S.overlay === 'safe') {
    panel(330, 66, 620, 346, 'KEEPER’S SAFE — SYMBOL DIAL');
    txt('Click a dial to turn it. The tide chart remembers the order.', 640, 112, 15.5, '#a9c2d4', 'center', 400, 'Georgia,serif');
    S.dials.forEach((d, i) => {
      const x = 470 + i * 170;
      circ(x, 216, 66, '#22303c', '#c8ccd4', 4);
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; line(x + Math.cos(a) * 54, 216 + Math.sin(a) * 54, x + Math.cos(a) * 62, 216 + Math.sin(a) * 62, '#8fa8ba', 3); }
      drawSymbol(SYMS[d], x, 216, 34, '#ffe9a8');
      txt(SYMS[d].toUpperCase(), x, 306, 15, '#d7e6f0', 'center', 700, 'monospace');
      txt('▲ click to turn', x, 148, 12.5, '#8fa8ba', 'center', 400);
    });
    box(540, 340, 200, 48, S.safeOpen ? '#2e5d43' : '#8a6414', '#ffd76a', 2);
    txt(S.safeOpen ? 'SAFE OPEN ✓' : 'TRY THE HANDLE', 640, 365, 17, '#fff3cf', 'center', 700, 'monospace');
  } else if (S.won) {
    panel(170, 96, 620, 268, 'YOU ESCAPED BEFORE DAWN');
    const secs = Math.floor((S.won - S.start) / 1000);
    txt('The storm door swings wide. Gulls, salt air, first light —', 480, 168, 18, '#f4ead0', 'center', 400, 'Georgia,serif');
    txt('and the lamp is still burning behind you.', 480, 196, 18, '#f4ead0', 'center', 400, 'Georgia,serif');
    txt(`Time ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}   ·   ${S.moves} moves   ·   ${S.hints} hints`, 480, 242, 19, '#ffe9a8', 'center', 700, 'monospace');
    txt(secs < 240 && S.hints === 0 ? '★ ★ ★  A keeper’s escape — no hints, under four minutes.' : secs < 420 ? '★ ★ ☆  A fine watch, keeper.' : '★ ☆ ☆  Out is out. The sea forgives.', 480, 280, 16, '#a9f0c2');
    box(370, 306, 220, 44, '#2e5d43', '#7ee2a0', 2); txt('PLAY AGAIN', 480, 329, 17, '#eafff0', 'center', 700, 'monospace');
  }
}
// ---- interaction ----
const SPOTS = [
  { id: 'window', x: 38, y: 66, w: 196, h: 252, label: 'Window — count the bright stars' },
  { id: 'shelf', x: 262, y: 84, w: 168, h: 252, label: 'Bookshelf — seven big books' },
  { id: 'clock', x: 444, y: 74, w: 96, h: 96, label: 'Clock — stopped at 11:58' },
  { id: 'painting', x: 560, y: 70, w: 150, h: 122, label: 'Painting — two red stripes' },
  { id: 'chart', x: 732, y: 74, w: 128, h: 128, label: 'Tide chart — moon, wave, star' },
  { id: 'teapot', x: 444, y: 232, w: 104, h: 62, label: 'Teapot' },
  { id: 'drawer', x: 482, y: 308, w: 148, h: 72, label: 'Desk drawer' },
  { id: 'safe', x: 692, y: 248, w: 122, h: 134, label: 'Keeper’s safe — symbol dial' },
  { id: 'vent', x: 838, y: 286, w: 96, h: 82, label: 'Screwed vent' },
  { id: 'chain', x: 966, y: 220, w: 212, h: 84, label: 'Lock 1 — iron chain' },
  { id: 'keypad', x: 1196, y: 176, w: 72, h: 148, label: 'Lock 2 — keypad' },
  { id: 'deadbolt', x: 1124, y: 360, w: 54, h: 68, label: 'Lock 3 — deadbolt' },
  { id: 'door', x: 966, y: 62, w: 212, h: 158, label: 'Storm door' },
];
function deny(m) { say(m); sfx('deny'); S.shake = performance.now(); }
function act(id) {
  if (S.won) return;
  S.moves++;
  if (id === 'window') say('Four bright stars over the sea. The rest are just weather.');
  else if (id === 'shelf') say('Seven big books, logbooks all. A keeper counts his years in spines.');
  else if (id === 'clock') say('Stopped at 11:58. Two minutes to dawn — or it would be, if it ticked.');
  else if (id === 'painting') say('Your lighthouse, painted true: two red stripes on the tower.');
  else if (id === 'chart') say('Tide chart: moon, then wave, then star — “when the light goes out…”');
  else if (id === 'teapot') {
    if (has('silver')) say('Cold tea. The silver key was the best of it.');
    else give('silver', 'Under the teapot lid: a silver key. Keepers hide things in plain sight.');
  } else if (id === 'drawer') {
    if (S.drawerOpen) { if (has('note')) S.overlay = 'note'; else say('The drawer is empty now.'); }
    else if (has('silver')) {
      S.drawerOpen = true; sfx('unlock');
      give('driver', 'The silver key turns. Inside: a screwdriver — and your own note.');
      if (!has('note')) S.inv.push('note');
      setTimeout(() => { S.overlay = 'note'; }, 650);
    } else deny('Locked. A small silver keyhole — something silver must open it.');
  } else if (id === 'vent') {
    if (S.ventOpen) { if (!has('iron')) give('iron', 'Behind the vent: the iron key to the chain.'); else say('Dust and old screws. Nothing else.'); }
    else if (has('driver')) { S.ventOpen = true; sfx('open'); give('iron', 'Four screws out. Behind the vent glints the iron key!'); }
    else deny('Screwed shut with four flat screws. You need a screwdriver.');
  } else if (id === 'safe') {
    if (S.safeOpen && !has('keeper')) give('keeper', 'Inside the safe: the keeper’s key, heavy and warm.');
    else S.overlay = 'safe';
  } else if (id === 'chain') {
    if (S.chain) say('The chain hangs loose. One lock down.');
    else if (has('iron')) { S.chain = true; sfx('unlock'); say('The iron key grinds, then gives. LOCK 1 OPEN — the chain falls.'); }
    else deny('A heavy chain and padlock. The key is iron, and it is in this room.');
  } else if (id === 'keypad') { S.overlay = 'keypad'; sfx('click'); }
  else if (id === 'deadbolt') {
    if (S.deadbolt) say('The deadbolt is thrown back. Almost there.');
    else if (has('keeper')) { S.deadbolt = true; sfx('unlock'); say('The keeper’s key turns like it was made for your hand. LOCK 3 OPEN.'); }
    else deny('The keeper’s deadbolt. Only the keeper’s key opens it — where would you keep it?');
  } else if (id === 'door') {
    if (S.chain && S.keypad && S.deadbolt) { S.won = performance.now(); sfx('win'); say('Dawn. Salt air. You are out, keeper.'); }
    else deny(`The door holds: ${[!S.chain && 'chain', !S.keypad && 'keypad', !S.deadbolt && 'deadbolt'].filter(Boolean).join(', ')} still locked.`);
  }
}
function hint() {
  S.hints++;
  const steps = [
    [!has('silver'), 'Hint: keepers hide keys where tea is made. Check the teapot.'],
    [!S.drawerOpen, 'Hint: the silver key fits the desk drawer.'],
    [!has('iron') && !S.ventOpen, 'Hint: the screwdriver opens the vent, low on the right wall.'],
    [!S.chain, 'Hint: use the iron key on the chain across the door.'],
    [!S.keypad, 'Hint: count books (7), bright stars (4), red stripes (2) — in that order.'],
    [!S.safeOpen, 'Hint: the safe dial follows the tide chart: moon, wave, star.'],
    [!has('keeper'), 'Hint: take the keeper’s key from the open safe.'],
    [!S.deadbolt, 'Hint: the keeper’s key throws the deadbolt, low on the door.'],
    [true, 'Hint: all locks open — click the door and walk into dawn.'],
  ];
  say(steps.find(([c]) => c)[1]); sfx('click');
}
function keypadPress(d) {
  if (S.keypad) return;
  if (d === 'back') S.code = S.code.slice(0, -1);
  else if (d === 'enter' || S.code.length === 3) { /* handled below */ }
  else if (S.code.length < 3) S.code += d;
  sfx('click');
  if (S.code.length === 3) {
    if (S.code === '742') { S.keypad = true; sfx('unlock'); say('7 books, 4 stars, 2 stripes. LOCK 2 OPEN — the keypad glows green.'); setTimeout(() => { S.overlay = null; }, 900); }
    else { deny(`“${S.code}” — a flat buzz. Count the room again: books, stars, stripes.`); S.code = ''; }
  }
}
function overlayClick(x, y) {
  const panels = { note: [340, 78, 600, 322], keypad: [400, 66, 480, 346], safe: [330, 66, 620, 346] };
  if (S.won) { if (x > 370 && x < 590 && y > 306 && y < 350) location.reload(); return; }
  const p = panels[S.overlay]; if (!p) return;
  if (x > p[0] + p[2] - 48 && x < p[0] + p[2] - 6 && y > p[1] + 6 && y < p[1] + 44) { S.overlay = null; sfx('click'); return; }
  if (S.overlay === 'keypad') {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
      if (x > 528 + c * 82 && x < 594 + c * 82 && y > 178 + r * 58 && y < 224 + r * 58) return keypadPress(String(r * 3 + c + 1));
    if (x > 528 && x < 594 && y > 352 && y < 392) return keypadPress('back');
    if (x > 610 && x < 676 && y > 352 && y < 392) return keypadPress('0');
  } else if (S.overlay === 'safe') {
    S.dials.forEach((d, i) => { const cx = 470 + i * 170; if (Math.hypot(x - cx, y - 216) < 70) { S.dials[i] = (d + 1) % 5; sfx('click'); } });
    if (x > 540 && x < 740 && y > 340 && y < 388 && !S.safeOpen) {
      S.moves++;
      if (S.dials.join() === '1,2,3') { S.safeOpen = true; sfx('unlock'); give('keeper', 'Moon, wave, star — the safe sighs open. The keeper’s key!'); setTimeout(() => { S.overlay = null; }, 1100); }
      else deny('The handle refuses. The tide chart knows the order.');
    }
  }
}
function toGame(e) { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) * devicePixelRatio - ox) / scale, ((e.clientY - r.top) * devicePixelRatio - oy) / scale]; }
cv.addEventListener('pointermove', (e) => {
  const [x, y] = toGame(e);
  S.hover = S.overlay || S.won ? null : SPOTS.find((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) || null;
});
cv.addEventListener('pointerdown', (e) => {
  const [x, y] = toGame(e);
  if (x > 1178 && x < 1266 && y > 6 && y < 38 && !S.won) return hint();
  if (S.overlay || S.won) return overlayClick(x, y);
  // inventory: click the note to read it
  const ni = S.inv.indexOf('note');
  if (y > 430 && ni >= 0 && x > 140 + 2 * 168 && x < 140 + 2 * 168 + 156) { S.overlay = 'note'; return; }
  const s = SPOTS.find((sp) => x >= sp.x && x <= sp.x + sp.w && y >= sp.y && y <= sp.y + sp.h);
  if (s) act(s.id);
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { S.overlay = null; return; }
  if (S.overlay === 'keypad' && /^[0-9]$/.test(e.key)) return keypadPress(e.key);
  if (S.overlay === 'keypad' && e.key === 'Backspace') return keypadPress('back');
  if (e.key === 'h' || e.key === 'H') return hint();
  if (e.key === 'Tab') {
    e.preventDefault();
    S.focus = (S.focus + (e.shiftKey ? SPOTS.length - 1 : 1)) % SPOTS.length;
    S.hover = SPOTS[S.focus]; say(S.hover.label);
  }
  if ((e.key === 'Enter' || e.key === ' ') && S.focus >= 0 && !S.overlay) { e.preventDefault(); act(SPOTS[S.focus].id); }
});

// ---- screenshot states (?shot=1..4): real renders of staged play ----
const shot = new URLSearchParams(location.search).get('shot');
if (shot === '1') { // mid-game room: every brief element in one frame
  S.inv = ['silver', 'driver', 'note']; S.drawerOpen = true; S.moves = 9; S.start = performance.now() - 96000;
  say('The note says: count what the room shows you. Books, stars, stripes…');
} else if (shot === '2') { // keypad close-up, two digits in
  S.inv = ['silver', 'driver', 'note', 'iron']; S.drawerOpen = true; S.ventOpen = true; S.chain = true;
  S.code = '74'; S.overlay = 'keypad'; S.moves = 14; S.start = performance.now() - 141000;
  say('7 books, 4 stars… one more count.');
} else if (shot === '3') { // safe dial close-up
  S.inv = ['silver', 'driver', 'note', 'iron']; S.drawerOpen = true; S.ventOpen = true; S.chain = true; S.keypad = true;
  S.dials = [1, 2, 0]; S.overlay = 'safe'; S.moves = 18; S.start = performance.now() - 183000;
  say('Moon, wave… the tide chart ends with a star.');
} else if (shot === '4') { // dawn escape
  S.inv = ['silver', 'driver', 'note', 'iron', 'keeper'];
  S.drawerOpen = S.ventOpen = S.safeOpen = S.chain = S.keypad = S.deadbolt = true;
  S.moves = 21; S.start = performance.now() - 214000; S.won = performance.now();
  say('Dawn. Salt air. You are out, keeper.');
}
function frame(now) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  drawRoom(now); drawHUD(now); drawOverlay(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
