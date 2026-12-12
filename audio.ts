let actx: AudioContext | null = null;

export function unlockAudio() {
  if (typeof window === "undefined") return;
  if (!actx) actx = new AudioContext();
  if (actx.state === "suspended") void actx.resume();
}

export type Sfx =
  | "fling"
  | "hit"
  | "big"
  | "sling"
  | "merge"
  | "swallow"
  | "buy"
  | "place"
  | "ui";

export function sfx(muted: boolean, kind: Sfx) {
  if (muted || !actx) return;
  const t = actx.currentTime;
  const play = (
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    slide?: number,
    delay = 0,
  ) => {
    const o = actx!.createOscillator();
    const g = actx!.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t + delay);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(32, slide), t + delay + dur);
    g.gain.setValueAtTime(gain, t + delay);
    g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
    o.connect(g);
    g.connect(actx!.destination);
    o.start(t + delay);
    o.stop(t + delay + dur + 0.02);
  };
  if (kind === "fling") play(260, 0.12, "sine", 0.045, 80);
  else if (kind === "hit") play(140, 0.07, "triangle", 0.05);
  else if (kind === "big") {
    play(78, 0.18, "sawtooth", 0.035, 46);
    play(220, 0.08, "triangle", 0.03);
  } else if (kind === "sling") {
    play(380, 0.1, "sine", 0.04, 640);
    play(760, 0.12, "sine", 0.025, undefined, 0.06);
  } else if (kind === "merge") play(170, 0.22, "triangle", 0.05, 380);
  else if (kind === "swallow") play(120, 0.28, "sine", 0.05, 36);
  else if (kind === "buy") {
    play(620, 0.07, "sine", 0.04);
    play(880, 0.1, "sine", 0.035, undefined, 0.07);
  } else if (kind === "place") play(300, 0.06, "triangle", 0.04);
  else play(520, 0.04, "square", 0.02);
}
