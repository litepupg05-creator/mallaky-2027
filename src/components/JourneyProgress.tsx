import { useEffect, useState } from "react";
import { NAV_SECTIONS } from "../data/content";

interface Props {
  active: string;
  onJump: (id: string) => void;
}

/* مؤشر رحلة الحكاية: شريط تقدم فوق + نقط جانبية للتنقل */
export default function JourneyProgress({ active, onJump }: Props) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const activeIndex = Math.max(0, NAV_SECTIONS.findIndex((s) => s.id === active));

  return (
    <>
      <div className="journey-bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>
      <nav className="journey-nav" aria-label="تنقل بين مشاهد الحكاية">
        <div className="journey-line" aria-hidden="true">
          <span style={{ height: `${(activeIndex / (NAV_SECTIONS.length - 1)) * 100}%` }} />
        </div>
        {NAV_SECTIONS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className={`journey-dot ${s.id === active ? "is-active" : ""} ${i < activeIndex ? "is-past" : ""}`}
            onClick={() => onJump(s.id)}
            aria-label={s.label}
            aria-current={s.id === active ? "true" : undefined}
          >
            <span className="journey-label">{s.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
