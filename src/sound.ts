type Cue = 'start' | 'slip' | 'jump' | 'receipt' | 'door';

const LEVEL = 0.34;
const CLICK_SECONDS = 0.03;

export class TapeAudio {
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private muted = false;
  private pendingResume: Promise<void> | null = null;
  private queued: { cue: Cue; until: number } | null = null;
  private nextCueAt = 0;

  // Call from the input event itself, before trying to play its cue.
  unlock(): void {
    try {
      if (!this.context || this.context.state === 'closed') {
        const host = globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext };
        const Audio = host.AudioContext ?? host.webkitAudioContext;
        if (!Audio) return;
        const context = new Audio();
        let output: GainNode;
        try {
          output = context.createGain();
          output.gain.value = this.muted ? 0 : LEVEL;
          output.connect(context.destination);
        } catch {
          void Promise.resolve(context.close()).catch(() => {});
          return;
        }
        this.context = context;
        this.output = output;
        this.noise = null;
        this.pendingResume = null;
        this.queued = null;
        this.nextCueAt = 0;
      }
      if (this.context.state === 'running') return;
      const pending = Promise.resolve(this.context.resume());
      this.pendingResume = pending;
      void pending.then(
        () => {
          if (this.pendingResume !== pending) return;
          this.pendingResume = null;
          const queued = this.queued;
          this.queued = null;
          if (queued && performance.now() <= queued.until) this.play(queued.cue);
        },
        () => {
          if (this.pendingResume !== pending) return;
          this.pendingResume = null;
          this.queued = null;
        },
      );
    } catch {
      this.pendingResume = null;
      this.queued = null;
      // Optional audio must never interrupt the game.
    }
  }

  setMuted(muted: boolean): void {
    if (this.muted === muted) return;
    this.muted = muted;
    if (muted) this.queued = null;
    if (!this.context || !this.output) return;
    try {
      const at = this.context.currentTime;
      this.output.gain.cancelScheduledValues(at);
      this.output.gain.setTargetAtTime(muted ? 0 : LEVEL, at, 0.008);
    } catch {
      // A closed or unavailable output does not affect controls.
    }
  }

  play(cue: Cue): void {
    const { context, output } = this;
    if (this.muted || !context || !output) return;
    try {
      if (context.state !== 'running') {
        // Keep at most one fresh cue while the browser unlocks, never a backlog.
        if (this.pendingResume) this.queued = { cue, until: performance.now() + 220 };
        return;
      }
      this.queued = null;
      const now = context.currentTime;
      if (now < this.nextCueAt) return;
      this.nextCueAt = now + 0.035;
      const at = now + 0.005;
      switch (cue) {
        case 'start':
          this.click(context, output, at, 1150, 0.125);
          this.click(context, output, at + 0.056, 860, 0.083);
          break;
        case 'slip':
          this.sweep(context, output, at, 0.22, 630, 170, 0.11, true);
          break;
        case 'jump':
          this.sweep(context, output, at, 0.078, 165, 260, 0.06);
          break;
        case 'receipt':
          this.click(context, output, at, 1350, 0.095);
          this.click(context, output, at + 0.037, 1620, 0.065);
          break;
        case 'door':
          this.sweep(context, output, at, 0.17, 225, 82, 0.085);
          this.click(context, output, at + 0.13, 680, 0.082);
          break;
      }
    } catch {
      // A cue may be dropped if audio becomes unavailable during play.
    }
  }

  private click(context: AudioContext, output: GainNode, at: number, center: number, peak: number): void {
    if (!this.noise) {
      this.noise = context.createBuffer(1, Math.ceil(context.sampleRate * CLICK_SECONDS), context.sampleRate);
      const samples = this.noise.getChannelData(0);
      let seed = 0x4226bb12;
      for (let i = 0; i < samples.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        samples[i] = (seed / 0xffffffff) * 2 - 1;
      }
    }
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(center, at);
    filter.Q.value = 0.66;
    source.connect(filter);
    const gain = this.envelope(context, output, at, at + CLICK_SECONDS, 0.002, peak);
    filter.connect(gain);
    this.schedule(source, at, at + CLICK_SECONDS, [filter, gain]);
  }

  private sweep(
    context: AudioContext, output: GainNode, at: number, length: number,
    fromHz: number, toHz: number, peak: number, reverse = false,
  ): void {
    const end = at + length;
    const source = context.createOscillator();
    source.type = 'sine';
    source.frequency.setValueAtTime(fromHz, at);
    source.frequency.exponentialRampToValueAtTime(toHz, end);
    const gain = this.envelope(context, output, at, end, reverse ? length * 0.76 : 0.008, peak);
    source.connect(gain);
    this.schedule(source, at, end, [gain]);
  }

  private envelope(context: AudioContext, output: GainNode, at: number, end: number,
    attack: number, peak: number): GainNode {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end - 0.002);
    gain.gain.linearRampToValueAtTime(0, end);
    gain.connect(output);
    return gain;
  }

  private schedule(source: AudioScheduledSourceNode, at: number, end: number, cleanup: AudioNode[]): void {
    source.onended = () => {
      source.disconnect();
      for (const node of cleanup) node.disconnect();
    };
    source.start(at);
    source.stop(end);
  }
}
