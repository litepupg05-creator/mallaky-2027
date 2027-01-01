import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { LETTER } from "../../data/content";
import { Reveal, WordReveal, useInView } from "../ui";

/* مكتوبة بخط اليد: كل فقرة بتتكتب قدام عينيها بحركة حبر ناعمة */
export default function Letter() {
  const { ref: sheetRef, inView } = useInView<HTMLDivElement>(0.3);
  const paraRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const [finished, setFinished] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    if (!inView || startedRef.current) return;
    startedRef.current = true;
    const tl = gsap.timeline({ onComplete: () => setFinished(true) });
    tlRef.current = tl;
    paraRefs.current.forEach((el, i) => {
      if (!el) return;
      const len = LETTER.paragraphs[i].length;
      const dur = Math.min(3.2, Math.max(1.4, len / 110));
      tl.fromTo(
        el,
        { clipPath: "inset(0 100% 0 0)", opacity: 0.2 },
        { clipPath: "inset(0 0% 0 0)", opacity: 1, duration: dur, ease: "power1.inOut" },
        i === 0 ? 0 : ">-0.1"
      );
    });
  }, [inView]);

  useEffect(() => {
    return () => {
      tlRef.current?.kill();
    };
  }, []);

  const skip = () => {
    tlRef.current?.progress(1);
    setFinished(true);
  };

  return (
    <section id="letter" className="scene scene-letter">
      <div className="desk-glow" aria-hidden="true" />
      <div className="section-head">
        <Reveal>
          <p className="eyebrow">مكتوبة بإيدي</p>
        </Reveal>
        <h2 className="section-title display-title">
          <WordReveal text={LETTER.title} step={90} />
        </h2>
      </div>

      <div className="desk">
        <div className="candle" aria-hidden="true">
          <div className="candle-glow" />
          <div className="flame">
            <span className="flame-inner" />
          </div>
          <div className="wick" />
          <div className="wax" />
          <div className="wax-drip" />
        </div>

        <div className="petal-scatter" aria-hidden="true">
          <i style={{ left: "8%", top: "18%", transform: "rotate(18deg)" }} />
          <i style={{ left: "82%", top: "12%", transform: "rotate(-30deg) scale(.8)" }} />
          <i style={{ left: "15%", top: "78%", transform: "rotate(70deg) scale(.9)" }} />
          <i style={{ left: "88%", top: "70%", transform: "rotate(120deg)" }} />
          <i style={{ left: "70%", top: "88%", transform: "rotate(-60deg) scale(.7)" }} />
        </div>

        <div ref={sheetRef} className={`letter-sheet ${inView ? "is-in" : ""}`}>
          <div className="letter-paper">
            {LETTER.paragraphs.map((p, i) => (
              <p
                key={i}
                ref={(el) => {
                  paraRefs.current[i] = el;
                }}
                className={`letter-para ${i === 0 ? "letter-greet" : ""}`}
                style={{ clipPath: "inset(0 100% 0 0)" }}
              >
                {p}
              </p>
            ))}
            <p className="letter-sign script-text">{LETTER.signature}</p>
          </div>
        </div>
      </div>

      <div className="letter-actions">
        {!finished ? (
          <button type="button" className="btn-ghost" onClick={skip}>
            <span className="spark" aria-hidden="true">✦</span>
            {LETTER.readAll}
          </button>
        ) : (
          <span className="letter-done script-text">❤ اتكتبت كلها</span>
        )}
      </div>
    </section>
  );
}
