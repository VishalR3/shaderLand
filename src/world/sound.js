// Generate the ambience locally. Short sounds use world-space panners.
export function soundscape(world) {
  const ctx = new AudioContext(),
    master = ctx.createGain();
  master.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  function voice(kind, frequency, volume, position, duration, finish) {
    const noisy = kind === "noise";
    const source = noisy ? ctx.createBufferSource() : ctx.createOscillator();
    let node = source;
    const now = ctx.currentTime;
    if (noisy) {
      source.buffer = noise;
      source.loop = true;
      node = ctx.createBiquadFilter();
      node.type = "bandpass";
      node.Q.value = 0.65;
      source.connect(node);
    } else source.type = kind;
    node.frequency.value = frequency;
    if (finish)
      node.frequency.exponentialRampToValueAtTime(finish, now + duration);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    node.connect(gain);
    if (position) {
      const pan = ctx.createPanner();
      pan.refDistance = 4;
      pan.rolloffFactor = 0.8;
      pan.positionX.value = position.x;
      pan.positionY.value = position.y;
      pan.positionZ.value = position.z;
      gain.connect(pan);
      pan.connect(master);
    } else gain.connect(master);
    if (duration) {
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.00001, now + duration);
    }
    source.start();
    if (duration) source.stop(now + duration);
    return gain.gain;
  }
  const breeze = voice("noise", 290, 0),
    rain = voice("noise", 2900, 0);
  let step = 0,
    chirp = 0,
    thunder = 0,
    fire = 0;
  const listener = ctx.listener;
  const direction = world.sun.clone();
  return {
    resume: () => ctx.resume(),
    pause: () => ctx.suspend(),
    dispose: () => ctx.close(),
    chime(freq) {
      voice("sine", freq, 0.08, null, 0.22, freq * 0.45);
    },
    danger(pos) {
      voice("sawtooth", 122, 0.09, pos, 0.6, 45);
      voice("noise", 213, 0.22, pos, 0.55);
    },
    update(camera) {
      const { time, wind, day, player, camp, speed } = world;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(world.muted ? 0 : world.volume, now, 0.03);
      breeze.setTargetAtTime(0.06 + wind * 0.18, now, 0.15);
      rain.setTargetAtTime(world.rain * 0.14, now, 0.12);
      camera.getWorldDirection(direction);
      if (listener.positionX) {
        for (const axis of ["X", "Y", "Z"]) {
          listener["position" + axis].value =
            camera.position[axis.toLowerCase()];
          listener["forward" + axis].value = direction[axis.toLowerCase()];
        }
      } else {
        listener.setPosition(...camera.position.toArray());
        listener.setOrientation(...direction.toArray(), 0, 1, 0);
      }
      if (speed > 0.4 && time > step) {
        step = time + Math.max(0.24, 1.24 / speed);
        voice("noise", player.y < 0.05 ? 1350 : 320, 0.25, player, 0.18);
        voice("sine", 110, 0.065, player, 0.12, 56);
      }
      if (time > chirp && day > 0.55 && world.rain < 0.5) {
        chirp = time + 2 + Math.random() * 4;
        voice(
          "sine",
          1650,
          0.08,
          {
            x: player.x + 12 * Math.sin(time),
            y: 6,
            z: player.z + 10 * Math.cos(time),
          },
          0.24,
          3150,
        );
      }
      if (
        time > fire &&
        camp &&
        Math.hypot(player.x - camp.x, player.z - camp.z) < 14
      ) {
        fire = time + 0.09 + Math.random() * 0.32;
        voice(
          "noise",
          480 + Math.random() * 1450,
          0.115,
          { x: camp.x - 2.7, y: camp.y, z: camp.z },
          0.16,
        );
      }
      const strike = Math.floor((time - 0.7) / 9.7);
      if (strike > thunder) {
        thunder = strike;
        if (world.storm > 0.25)
          voice(
            "noise",
            95,
            0.98,
            { x: player.x + 10 * Math.sin(time), y: 10, z: player.z - 7 },
            3,
            44,
          );
      }
    },
  };
}
