import type { Order } from "../../lib/orders/order";

export type Arrival = { id: string; urgent: boolean };

// Returns orders that showed up since the last poll and still need a decision.
// On the first load (seen is undefined) nothing counts as new, so opening the
// dashboard doesn't chime for orders that were already waiting.
export function newArrivals(seen: Set<string> | undefined, orders: Order[]): Arrival[] {
  if (!seen) return [];
  return orders
    .filter(o => !seen.has(o.sessionId))
    .filter(o => o.status === "pending_review" || o.status === "needs_attention")
    .map(o => ({ id: o.id, urgent: o.allergy_flag || o.status === "needs_attention" }));
}

// Plays short tones with the browser's built-in Web Audio, so no sound files are needed.
// Browsers only allow sound after a tap on the page, so staff press "Turn on sound" once.
let audio: AudioContext | undefined;

export async function unlockSound() {
  audio ??= new AudioContext();
  await audio.resume();
  return audio.state === "running";
}

export function soundReady() {
  return audio?.state === "running";
}

function tone(context: AudioContext, frequency: number, start: number, length: number) {
  const oscillator = context.createOscillator();
  const volume = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  // Fade in and out quickly so the tone doesn't click.
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(volume).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + length + 0.05);
}

// A friendly two-note "ding-dong" for a normal order; a faster four-note alert for
// orders that need a callback (allergy or staff request).
export function playChime(urgent: boolean) {
  if (!audio || audio.state !== "running") return;
  const notes = urgent ? [880, 660, 880, 660] : [660, 880];
  const gap = urgent ? 0.16 : 0.22;
  notes.forEach((frequency, i) => tone(audio!, frequency, audio!.currentTime + i * gap, 0.4));
}
