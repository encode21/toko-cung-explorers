const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Short local ambience voices. The owner stops all scheduled audio when the player changes areas. */
export function createStreetSounds(ctx: BaseAudioContext, destination: AudioNode) {
  const active = new Set<() => void>();
  function track(sources: AudioScheduledSourceNode[], nodes: AudioNode[]) {
    let remaining = sources.length;
    const disconnect = () => {
      for (const node of [...sources, ...nodes]) node.disconnect();
      active.delete(stop);
    };
    const stop = () => {
      for (const source of sources) {
        source.onended = null;
        source.stop();
      }
      disconnect();
    };
    for (const source of sources)
      source.onended = () => {
        if (--remaining === 0) disconnect();
      };
    active.add(stop);
  }
  return {
    chatter() {
      // Overlapping voiced syllables/formants suggest neighbours talking without intelligible dialogue.
      for (let speaker = 0; speaker < 3; speaker++) {
        const t = ctx.currentTime + speaker * 0.45;
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        const pitch = rand(105, 210);
        const pan = ctx.createStereoPanner();
        pan.pan.value = -0.65 + speaker * 0.65;
        pan.connect(destination);
        const gain = ctx.createGain();
        gain.gain.value = 0;
        gain.connect(pan);
        const formants = [rand(450, 800), rand(1150, 1800)].map((frequency) => {
          const filter = ctx.createBiquadFilter();
          filter.type = "bandpass";
          filter.frequency.value = frequency;
          filter.Q.value = 2.5;
          osc.connect(filter).connect(gain);
          return filter;
        });
        let at = t;
        for (let syllable = 0; syllable < 12; syllable++) {
          const length = rand(0.09, 0.2);
          const level = rand(0.025, 0.045);
          osc.frequency.setValueAtTime(pitch * rand(0.85, 1.18), at);
          osc.frequency.linearRampToValueAtTime(pitch * rand(0.85, 1.1), at + length);
          gain.gain.setValueAtTime(0, at);
          gain.gain.linearRampToValueAtTime(level, at + 0.025);
          gain.gain.linearRampToValueAtTime(0, at + length);
          for (const formant of formants)
            formant.frequency.setTargetAtTime(rand(0.85, 1.15) * formant.frequency.value, at, 0.05);
          at += length + rand(0.04, syllable % 4 === 3 ? 0.5 : 0.12);
        }
        osc.start(t);
        osc.stop(at + 0.02);
        track([osc], [...formants, gain, pan]);
      }
    },
    stop() {
      for (const stop of [...active]) stop();
    },
  };
}
