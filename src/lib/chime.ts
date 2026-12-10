// Alarm chime for the timer, built with the Web Audio API so no sound file is needed.

// Minimal interface for the parts of the audio context this module uses.
// Keeping it small lets the code fail safely in browsers with no audio support.
type AudioContextLike = {
  state: string;
  currentTime: number;
  destination: AudioNode;
  resume: () => Promise<void>;
  createOscillator: () => OscillatorNode;
  createGain: () => GainNode;
};

// Browsers only allow sound after a user gesture. Create the context on the first click, then reuse it.
let context: AudioContextLike | null = null;

// Create or resume the audio context. Call this from a click handler such as Start.
export function unlockChime(): void {
  try {
    if (!context) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: new () => AudioContextLike }).webkitAudioContext;
      if (!Ctor) return;
      context = new (Ctor as new () => AudioContextLike)();
    }
    if (context.state === 'suspended') void context.resume();
  } catch {
    // No audio support or blocked audio. The timer still works without sound.
    context = null;
  }
}

// Play three short beeps. Does nothing if audio was never unlocked or is unavailable.
export function playChime(): void {
  if (!context) return;
  try {
    const ctx = context;
    const beepLength = 0.22;
    const gap = 0.12;
    for (let i = 0; i < 3; i++) {
      const start = ctx.currentTime + i * (beepLength + gap);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      // Fade in and out quickly so each beep does not click.
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.3, start + 0.02);
      gain.gain.linearRampToValueAtTime(0, start + beepLength);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + beepLength);
    }
  } catch {
    // Playing sound must never break the timer.
  }
}
