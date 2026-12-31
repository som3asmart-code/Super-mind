let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Plays a short woody bead-clack or harmonic chime using Web Audio API.
 */
export function playTone(
  frequency = 520,
  enabled = true,
  duration = 0.065,
  type: OscillatorType = 'triangle',
  volume = 0.09
): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    osc.frequency.exponentialRampToValueAtTime(frequency * 0.78, now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  } catch {
    // Ignore audio errors on restricted browsers
  }
}

export function playSuccessChime(enabled: boolean): void {
  if (!enabled) return;
  playTone(587.33, true, 0.11, 'sine', 0.08);
  setTimeout(() => playTone(880, true, 0.18, 'sine', 0.09), 90);
}

export function playErrorTone(enabled: boolean): void {
  if (!enabled) return;
  playTone(260, true, 0.14, 'triangle', 0.08);
}

export function playBeadClick(isUpper: boolean, enabled: boolean): void {
  playTone(isUpper ? 640 : 490, enabled, 0.055, 'triangle', 0.095);
}
