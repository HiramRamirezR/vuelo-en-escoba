// Audio del juego: efectos sintetizados con Web Audio API + música de fondo.
// Los efectos no necesitan archivos. La música usa assets/musica.mp3 si existe
// (podés poner ahí tu propia pista); si no, suena una música ambiental generada.

const MUSIC_FILE = 'assets/musica.mp3';

let ctx = null;
let master = null;
let musicBus = null;
let sfxBus = null;
let noiseBuffer = null;
let muted = false;
let started = false;

let musicEl = null;          // pista desde archivo
let musicTimer = null;       // scheduler de música generada
let nextNoteTime = 0;
let step = 0;
let chordIndex = 0;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();

  master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(ctx.destination);

  musicBus = ctx.createGain();
  musicBus.gain.value = 0.3;
  musicBus.connect(master);

  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.8;
  sfxBus.connect(master);

  // Buffer de ruido blanco reutilizable para impactos y silbidos
  const len = ctx.sampleRate;
  noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

  return ctx;
}

// Llamar desde un click del usuario (botón INICIAR) para que el navegador permita audio.
export function startAudio() {
  const c = ensureContext();
  if (!c) return;
  if (c.state === 'suspended') c.resume();
  if (started) return;
  started = true;
  startMusic();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.setValueAtTime(muted ? 0 : 1, ctx.currentTime);
  if (musicEl) musicEl.muted = muted;
  return muted;
}

export function isMuted() {
  return muted;
}

// ---------- Música de fondo ----------

function startMusic() {
  musicEl = new Audio(MUSIC_FILE);
  musicEl.loop = true;
  musicEl.volume = 0.35;
  musicEl.muted = muted;
  musicEl.addEventListener('canplaythrough', () => {
    musicEl.play().catch(() => {});
  }, { once: true });
  musicEl.addEventListener('error', () => {
    // No hay archivo de música: usamos la generada
    musicEl = null;
    startGeneratedMusic();
  }, { once: true });
  musicEl.load();
}

// Progresión lenta en tono menor, con arpegio suave. Original, generada en vivo.
const CHORDS = [
  [220.0, 261.63, 329.63],   // Am
  [174.61, 220.0, 261.63],   // F
  [261.63, 329.63, 392.0],   // C
  [196.0, 246.94, 293.66],   // G
];
const ARP = [0, 1, 2, 1, 0, 2, 1, 2];
const STEP_TIME = 0.5;

function startGeneratedMusic() {
  if (!ctx) return;
  nextNoteTime = ctx.currentTime + 0.1;
  musicTimer = setInterval(scheduleGeneratedMusic, 120);
}

function scheduleGeneratedMusic() {
  while (nextNoteTime < ctx.currentTime + 0.6) {
    const chord = CHORDS[chordIndex % CHORDS.length];
    if (step % ARP.length === 0) {
      playPad(chord, nextNoteTime, STEP_TIME * ARP.length);
    }
    const note = chord[ARP[step % ARP.length]] * 2;
    playTone(note, nextNoteTime, 0.45, 'triangle', 0.12, musicBus);
    nextNoteTime += STEP_TIME;
    step++;
    if (step % ARP.length === 0) chordIndex++;
  }
}

function playPad(chord, t, dur) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 700;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.05, t + 1);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  filter.connect(gain);
  gain.connect(musicBus);
  for (const f of chord) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = f / 2;
    osc.connect(filter);
    osc.start(t);
    osc.stop(t + dur + 0.1);
  }
}

// ---------- Helpers de síntesis ----------

function playTone(freq, t, dur, type, vol, dest, freqEnd = null) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function playNoise(t, dur, vol, filterType, fStart, fEnd = null) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(fStart, t);
  if (fEnd) filter.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(sfxBus);
  src.start(t);
  src.stop(t + dur + 0.05);
}

function ready() {
  return ctx && ctx.state === 'running';
}

// ---------- Efectos de sonido ----------

// Lanzar un hechizo: barrido mágico ascendente
export function sfxCast() {
  if (!ready()) return;
  const t = ctx.currentTime;
  playTone(400, t, 0.25, 'sine', 0.35, sfxBus, 1400);
  playTone(1200, t + 0.05, 0.2, 'triangle', 0.1, sfxBus, 2400);
}

// Pasar por un aro: campanita brillante
export function sfxRing() {
  if (!ready()) return;
  const t = ctx.currentTime;
  playTone(1046.5, t, 0.35, 'triangle', 0.3, sfxBus);
  playTone(1568, t + 0.08, 0.45, 'triangle', 0.25, sfxBus);
  playTone(2093, t + 0.16, 0.5, 'sine', 0.12, sfxBus);
}

// La escoba choca con un árbol: golpe seco y grave
export function sfxTreeThud() {
  if (!ready()) return;
  const t = ctx.currentTime;
  playNoise(t, 0.18, 0.5, 'lowpass', 900, 200);
  playTone(140, t, 0.2, 'sine', 0.4, sfxBus, 60);
}

// El hechizo destruye un árbol: crujido de madera + estallido de chispas
export function sfxTreeDestroy() {
  if (!ready()) return;
  const t = ctx.currentTime;
  playNoise(t, 0.35, 0.6, 'bandpass', 1500, 300);
  playTone(220, t, 0.12, 'square', 0.12, sfxBus, 90);
  playTone(1800, t + 0.05, 0.3, 'sine', 0.12, sfxBus, 3000);
}

// El hechizo destruye un dementor: chillido agudo que se apaga
export function sfxDementorDestroy() {
  if (!ready()) return;
  const t = ctx.currentTime;
  playTone(900, t, 0.5, 'sawtooth', 0.18, sfxBus, 80);
  playNoise(t, 0.4, 0.3, 'highpass', 2000, 500);
  playTone(1500, t + 0.1, 0.3, 'triangle', 0.1, sfxBus, 300);
}

// Un dementor te toca: escalofrío grave y disonante
export function sfxDementorTouch() {
  if (!ready()) return;
  const t = ctx.currentTime;
  playTone(220, t, 0.7, 'sawtooth', 0.22, sfxBus, 110);
  playTone(233, t, 0.7, 'square', 0.08, sfxBus, 116);
  playNoise(t, 0.6, 0.25, 'lowpass', 1200, 200);
}

// Rugido del dragón al aparecer
export function sfxDragonRoar() {
  if (!ready()) return;
  const t = ctx.currentTime;
  playTone(110, t, 1.8, 'sawtooth', 0.3, sfxBus, 45);
  playTone(165, t + 0.05, 1.6, 'square', 0.08, sfxBus, 70);
  playNoise(t, 1.8, 0.35, 'bandpass', 400, 150);
}

// Bola de fuego lanzada: silbido con retumbo
export function sfxFireball() {
  if (!ready()) return;
  const t = ctx.currentTime;
  playNoise(t, 0.6, 0.4, 'bandpass', 400, 1500);
  playTone(120, t, 0.6, 'sine', 0.25, sfxBus, 80);
}

// Bola de fuego que te alcanza: explosión
export function sfxFireballHit() {
  if (!ready()) return;
  const t = ctx.currentTime;
  playNoise(t, 0.5, 0.6, 'lowpass', 900, 100);
  playTone(90, t, 0.5, 'sine', 0.4, sfxBus, 40);
}

// Hechizo que le da al dragón: clang metálico
export function sfxDragonHit() {
  if (!ready()) return;
  const t = ctx.currentTime;
  playTone(600, t, 0.35, 'square', 0.1, sfxBus, 500);
  playTone(910, t, 0.35, 'triangle', 0.15, sfxBus, 880);
  playNoise(t, 0.2, 0.3, 'highpass', 2500, 800);
}

// Dragón derrotado: rugido largo y explosión con campanas
export function sfxDragonDeath() {
  if (!ready()) return;
  const t = ctx.currentTime;
  playTone(140, t, 2.5, 'sawtooth', 0.3, sfxBus, 30);
  playNoise(t, 2.2, 0.5, 'lowpass', 2000, 80);
  [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
    playTone(f, t + 0.3 + i * 0.25, 0.9, 'triangle', 0.2, sfxBus);
  });
}

// Atrapar la snitch: arpegio brillante ascendente
export function sfxSnitch() {
  if (!ready()) return;
  const t = ctx.currentTime;
  [1318.5, 1568, 2093, 2637, 3136].forEach((f, i) => {
    playTone(f, t + i * 0.07, 0.4, 'triangle', 0.2, sfxBus);
  });
}

// Tomar una poción: burbujeo que sube
export function sfxPotion() {
  if (!ready()) return;
  const t = ctx.currentTime;
  playTone(300, t, 0.35, 'sine', 0.3, sfxBus, 900);
  playTone(450, t + 0.1, 0.25, 'sine', 0.2, sfxBus, 1200);
}

// Impacto contra el castillo
export function sfxCastleHit() {
  if (!ready()) return;
  const t = ctx.currentTime;
  playNoise(t, 0.25, 0.4, 'lowpass', 1200, 150);
  playTone(180, t, 0.3, 'triangle', 0.3, sfxBus, 70);
}
