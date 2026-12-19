// All sound is synthesised on the device. Only start Web Audio after a gesture.
export class GameSound {
  private context?: AudioContext;
  private master?: GainNode;
  private jet?: GainNode;
  private filter?: BiquadFilterNode;
  private noise?: AudioBuffer;
  private nextHorn = 0;

  start(muted: boolean) {
    if (muted || !window.AudioContext) return;
    if (!this.context) {
      const ctx = this.context = new AudioContext();
      this.master = ctx.createGain();
      this.master.gain.value = 0.34;
      this.master.connect(ctx.destination);
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      this.noise = buffer;
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const engine = ctx.createBufferSource();
      engine.buffer = buffer;
      engine.loop = true;
      this.jet = ctx.createGain();
      this.jet.gain.value = 0;
      this.filter = ctx.createBiquadFilter();
      this.filter.type = "lowpass";
      this.filter.Q.value = 1.4;
      engine.connect(this.filter).connect(this.jet).connect(this.master);
      engine.start();
    }
    if (this.context.state !== "running") void this.context.resume().catch(() => {});
  }

  mute(muted: boolean) {
    this.start(muted);
    if (this.master) this.master.gain.value = muted ? 0 : 0.34;
  }

  flyby(volume: number, pitch: number) {
    if (!this.context || !this.jet || !this.filter) return;
    this.jet.gain.setTargetAtTime(volume * 0.8, this.context.currentTime, 0.11);
    this.filter.frequency.setTargetAtTime(pitch, this.context.currentTime, 0.17);
  }

  footfall(water: boolean, landing: boolean) {
    const ctx = this.context;
    if (!ctx || !this.master?.gain.value || !this.noise) return;
    const sample = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), level = ctx.createGain();
    sample.buffer = this.noise;
    const now = ctx.currentTime, duration = (water ? 0.19 : 0.078) * (landing ? 1.5 : 1);
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(water ? 1500 : 320, now);
    filter.frequency.exponentialRampToValueAtTime(water ? 460 : 92, now + duration);
    level.gain.setValueAtTime(landing ? 0.48 : 0.15, now);
    level.gain.exponentialRampToValueAtTime(0.001, now + duration);
    sample.connect(filter).connect(level).connect(this.master);
    sample.start(now, Math.random(), duration);
  }

  horn(ferry: boolean) {
    const ctx = this.context;
    if (!ctx || !this.master?.gain.value || ctx.currentTime < this.nextHorn) return;
    const start = ctx.currentTime, end = start + (ferry ? .76 : .43);
    this.nextHorn = end;
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(.105, start + .035);
    level.gain.setValueAtTime(.105, end - .09);
    level.gain.exponentialRampToValueAtTime(.0001, end);
    level.connect(this.master);
    for (const note of ferry ? [116, 174] : [293, 369]) {
      const tone = ctx.createOscillator();
      tone.type = 'triangle';
      tone.frequency.setValueAtTime(note * .94, start);
      tone.frequency.exponentialRampToValueAtTime(note, start + .05);
      tone.connect(level);
      tone.start(start);
      tone.stop(end);
    }
  }

  chime(...notes: number[]) {
    const ctx = this.context;
    if (!ctx || !this.master?.gain.value) return;
    notes.forEach((note, i) => {
      const at = ctx.currentTime + i * 0.095;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(note, at);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.35, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.34);
      oscillator.connect(gain).connect(this.master!);
      oscillator.start(at);
      oscillator.stop(at + 0.36);
    });
  }

  close() { void this.context?.close(); }
}
