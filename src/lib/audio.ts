/* ============================================================
   نظام الصوت
   - الموقع بيبدأ صامت، ومفيش أي صوت يشتغل غير لما المستخدمة تفعّله.
   - ملفات الصوت قابلة للاستبدال من مجلد public/audio/ :
       music.mp3        (موسيقى الخلفية - بتتكرر)
       envelope.mp3     (فتح الظرف)
       star.mp3         (ضغط النجوم)
       photo.mp3        (كشف الصور)
       puzzle.mp3       (حل الألغاز)
       celebration.mp3  (الاحتفال الأخير)
   - لو أي ملف مش موجود، الموقع بيشغّل صوت مُصنّع بديل تلقائياً.
   ============================================================ */

type SfxName = "envelope" | "star" | "photo" | "puzzle" | "celebration" | "click";

let enabled = false;
let ctx: AudioContext | null = null;
let musicEl: HTMLAudioElement | null = null;
let padNodes: { osc: OscillatorNode[]; gain: GainNode; filter: BiquadFilterNode } | null = null;
const missing = new Set<string>();
const listeners = new Set<(v: boolean) => void>();

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/* ---------- نغمات مُصنّعة (بديل للملفات) ---------- */
function tone(freq: number, dur: number, delay = 0, type: OscillatorType = "sine", vol = 0.08) {
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

const SYNTH: Record<SfxName, () => void> = {
  envelope: () => {
    [392, 523, 659, 784].forEach((f, i) => tone(f, 1.2, i * 0.12, "triangle", 0.05));
  },
  star: () => {
    tone(1047, 1.2, 0, "sine", 0.07);
    tone(1568, 0.9, 0.05, "sine", 0.03);
  },
  photo: () => {
    tone(659, 0.8, 0, "sine", 0.06);
    tone(880, 0.9, 0.12, "sine", 0.05);
  },
  puzzle: () => {
    tone(523, 0.5, 0, "triangle", 0.06);
    tone(659, 0.5, 0.12, "triangle", 0.06);
    tone(784, 0.8, 0.24, "triangle", 0.06);
  },
  celebration: () => {
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 1.6, i * 0.14, "sine", 0.06));
  },
  click: () => tone(880, 0.15, 0, "sine", 0.04),
};

/* ---------- المؤثرات ---------- */
export function playSfx(name: SfxName) {
  if (!enabled) return;
  if (missing.has(name)) {
    SYNTH[name]();
    return;
  }
  const a = new Audio(`/audio/${name}.mp3`);
  a.volume = 0.55;
  let fellBack = false;
  const fallback = () => {
    if (fellBack) return;
    fellBack = true;
    missing.add(name);
    SYNTH[name]();
  };
  a.addEventListener("error", fallback, { once: true });
  a.play().catch(fallback);
}

/* ---------- موسيقى الخلفية ---------- */
function startPad() {
  const c = getCtx();
  if (!c || padNodes) return;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.06, c.currentTime + 3);
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  const osc = [110, 164.81, 220, 277.18].map((f, i) => {
    const o = c.createOscillator();
    o.type = i % 2 ? "triangle" : "sine";
    o.frequency.value = f;
    o.connect(filter);
    o.start();
    return o;
  });
  filter.connect(gain).connect(c.destination);
  padNodes = { osc, gain, filter };
}

function stopPad() {
  if (!padNodes || !ctx) return;
  const { gain } = padNodes;
  gain.gain.cancelScheduledValues(ctx.currentTime);
  gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2);
  const ref = padNodes;
  padNodes = null;
  setTimeout(() => {
    ref.osc.forEach((o) => {
      try {
        o.stop();
      } catch {
        /* already stopped */
      }
    });
    ref.gain.disconnect();
  }, 1400);
}

function startMusic() {
  if (!musicEl && !missing.has("music")) {
    musicEl = new Audio("/audio/music.mp3");
    musicEl.loop = true;
    musicEl.volume = 0.35;
    musicEl.addEventListener("error", () => {
      missing.add("music");
      musicEl = null;
      if (enabled) startPad();
    });
  }
  if (musicEl && !missing.has("music")) {
    musicEl.play().catch(() => {
      musicEl = null;
      missing.add("music");
      startPad();
    });
  } else {
    startPad();
  }
}

function stopMusic() {
  if (musicEl) {
    musicEl.pause();
  }
  stopPad();
}

export function isSoundOn() {
  return enabled;
}

export function setSoundOn(value: boolean) {
  enabled = value;
  if (enabled) {
    getCtx();
    startMusic();
    playSfx("click");
  } else {
    stopMusic();
  }
  listeners.forEach((fn) => fn(enabled));
}

export function onSoundChange(fn: (v: boolean) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
