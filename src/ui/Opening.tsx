import { useEffect, useRef, useState } from "react";
import { LogoMark } from "./Logo";
import { Hero3D } from "../three/Hero3D";
import { motionOn, useStore } from "../store";

/*
  Opening, about 3.3 s, in two acts.
  1. The old Vouch opening: 3D invoices and coins fly in.
  2. Then, as the invoices fall back: scam bait (fake texts) floats in and breaks apart,
  a scan line sweeps the screen, the noise gathers into one clean signal
  line, the Unbait tile lights up, the name rises letter by letter, and the
  screen opens like curtains. Canvas draws the dots, beam and wave; CSS
  does the rest. Any key, a tap or "Skip" ends it.
*/
const BAIT = [
  { en: "Our bank details changed", x: 9, y: 22 },
  { en: "Duplicate invoice", x: 66, y: 17 },
  { en: "Wrong GST type", x: 74, y: 68 },
  { en: "VAT on a cross-border sale", x: 7, y: 72 },
  { en: "Billed 120, delivered 100", x: 40, y: 82 },
];
const COLORS = ["#8d75e6", "#60c7d7", "#efa3c2", "#91d9bc", "#8aaefa"];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (v: number) => 1 - Math.pow(1 - clamp(v), 3);

function lowEnd() {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return innerWidth < 600 || (n.hardwareConcurrency ?? 8) <= 4 || (n.deviceMemory ?? 8) <= 4 || !!n.connection?.saveData;
}

function useCanvas(ref: React.RefObject<HTMLCanvasElement | null>, on: boolean) {
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!on || !canvas || !g) return;
    let seed = 1457;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const dots = Array.from({ length: lowEnd() ? 40 : 90 }, (_, i) => ({ x: 0.04 + rnd() * 0.92, y: 0.07 + rnd() * 0.86, r: 1.2 + rnd() * 2.2, c: COLORS[i % COLORS.length], d: rnd() * 6.28 }));
    let w = 0,
      h = 0,
      raf = 0;
    const t0 = performance.now();
    const size = () => {
      const k = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth;
      h = innerHeight;
      canvas.width = Math.round(w * k);
      canvas.height = Math.round(h * k);
      g.setTransform(k, 0, 0, k, 0, 0);
    };
    const draw = (now: number) => {
      const t0s = (now - t0) / 1000;
      // Act two starts once the invoices have landed.
      const t = t0s - 0.85;
      g.clearRect(0, 0, w, h);
      const gather = ease((t - 0.62) / 0.82);
      const vanish = 1 - ease((t - 1.8) / 0.43);
      const mid = h * 0.5;
      dots.forEach((p, i) => {
        const tx = w * (0.13 + (i / Math.max(1, dots.length - 1)) * 0.74);
        const sx = p.x * w + Math.sin(t * 2 + p.d) * 7;
        const sy = p.y * h + Math.cos(t * 1.7 + p.d) * 7;
        g.globalAlpha = clamp((0.55 + Math.sin(t0s * 5 + p.d) * 0.2) * vanish * clamp(t0s / 0.4));
        g.fillStyle = p.c;
        g.beginPath();
        g.arc(sx + (tx - sx) * gather, sy + (mid - sy) * gather, p.r * (1 - gather * 0.45), 0, 6.283);
        g.fill();
      });
      g.globalAlpha = 1;
      if (t >= 0.58 && t < 1.55) {
        const x = -w * 0.15 + ease((t - 0.58) / 0.92) * w * 1.3;
        const trail = g.createLinearGradient(x - 110, 0, x + 22, 0);
        trail.addColorStop(0, "#8d75e600");
        trail.addColorStop(0.72, "#9a84ff45");
        trail.addColorStop(1, "#e5ddffcc");
        g.fillStyle = trail;
        g.fillRect(x - 110, 0, 132, h);
        g.fillStyle = "#f5f0ff";
        g.fillRect(x, 0, 2, h);
      }
      if (t > 0.86 && t < 2.22) {
        const appear = ease((t - 0.86) / 0.54);
        const contract = ease((t - 1.72) / 0.45);
        const half = w * 0.37 * (1 - contract);
        const a = w / 2 - half,
          b = w / 2 + half;
        const grad = g.createLinearGradient(a, 0, Math.max(a + 1, b), 0);
        grad.addColorStop(0, "#554bd8");
        grad.addColorStop(0.53, "#9d61eb");
        grad.addColorStop(1, "#43c4d6");
        for (const [lw, al] of [
          [18, 0.08],
          [9, 0.16],
          [3.2, 1],
        ] as const) {
          g.globalAlpha = appear * al * (1 - contract * 0.65);
          g.strokeStyle = grad;
          g.lineWidth = lw;
          g.lineCap = "round";
          g.beginPath();
          const len = (b - a) * appear;
          for (let s = 0; s <= 48; s++) {
            const x = a + (len * s) / 48;
            const y = mid + Math.sin(s * 0.54) * (12 + Math.sin(s * 0.18) * 5) * (1 - contract);
            if (s) g.lineTo(x, y);
            else g.moveTo(x, y);
          }
          g.stroke();
        }
        g.globalAlpha = 1;
        if (t > 1.5 && t < 2.08) {
          const px = a + ((t - 1.5) / 0.58) * Math.max(1, b - a);
          const pulse = g.createRadialGradient(px, mid, 0, px, mid, 34);
          pulse.addColorStop(0, "#ffffffd9");
          pulse.addColorStop(0.25, "#b8a7ff99");
          pulse.addColorStop(1, "#b8a7ff00");
          g.fillStyle = pulse;
          g.beginPath();
          g.arc(px, mid, 34, 0, 6.283);
          g.fill();
        }
      }
      if (t < 2.7) raf = requestAnimationFrame(draw);
    };
    size();
    addEventListener("resize", size);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", size);
    };
  }, [ref, on]);
}

export function Opening() {
  const intro = useStore((s) => s.prefs.intro);
  const [show, setShow] = useState(() => intro && motionOn() && !navigator.webdriver);
  if (!show) return null;
  return <Run onDone={() => setShow(false)} />;
}

function Run({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const [act2, setAct2] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  useCanvas(canvas, !leaving);
  const finish = useRef<(quick?: boolean) => void>(() => {});
  useEffect(() => {
    let ended = false;
    const timers: number[] = [];
    finish.current = (quick = false) => {
      if (ended) return;
      ended = true;
      setLeaving(true);
      timers.push(window.setTimeout(() => done.current(), quick ? 200 : 760));
    };
    timers.push(window.setTimeout(() => setAct2(true), 1250));
    timers.push(window.setTimeout(() => finish.current(), 3550));
    const key = () => finish.current(true);
    addEventListener("keydown", key);
    try {
      sessionStorage.setItem("vouch.intro", "1");
    } catch {
      /* ignore */
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      timers.forEach(clearTimeout);
      removeEventListener("keydown", key);
      document.body.style.overflow = prev;
    };
  }, []);
  const word = "Vouch";
  const bait = lowEnd() ? BAIT.slice(0, 3) : BAIT;
  return (
    <div className={`aintro ${act2 ? "act2" : ""} ${leaving ? "leaving" : ""}`} onClick={() => finish.current(true)} role="presentation" data-testid="intro">
      <div className="aintro-curtain left" />
      <div className="aintro-curtain right" />
      <div className="aintro-3d" aria-hidden="true">
        <Hero3D intro />
      </div>
      <canvas ref={canvas} className="aintro-canvas" aria-hidden="true" />
      <div className="aintro-bait" aria-hidden="true">
        {bait.map((b, i) => (
          <span key={b.en} style={{ left: `${b.x}%`, top: `${b.y}%`, ["--i" as string]: i }}>
            {b.en}
            <i />
            <i />
            <i />
          </span>
        ))}
      </div>
      <div className="aintro-center" aria-hidden="true">
        <div className="aintro-badge">
          <LogoMark size={84} />
          <span className="aintro-progress" />
        </div>
        <p className="aintro-word">
          {[...word].map((c, i) => (
            <span key={i} className="aintro-mask">
              <span style={{ ["--i" as string]: i }}>{c}</span>
            </span>
          ))}
        </p>
        <p className="aintro-tag">
          Every invoice, checked before you pay.
          <span className="aintro-shimmer" />
        </p>
      </div>
      <button
        className="aintro-skip"
        onClick={(e) => {
          e.stopPropagation();
          finish.current(true);
        }}
      >
        Skip intro <span aria-hidden="true">↗</span>
      </button>
    </div>
  );
}
