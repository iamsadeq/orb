/** Short, soft sounds, made on the spot: there are no files to load. */

type Note = { pitch: number; at: number; length: number; volume: number };

const note = (pitch: number, at: number, length: number, volume = 0.1): Note => ({
  pitch,
  at,
  length,
  volume,
});

const SOUNDS = {
  add: [note(587, 0, 0.16, 0.07), note(740, 0.05, 0.2, 0.06)],
  done: [note(659, 0, 0.2), note(988, 0.08, 0.42)],
  habit: [note(523, 0, 0.18), note(784, 0.08, 0.4)],
  signal: [note(523, 0, 0.3), note(659, 0.09, 0.34), note(1047, 0.18, 0.75)],
  start: [note(392, 0, 0.4, 0.08), note(587, 0.14, 0.7, 0.08)],
  over: [
    note(659, 0, 1.1, 0.14),
    note(988, 0.22, 1.5, 0.14),
    note(659, 1.3, 1.1, 0.14),
    note(988, 1.52, 1.9, 0.14),
  ],
} satisfies Record<string, Note[]>;

export type Sound = keyof typeof SOUNDS;

let enabled = false;

export function setSounds(on: boolean) {
  enabled = on;
}

export function play(sound: Sound) {
  if (!enabled) return;
  const audio = new AudioContext();
  const soft = audio.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 2600;
  soft.connect(audio.destination);

  let end = 0;
  for (const { pitch, at, length, volume } of SOUNDS[sound]) {
    const start = audio.currentTime + 0.02 + at;
    // The quiet second tone makes it sound like glass instead of a beep.
    for (const [times, share] of [
      [1, 1],
      [2.76, 0.16],
    ] as const) {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = pitch * times;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume * share, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      tone.connect(gain).connect(soft);
      tone.start(start);
      tone.stop(start + length);
    }
    end = Math.max(end, at + length);
  }
  // An open one would keep the computer from going to sleep.
  setTimeout(() => void audio.close(), (end + 0.3) * 1000);
}

/** What is heard after a command of the pages has worked. */
export function playAfter(command: string, args?: Record<string, unknown>) {
  if (["tasks_add", "habits_add", "calendar_save"].includes(command)) play("add");
  if (command === "tasks_to_signal") play("habit");
  if (!args?.done) return;
  if (command === "tasks_set_done") play("done");
  if (command === "habits_set_done") play("habit");
  if (command === "signals_set_done") play("signal");
}
