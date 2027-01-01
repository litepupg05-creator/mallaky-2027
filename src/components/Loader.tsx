import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { LOADING } from "../data/content";

interface Props {
  onDone: () => void;
}

/* شاشة التحميل: نجمة ذهبية + نص + شريط تقدم */
export default function Loader({ onDone }: Props) {
  const [pct, setPct] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const duration = 2800;
    const start = performance.now();
    let raf = 0;
    let finished = false;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = p < 1 ? 1 - Math.pow(1 - p, 2.4) : 1;
      setPct(Math.round(eased * 100));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else if (!finished) {
        finished = true;
        window.setTimeout(() => {
          if (!rootRef.current) return doneRef.current();
          gsap.to(rootRef.current, {
            opacity: 0,
            scale: 1.04,
            filter: "blur(10px)",
            duration: 1.4,
            ease: "power2.inOut",
            onComplete: () => doneRef.current(),
          });
        }, 350);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div ref={rootRef} className="loader" role="status" aria-live="polite">
      <div className="loader-glow" />
      <div className="loader-star-wrap">
        <div className="loader-ring" />
        <svg className="loader-star" viewBox="0 0 100 100" aria-hidden="true">
          <defs>
            <linearGradient id="gold-star" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#F3DDA6" />
              <stop offset="0.5" stopColor="#D8B878" />
              <stop offset="1" stopColor="#8A6A36" />
            </linearGradient>
          </defs>
          <path
            d="M50 4 L61 38 L96 38 L68 59 L79 94 L50 73 L21 94 L32 59 L4 38 L39 38 Z"
            fill="url(#gold-star)"
          />
        </svg>
      </div>
      <p className="loader-text">{LOADING.text}</p>
      <div className="loader-bar" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>
      <p className="loader-pct">
        {LOADING.pct} · {pct.toLocaleString("ar-EG")}٪
      </p>
    </div>
  );
}
