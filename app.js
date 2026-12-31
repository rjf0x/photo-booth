'use strict';

// ---------- Settings you can change ----------
const BOOTH_TITLE = 'posey booth';
const FRAME_COLOR = '#ffd6e5';
const INK = '#9d174d';

// Sizes are in pixels of the saved PNG.
const LAYOUTS = {
  strip4: { cols: 1, rows: 4, w: 540, h: 405, pad: 30, gap: 20, footer: 140 },
  strip3: { cols: 1, rows: 3, w: 540, h: 405, pad: 30, gap: 20, footer: 140 },
  grid:   { cols: 2, rows: 2, w: 540, h: 720, pad: 40, gap: 24, footer: 170 },
  single: { cols: 1, rows: 1, w: 1000, h: 1250, pad: 50, gap: 0, footer: 190 },
};

// The designs and their print drawings are in themes.js.
// Each step maps to a CSS filter function, used for both preview and saved photo.
const FILTERS = {
  original: { label: 'Original', steps: [] },
  bw:       { label: 'B&W',      steps: [['grayscale', 1], ['contrast', 1.1]] },
  sepia:    { label: 'Sepia',    steps: [['sepia', 0.85]] },
  vintage:  { label: 'Vintage',  steps: [['sepia', 0.4], ['saturate', 1.3], ['contrast', 0.9], ['brightness', 1.05]] },
  soft:     { label: 'Soft',     steps: [['brightness', 1.12], ['contrast', 0.88], ['saturate', 1.08]] },
};

const $ = (id) => document.getElementById(id);
const video = $('video');
const screens = ['setup', 'booth', 'result'];

let layoutKey = 'strip4';
let filterKey = 'original';
let themeKey = 'cute';
let shots = [];          // unfiltered captures, so the filter can change afterwards
let stream = null;
let facing = 'user';
let cameraRequest = 0;   // bumps to discard outdated camera requests
let session = 0;         // bumps to cancel a running countdown
let shooting = false;
let renderRequest = 0;
let outputBlob = null;
let outputUrl = '';

// ---------- Screens ----------
function show(name) {
  screens.forEach((id) => { $(id).hidden = id !== name; });
  window.scrollTo(0, 0);
}

// ---------- Filters ----------
const cssFilter = (key) =>
  FILTERS[key].steps.map(([fn, v]) => `${fn}(${v})`).join(' ') || 'none';

// Colour matrices from the CSS Filter Effects spec. Done by hand because
// Safari does not support ctx.filter on canvas.
function matrixFor(fn, v) {
  if (fn === 'brightness') return [v, 0, 0, 0, v, 0, 0, 0, v, 0];
  if (fn === 'contrast') return [v, 0, 0, 0, v, 0, 0, 0, v, 127.5 * (1 - v)];
  if (fn === 'saturate') return [
    0.213 + 0.787 * v, 0.715 - 0.715 * v, 0.072 - 0.072 * v,
    0.213 - 0.213 * v, 0.715 + 0.285 * v, 0.072 - 0.072 * v,
    0.213 - 0.213 * v, 0.715 - 0.715 * v, 0.072 + 0.928 * v, 0];
  const s = 1 - v;
  if (fn === 'grayscale') return [
    0.2126 + 0.7874 * s, 0.7152 - 0.7152 * s, 0.0722 - 0.0722 * s,
    0.2126 - 0.2126 * s, 0.7152 + 0.2848 * s, 0.0722 - 0.0722 * s,
    0.2126 - 0.2126 * s, 0.7152 - 0.7152 * s, 0.0722 + 0.9278 * s, 0];
  return [ // sepia
    0.393 + 0.607 * s, 0.769 - 0.769 * s, 0.189 - 0.189 * s,
    0.349 - 0.349 * s, 0.686 + 0.314 * s, 0.168 - 0.168 * s,
    0.272 - 0.272 * s, 0.534 - 0.534 * s, 0.131 + 0.869 * s, 0];
}

function filtered(source, key) {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0);
  if (!FILTERS[key].steps.length) return canvas;

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = image.data; // Uint8ClampedArray clamps to 0-255 after each step
  for (const [fn, v] of FILTERS[key].steps) {
    const m = matrixFor(fn, v);
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      d[i]     = m[0] * r + m[1] * g + m[2] * b + m[9];
      d[i + 1] = m[3] * r + m[4] * g + m[5] * b + m[9];
      d[i + 2] = m[6] * r + m[7] * g + m[8] * b + m[9];
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function setFilter(key) {
  filterKey = key;
  video.style.filter = cssFilter(key);
  document.querySelectorAll(`.filters input[value="${key}"]`).forEach((i) => { i.checked = true; });
  if (!$('result').hidden) render();
}

// Fills every fieldset matching `.${name}` with one radio chip per option
function buildChips(name, options, current, onPick) {
  document.querySelectorAll(`.${name}`).forEach((group, n) => {
    for (const [key, { label }] of Object.entries(options)) {
      const el = document.createElement('label');
      el.innerHTML = `<input type="radio" name="${name}${n}" value="${key}"><span>${label}</span>`;
      el.firstChild.checked = key === current;
      el.firstChild.addEventListener('change', () => onPick(key));
      group.append(el);
    }
  });
}

// ---------- Camera ----------
function stopCamera() {
  cameraRequest++;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  $('shoot').disabled = true;
}

function cameraMessage(err) {
  if (!navigator.mediaDevices?.getUserMedia) {
    return window.isSecureContext
      ? 'This browser cannot use the camera. Try the latest Chrome, Safari or Firefox.'
      : 'The camera only works over HTTPS or on localhost. Open the booth from a secure address.';
  }
  if (err?.name === 'NotAllowedError') return 'Camera access is blocked. Allow the camera in your browser settings, then try again.';
  if (err?.name === 'NotFoundError') return 'No camera was found. Connect one, then try again.';
  if (err?.name === 'NotReadableError') return 'The camera is busy. Close other apps that use it, then try again.';
  return 'Could not start the camera. Please try again.';
}

async function startCamera() {
  stopCamera();
  const request = cameraRequest;
  $('error').hidden = true;
  $('status').textContent = 'Starting camera…';
  try {
    const next = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } },
    });
    if (request !== cameraRequest) { next.getTracks().forEach((t) => t.stop()); return; }
    stream = next;
    video.srcObject = stream;
    await video.play();
    if (request !== cameraRequest) return;

    const actual = stream.getVideoTracks()[0].getSettings().facingMode;
    video.classList.toggle('mirror', actual !== 'environment');
    const devices = await navigator.mediaDevices.enumerateDevices();
    if (request !== cameraRequest) return;
    $('flip').hidden = devices.filter((d) => d.kind === 'videoinput').length < 2;
    $('shoot').disabled = false;
    $('status').textContent = `Ready for ${shotCount()} ${shotCount() === 1 ? 'photo' : 'photos'}!`;
  } catch (err) {
    if (request !== cameraRequest) return;
    stopCamera();
    $('status').textContent = '';
    $('errorText').textContent = cameraMessage(err);
    $('error').hidden = false;
  }
}

// ---------- Taking photos ----------
const shotCount = () => LAYOUTS[layoutKey].cols * LAYOUTS[layoutKey].rows;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// Centre-crop the video to the slot shape (same as object-fit: cover).
function grabFrame() {
  const { w, h } = LAYOUTS[layoutKey];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const scale = Math.max(w / video.videoWidth, h / video.videoHeight);
  const sw = w / scale, sh = h / scale;
  if (video.classList.contains('mirror')) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, (video.videoWidth - sw) / 2, (video.videoHeight - sh) / 2, sw, sh, 0, 0, w, h);
  return canvas;
}

function drawThumbs() {
  const box = $('thumbs');
  box.replaceChildren();
  for (let i = 0; i < shotCount(); i++) {
    box.append(shots[i] ? filtered(shots[i], filterKey) : document.createElement('i'));
  }
}

function setShooting(on) {
  shooting = on;
  $('shoot').disabled = on || !stream;
  $('flip').disabled = on;
  $('help').disabled = on;
  $('timers').disabled = on;
  document.querySelector('#booth .filters').disabled = on;
  $('back').textContent = on ? 'Stop' : 'Back';
  if (!on) $('countdown').textContent = '';
}

async function takePhotos() {
  if (shooting || !stream || !video.videoWidth) return;
  const mine = ++session;
  const seconds = Number(document.querySelector('input[name="timer"]:checked').value);
  shots = [];
  drawThumbs();
  setShooting(true);

  for (let i = 0; i < shotCount(); i++) {
    $('status').textContent = `Photo ${i + 1} of ${shotCount()}`;
    for (let n = seconds; n > 0; n--) {
      $('countdown').textContent = n;
      await wait(1000);
      if (mine !== session) return;
    }
    $('countdown').textContent = '';
    shots.push(grabFrame());
    $('flash').classList.remove('on');
    void $('flash').offsetWidth; // restart the animation
    $('flash').classList.add('on');
    drawThumbs();
    await wait(700);
    if (mine !== session) return;
  }

  setShooting(false);
  stopCamera();
  show('result');
  render();
}

function cancelShooting(message) {
  session++;
  shots = [];
  setShooting(false);
  drawThumbs();
  $('status').textContent = message;
}

// ---------- Designs ----------
function setTheme(key) {
  themeKey = THEMES[key] ? key : 'cute';
  document.documentElement.dataset.theme = themeKey;
  document.querySelector('meta[name="theme-color"]').content = THEMES[themeKey].color;
  document.querySelectorAll(`.themes input[value="${themeKey}"]`).forEach((i) => { i.checked = true; });
  try { localStorage.setItem('booth-theme', themeKey); } catch { /* storage blocked: just don't remember */ }
  if (!$('result').hidden) render();
}

// ---------- Drawing the print ----------
function drawPrint(canvas, layout, photos) {
  const { cols, rows, w, h, pad, gap, footer } = layout;
  const theme = THEMES[themeKey];
  const W = (canvas.width = pad * 2 + cols * w + (cols - 1) * gap);
  const H = (canvas.height = pad + rows * h + (rows - 1) * gap + footer);
  const top = theme.titleOnTop ? footer : pad;
  const slots = photos.map((_, i) => ({
    x: pad + (i % cols) * (w + gap),
    y: top + Math.floor(i / cols) * (h + gap),
    w,
    h,
  }));
  theme.draw(canvas.getContext('2d'), { W, H, layout, slots, photos, date: new Date() });
}

async function render() {
  const request = ++renderRequest;
  outputBlob = null;
  $('download').removeAttribute('href');
  $('print').disabled = true;
  $('share').hidden = true;

  // Wait for the web font, but never block the photo if it is unavailable
  await Promise.race([
    Promise.all(THEMES[themeKey].fonts.map((font) => document.fonts.load(font))),
    wait(1500),
  ]).catch(() => {});
  if (request !== renderRequest || !shots.length) return;

  const canvas = document.createElement('canvas');
  drawPrint(canvas, LAYOUTS[layoutKey], shots.map((shot) => filtered(shot, filterKey)));
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
  if (request !== renderRequest || !blob) return;

  outputBlob = blob;
  if (outputUrl) URL.revokeObjectURL(outputUrl);
  outputUrl = URL.createObjectURL(blob);
  $('output').src = outputUrl;
  $('download').href = outputUrl;
  $('download').download = `posey-booth-${Date.now()}.png`;
  $('print').disabled = false;
  $('share').hidden = !navigator.canShare?.({ files: [shareFile()] });
}

const shareFile = () => new File([outputBlob], 'posey-booth.png', { type: 'image/png' });

// ---------- Buttons ----------
function openBooth() {
  layoutKey = document.querySelector('input[name="layout"]:checked').value;
  const { w, h } = LAYOUTS[layoutKey];
  $('booth').style.setProperty('--ratio', w / h);
  $('stage').style.setProperty('--ratio', w / h);
  renderRequest++;
  shots = [];
  drawThumbs();
  show('booth');
  startCamera();
}

function goHome() {
  renderRequest++;
  stopCamera();
  shots = [];
  show('setup');
}

$('start').addEventListener('click', openBooth);
$('help').addEventListener('click', () => $('tutorial').showModal());
$('retry').addEventListener('click', startCamera);
$('retake').addEventListener('click', openBooth);
$('home').addEventListener('click', goHome);
$('shoot').addEventListener('click', takePhotos);
$('back').addEventListener('click', () => (shooting ? cancelShooting('Stopped. Ready when you are.') : goHome()));
$('flip').addEventListener('click', () => {
  facing = facing === 'user' ? 'environment' : 'user';
  startCamera();
});
$('print').addEventListener('click', () => window.print());
$('share').addEventListener('click', () => {
  navigator.share({ files: [shareFile()] }).catch(() => {}); // closing the share sheet is fine
});

// Phones pause the camera in the background, so don't capture frozen frames
document.addEventListener('visibilitychange', () => {
  if (document.hidden && shooting) cancelShooting('Paused. Tap "Take photos" to start again.');
});

buildChips('filters', FILTERS, filterKey, setFilter);
buildChips('themes', THEMES, themeKey, setTheme);
let savedTheme = null;
try { savedTheme = localStorage.getItem('booth-theme'); } catch { /* storage blocked */ }
setTheme(savedTheme);

// Show the tutorial on a first visit
try {
  if (!localStorage.getItem('booth-tutorial-seen')) {
    localStorage.setItem('booth-tutorial-seen', '1');
    $('tutorial').showModal();
  }
} catch { /* storage blocked: the "How it works" button still opens it */ }
