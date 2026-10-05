let ctx: AudioContext | null = null;
let droneGain: GainNode | null = null;
let droneOsc: OscillatorNode | null = null;
let droneLfo: OscillatorNode | null = null;
let waterGain: GainNode | null = null;
let waterSrc: AudioBufferSourceNode | null = null;
let rainGain: GainNode | null = null;
let rainSrc: AudioBufferSourceNode | null = null;

function ensure(): AudioContext | null {
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function startDrone() {
  const c = ensure();
  if (!c || droneGain) return;
  droneGain = c.createGain();
  droneGain.gain.value = 0.0001;
  droneGain.gain.linearRampToValueAtTime(0.065, c.currentTime + 0.6);
  droneGain.connect(c.destination);

  droneOsc = c.createOscillator();
  droneOsc.type = "sawtooth";
  droneOsc.frequency.value = 96;

  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 580;

  droneLfo = c.createOscillator();
  droneLfo.frequency.value = 8.2;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 18;
  droneLfo.connect(lfoGain);
  lfoGain.connect(droneOsc.frequency);

  droneOsc.connect(filter);
  filter.connect(droneGain);
  droneOsc.start();
  droneLfo.start();
}

export function stopDrone() {
  const c = ctx;
  if (!c || !droneGain) return;
  const g = droneGain;
  g.gain.cancelScheduledValues(c.currentTime);
  g.gain.setValueAtTime(g.gain.value, c.currentTime);
  g.gain.linearRampToValueAtTime(0.0001, c.currentTime + 0.5);
  setTimeout(() => {
    try {
      droneOsc?.stop();
      droneLfo?.stop();
      g.disconnect();
    } catch {
      /* noop */
    }
  }, 600);
  droneGain = null;
  droneOsc = null;
  droneLfo = null;
}

export function startWater() {
  const c = ensure();
  if (!c || waterGain) return;
  const len = c.sampleRate * 2;
  const buffer = c.createBuffer(1, len, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.35;

  waterSrc = c.createBufferSource();
  waterSrc.buffer = buffer;
  waterSrc.loop = true;

  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1450;
  filter.Q.value = 0.8;

  waterGain = c.createGain();
  waterGain.gain.value = 0.0001;
  waterGain.gain.linearRampToValueAtTime(0.06, c.currentTime + 0.8);

  waterSrc.connect(filter);
  filter.connect(waterGain);
  waterGain.connect(c.destination);
  waterSrc.start();
}

export function stopWater() {
  const c = ctx;
  if (!c || !waterGain || !waterSrc) return;
  const g = waterGain;
  const s = waterSrc;
  g.gain.cancelScheduledValues(c.currentTime);
  g.gain.setValueAtTime(g.gain.value, c.currentTime);
  g.gain.linearRampToValueAtTime(0.0001, c.currentTime + 0.7);
  setTimeout(() => {
    try {
      s.stop();
      g.disconnect();
    } catch {
      /* noop */
    }
  }, 800);
  waterGain = null;
  waterSrc = null;
}

export function startRain() {
  const c = ensure();
  if (!c || rainGain) return;
  const len = c.sampleRate * 3;
  const buffer = c.createBuffer(1, len, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.45;

  rainSrc = c.createBufferSource();
  rainSrc.buffer = buffer;
  rainSrc.loop = true;

  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1100;

  rainGain = c.createGain();
  rainGain.gain.value = 0.0001;
  rainGain.gain.linearRampToValueAtTime(0.07, c.currentTime + 1.2);

  rainSrc.connect(filter);
  filter.connect(rainGain);
  rainGain.connect(c.destination);
  rainSrc.start();
}

export function stopRain() {
  const c = ctx;
  if (!c || !rainGain || !rainSrc) return;
  const g = rainGain;
  const s = rainSrc;
  g.gain.cancelScheduledValues(c.currentTime);
  g.gain.setValueAtTime(g.gain.value, c.currentTime);
  g.gain.linearRampToValueAtTime(0.0001, c.currentTime + 0.8);
  setTimeout(() => {
    try {
      s.stop();
      g.disconnect();
    } catch {
      /* noop */
    }
  }, 900);
  rainGain = null;
  rainSrc = null;
}

export function playSuccessChime() {
  const c = ensure();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(587.33, c.currentTime); // D5
  osc.frequency.exponentialRampToValueAtTime(880, c.currentTime + 0.22); // A5
  gain.gain.setValueAtTime(0.06, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.6);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + 0.65);
}

export function playVoiceNoteDemo(lang: "en" | "hi" | "mr") {
  const c = ensure();
  if (!c) return;
  // Synthetic warm radio tone voice beeps
  const freqs = lang === "hi" ? [440, 554, 659, 554] : lang === "mr" ? [493, 622, 739, 493] : [523, 659, 783, 659];
  freqs.forEach((f, idx) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "triangle";
    osc.frequency.value = f;
    const start = c.currentTime + idx * 0.16;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.045, start + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.15);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(start);
    osc.stop(start + 0.16);
  });
}

export function speakText(text: string, lang: "en" | "hi" | "mr", slow = false) {
  if (!("speechSynthesis" in window) || !text.trim()) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang === "hi" ? "hi-IN" : lang === "mr" ? "mr-IN" : "en-IN";
  utterance.rate = slow ? 0.78 : 1;
  utterance.pitch = 1;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase() === utterance.lang.toLowerCase());
  if (voice) utterance.voice = voice;
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeech() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}
