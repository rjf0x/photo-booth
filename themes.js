'use strict';

// The booth's designs. Each one has page colours (see style.css) and draws its
// own print. BOOTH_TITLE, FRAME_COLOR and INK are defined in app.js.

const two = (n) => String(n).padStart(2, '0');

function text(ctx, value, x, y, font, color, maxWidth) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y, maxWidth);
}

// ---------- Cute ----------
function sticker(ctx, x, y, size, color, path) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = color;
  ctx.beginPath();
  path(ctx);
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

// Shapes are drawn inside a 100 x 100 box centred on 0,0.
const heart = (c) => {
  c.moveTo(0, 42);
  c.bezierCurveTo(-75, -5, -35, -62, 0, -22);
  c.bezierCurveTo(35, -62, 75, -5, 0, 42);
};
const sparkle = (c) => {
  c.moveTo(0, -50);
  c.quadraticCurveTo(8, -8, 50, 0);
  c.quadraticCurveTo(8, 8, 0, 50);
  c.quadraticCurveTo(-8, 8, -50, 0);
  c.quadraticCurveTo(-8, -8, 0, -50);
};
// The Posey Booth mark: same shapes as brand/mark.svg, with a white sticker edge
function brandMark(ctx, x, y, size) {
  const disc = (cx, cy, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.translate(-50, -52.5);
  const petals = [0, 1, 2, 3, 4].map((i) => {
    const a = ((i * 72 - 90) * Math.PI) / 180;
    return [50 + 26 * Math.cos(a), 52.5 + 26 * Math.sin(a)];
  });
  petals.forEach(([px, py]) => disc(px, py, 28, '#fff'));
  petals.forEach(([px, py]) => disc(px, py, 22, '#be185d'));
  disc(50, 52.5, 19, '#fff');
  disc(50, 52.5, 13, '#4a2138');
  disc(54.5, 48, 4.5, '#fde68a');
  ctx.restore();
}

function drawCute(ctx, { W, H, layout, slots, photos, date }) {
  const { rows, h, pad, gap, footer } = layout;

  ctx.fillStyle = FRAME_COLOR;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.6)';
  for (let y = 12; y < H; y += 36) {
    for (let x = 12; x < W; x += 36) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  slots.forEach(({ x, y, w, h: height }, i) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - 6, y - 6, w + 12, height + 12);
    ctx.drawImage(photos[i], x, y, w, height);
  });

  // Doodles sit on corners and edges so they stay clear of faces
  const s = Math.min(W * 0.1, pad * 2); // keep corner stickers inside the margin
  const middle = H - footer / 2;
  sticker(ctx, pad + 8, pad + 8, s, '#fb7185', heart);
  sticker(ctx, W - pad - 4, pad + h * 0.92, s * 0.8, '#fbbf24', sparkle);
  if (rows > 2) sticker(ctx, pad, pad + 2 * (h + gap) - gap / 2, s * 0.9, '#7dd3fc', sparkle);
  if (rows > 3) sticker(ctx, W - pad, pad + 3 * (h + gap) - gap / 2, s * 0.8, '#fb7185', heart);
  brandMark(ctx, pad + s * 0.6, middle, s);
  sticker(ctx, W - pad - s * 0.6, middle, s, '#f472b6', heart);

  const day = `${date.getFullYear()}.${two(date.getMonth() + 1)}.${two(date.getDate())}`;
  text(ctx, BOOTH_TITLE, W / 2, middle - footer * 0.13, `600 ${W * 0.065}px Fredoka, Nunito, sans-serif`, INK, W * 0.62);
  text(ctx, day, W / 2, middle + footer * 0.23, `500 ${W * 0.037}px Fredoka, Nunito, sans-serif`, INK);
}

// ---------- Film ----------
function drawFilm(ctx, { W, H, layout, slots, photos, date }) {
  const { pad, gap, footer } = layout;
  ctx.fillStyle = '#14100d';
  ctx.fillRect(0, 0, W, H);

  // Sprocket holes down both edges
  ctx.fillStyle = '#f5e9d8';
  for (let y = pad * 0.4; y < H - pad * 0.6; y += pad * 1.05) {
    for (const x of [pad * 0.25, W - pad * 0.7]) ctx.fillRect(x, y, pad * 0.45, pad * 0.6);
  }

  slots.forEach(({ x, y, w, h }, i) => {
    ctx.drawImage(photos[i], x, y, w, h);

    // Orange date stamp, like an old compact camera
    ctx.save();
    ctx.shadowColor = '#ff3d00';
    ctx.shadowBlur = 8;
    ctx.font = `700 ${w * 0.05}px "Courier Prime", monospace`;
    ctx.fillStyle = '#ff9a1f';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    const stamp = `'${two(date.getFullYear() % 100)} ${two(date.getMonth() + 1)} ${two(date.getDate())}`;
    ctx.fillText(stamp, x + w - w * 0.04, y + h - w * 0.04);
    ctx.restore();

    // Frame number in the space under each shot
    const space = gap || 28;
    text(ctx, `▸ ${i + 1}A`, x + w * 0.2, y + h + space / 2, `700 ${space * 0.65}px "Courier Prime", monospace`, '#ffb020');
  });

  const middle = H - footer / 2;
  text(ctx, BOOTH_TITLE.toUpperCase(), W / 2, middle - footer * 0.06, `400 ${W * 0.062}px "Special Elite", monospace`, '#f5e9d8', W * 0.75);
  text(ctx, 'SAFETY FILM · ISO 400', W / 2, middle + footer * 0.24, `400 ${W * 0.031}px "Courier Prime", monospace`, '#ffb020', W * 0.75);
}

// ---------- Magazine ----------
function drawMagazine(ctx, { W, H, layout, slots, photos, date }) {
  const { pad, footer } = layout;
  const width = W - pad * 2;
  ctx.fillStyle = '#fbfaf6';
  ctx.fillRect(0, 0, W, H);

  // Masthead: as large as fits across the page
  const title = BOOTH_TITLE.toUpperCase();
  const family = '"Libre Bodoni", Georgia, serif';
  ctx.font = `700 100px ${family}`;
  const size = Math.min(footer * 0.42, (100 * width) / ctx.measureText(title).width);
  text(ctx, title, W / 2, footer * 0.36, `700 ${size}px ${family}`, '#111', width);

  ctx.fillStyle = '#c8102e';
  ctx.fillRect(pad, footer * 0.62, width, 4);
  const month = date.toLocaleString('en', { month: 'long' }).toUpperCase();
  const line = `${month} ${date.getDate()}, ${date.getFullYear()}  ·  THE PORTRAIT ISSUE`;
  text(ctx, line, W / 2, footer * 0.8, `600 ${W * 0.026}px "Public Sans", sans-serif`, '#111', width);

  slots.forEach(({ x, y, w, h }, i) => ctx.drawImage(photos[i], x, y, w, h));
}

// ---------- Neon ----------
function drawNeon(ctx, { W, H, layout, slots, photos, date }) {
  const { pad, footer } = layout;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#12082e');
  sky.addColorStop(0.75, '#2a0f55');
  sky.addColorStop(1, '#4a1268');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Perspective floor grid behind the title
  const horizon = H - footer * 0.62;
  ctx.strokeStyle = 'rgba(62,230,255,.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = -8; i <= 8; i++) {
    ctx.moveTo(W / 2 + i * W * 0.04, horizon);
    ctx.lineTo(W / 2 + i * W * 0.16, H);
  }
  for (let step = 0, y = horizon; y < H; step += 5, y += 8 + step) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  slots.forEach(({ x, y, w, h }, i) => {
    const color = i % 2 ? '#3ee6ff' : '#ff4fd8';
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    ctx.fillStyle = color;
    ctx.fillRect(x - 5, y - 5, w + 10, h + 10);
    ctx.restore();
    ctx.drawImage(photos[i], x, y, w, h);
  });

  // Twinkles in the margins
  const s = Math.min(pad * 0.9, 36);
  ctx.fillStyle = '#fff';
  [[0.5, 0.06], [0.5, 0.38], [0.5, 0.71]].forEach(([fx, fy], i) => {
    ctx.save();
    ctx.translate(i % 2 ? W - pad * fx : pad * fx, H * fy + pad);
    ctx.scale(s / 100, s / 100);
    ctx.beginPath();
    sparkle(ctx);
    ctx.fill();
    ctx.restore();
  });

  const middle = H - footer / 2;
  const day = `${two(date.getDate())} // ${two(date.getMonth() + 1)} // ${date.getFullYear()}`;
  ctx.save();
  ctx.shadowColor = '#ff4fd8';
  ctx.shadowBlur = 22;
  text(ctx, BOOTH_TITLE.toUpperCase(), W / 2, middle - footer * 0.12, `900 ${W * 0.058}px Orbitron, sans-serif`, '#fff', W * 0.86);
  ctx.shadowColor = '#3ee6ff';
  text(ctx, day, W / 2, middle + footer * 0.23, `600 ${W * 0.032}px Orbitron, sans-serif`, '#3ee6ff', W * 0.86);
  ctx.restore();
}

// `color` tints the phone's browser bar. `fonts` are loaded before drawing.
// `titleOnTop` puts the title space above the photos instead of below.
const THEMES = {
  cute: {
    label: 'Cute', color: '#fff1f5', draw: drawCute,
    fonts: ['600 40px Fredoka', '500 40px Fredoka'],
  },
  film: {
    label: 'Film', color: '#16110e', draw: drawFilm,
    fonts: ['400 40px "Special Elite"', '400 40px "Courier Prime"', '700 40px "Courier Prime"'],
  },
  magazine: {
    label: 'Magazine', color: '#f7f5f0', draw: drawMagazine, titleOnTop: true,
    fonts: ['700 40px "Libre Bodoni"', '600 40px "Public Sans"'],
  },
  neon: {
    label: 'Neon', color: '#0f0a24', draw: drawNeon,
    fonts: ['900 40px Orbitron', '600 40px Orbitron'],
  },
};
