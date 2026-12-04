'use strict';

const game = document.querySelector('.game');
const gameTitle = document.querySelector('#game-title');
const gameStatus = document.querySelector('#game-status');
const startButton = document.querySelector('#start-take');
const tapButton = document.querySelector('#tap-pad');
const soundButton = document.querySelector('#sound-toggle');
const soundState = document.querySelector('#sound-state');
const scoreValue = document.querySelector('#score-value');
const beats = [...document.querySelectorAll('.beat')].map((element) => ({
  element,
  result: element.querySelector('.beat__result'),
}));

const BEAT_MS = 60_000 / 96;
const HIT_WINDOW_MS = 175;
const AudioEngine = window.AudioContext || window.webkitAudioContext;

let take = null;
let audio = null;
let cues = new Set();
let soundEnabled = Boolean(AudioEngine);

startButton.hidden = false;
soundButton.hidden = !AudioEngine;

function setPhase(phase, title, status) {
  game.dataset.phase = phase;
  gameTitle.textContent = title;
  gameStatus.textContent = status;
}

function labelBeat(index, state, label) {
  const cell = beats[index];
  if (cell.element.dataset.state !== state) cell.element.dataset.state = state;
  if (cell.result.textContent !== label) cell.result.textContent = label;
}

function silenceCues() {
  for (const oscillator of cues) oscillator.stop();
  cues = new Set();
}

function tone(at, frequency, peak, decay) {
  const oscillator = audio.createOscillator();
  const envelope = audio.createGain();
  const scheduledCues = cues;
  oscillator.type = 'triangle';
  oscillator.frequency.value = frequency;
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.exponentialRampToValueAtTime(peak, at + 0.002);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  oscillator.connect(envelope).connect(audio.destination);
  oscillator.start(at);
  oscillator.stop(at + decay + 0.005);
  scheduledCues.add(oscillator);
  oscillator.onended = () => {
    scheduledCues.delete(oscillator);
    oscillator.disconnect();
    envelope.disconnect();
  };
}

async function cueTake(current) {
  if (!current || !soundEnabled) return;
  try {
    audio ??= new AudioEngine();
    if (audio.state !== 'running') await audio.resume();
    if (take !== current || !soundEnabled || current.complete) return;

    silenceCues();
    const now = performance.now();
    const audioNow = audio.currentTime;
    for (let beat = 0; beat < beats.length * 2; beat += 1) {
      const remaining = current.countAt + beat * BEAT_MS - now;
      if (remaining < 0) continue;
      const at = audioNow + remaining / 1000;
      const downbeat = beat % beats.length === 0;
      const listening = beat < beats.length;

      tone(at, listening ? (downbeat ? 900 : 570) : (downbeat ? 1150 : 760), 0.12, 0.06);
      if (downbeat) tone(at, 120, 0.085, 0.11);
    }
  } catch {
    soundEnabled = false;
    soundButton.disabled = true;
    soundButton.setAttribute('aria-pressed', 'false');
    soundState.textContent = 'unavailable';
    soundButton.setAttribute('aria-label', 'Sound unavailable');
    silenceCues();
  }
}

function completeTake() {
  const returnFocus = document.activeElement === tapButton;
  take.complete = true;
  tapButton.hidden = true;
  startButton.hidden = false;
  startButton.textContent = 'Play another take';

  const made = take.results.filter((result) => result.points > 0).length;
  const total = take.results.reduce((sum, result) => sum + result.points, 0);
  setPhase('complete', 'Take complete', `${total} out of 400 points. ${made} of ${beats.length} beats hit.`);

  if (returnFocus) startButton.focus({ preventScroll: true });
}

function drawTake() {
  const elapsed = performance.now() - take.playAt;
  const isLive = elapsed >= -HIT_WINDOW_MS;

  if (isLive && game.dataset.phase !== 'live') {
    setPhase('live', 'Your turn', 'Tap once as each beat lands.');
  }

  for (let index = 0; index < beats.length; index += 1) {
    const fromTarget = elapsed - index * BEAT_MS;
    if (!isLive) {
      const fromCue = fromTarget + beats.length * BEAT_MS;
      const isCue = fromCue >= 0 && fromCue < 260;
      labelBeat(index, isCue ? 'cue' : 'waiting', isCue ? 'Count-in' : 'Listen');
      continue;
    }

    const result = take.results[index];
    if (result) {
      labelBeat(index, result.points ? 'hit' : 'miss', result.label);
    } else if (fromTarget > HIT_WINDOW_MS) {
      take.results[index] = { points: 0, label: 'Missed' };
      labelBeat(index, 'miss', 'Missed');
    } else {
      const isTarget = fromTarget >= 0;
      labelBeat(index, isTarget ? 'target' : 'waiting', isTarget ? 'Tap now' : 'Ready');
    }
  }

  if (elapsed >= (beats.length - 1) * BEAT_MS + HIT_WINDOW_MS + 180) {
    completeTake();
  } else {
    requestAnimationFrame(drawTake);
  }
}

function startTake() {
  if (take && !take.complete) return;
  const countAt = performance.now() + 300;
  take = {
    countAt,
    playAt: countAt + beats.length * BEAT_MS,
    results: Array(beats.length).fill(null),
    complete: false,
  };
  scoreValue.textContent = '0';
  startButton.hidden = true;
  tapButton.hidden = false;
  tapButton.focus({ preventScroll: true });
  setPhase('listen', 'Count in', 'Listen or watch the four count-in beats.');
  cueTake(take);
  requestAnimationFrame(drawTake);
}

function hitBeat() {
  if (!take || take.complete) return;
  const elapsed = performance.now() - take.playAt;
  const index = Math.round(elapsed / BEAT_MS);
  if (index < 0 || index >= beats.length || take.results[index]) return;

  const error = Math.abs(elapsed - index * BEAT_MS);
  if (error > HIT_WINDOW_MS) return;

  let result = { points: 40, label: 'Caught it' };
  if (error <= 55) result = { points: 100, label: 'On time' };
  else if (error <= 110) result = { points: 70, label: 'Close' };

  take.results[index] = result;
  labelBeat(index, 'hit', result.label);
  const total = take.results.reduce((sum, beat) => sum + (beat?.points ?? 0), 0);
  scoreValue.textContent = String(total);
}

startButton.addEventListener('click', startTake);
tapButton.addEventListener('pointerdown', (event) => {
  if (event.isPrimary && event.button === 0) hitBeat();
});
tapButton.addEventListener('click', (event) => {
  if (event.detail === 0) hitBeat();
});

document.addEventListener('keydown', (event) => {
  if (!take || take.complete || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const isSpace = event.code === 'Space' || event.key === ' ';
  const padSelected = event.target === tapButton;
  const isControl = event.target instanceof Element && event.target.closest('button, a, input, textarea, select, [contenteditable]');
  if (!(padSelected && (isSpace || event.key === 'Enter')) && (!isSpace || isControl)) return;

  event.preventDefault();
  if (!event.repeat) hitBeat();
});

soundButton.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundButton.setAttribute('aria-pressed', String(soundEnabled));
  soundState.textContent = soundEnabled ? 'on' : 'off';
  if (soundEnabled) cueTake(take);
  else silenceCues();
});
