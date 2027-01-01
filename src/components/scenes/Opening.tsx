import { useRef, useState, type PointerEvent as RPointerEvent } from "react";
import gsap from "gsap";
import { OPENING } from "../../data/content";
import { emit } from "../../lib/events";
import { playSfx } from "../../lib/audio";
import { Reveal, WordReveal } from "../ui";

interface Props {
  onNext: () => void;
}

/* المشهد الأول: ظرف زجاجي بختم ذهبي، وبعد ما يتفتح يظهر الكلام المخفي */
export default function Opening({ onNext }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const flapRef = useRef<HTMLDivElement>(null);
  const sealRef = useRef<HTMLDivElement>(null);
  const letterRef = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);

  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${(-y * 16).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(x * 22).toFixed(2)}deg`);
  };

  const onLeave = () => {
    const el = stageRef.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  const openEnvelope = () => {
    if (opened || busy) return;
    setBusy(true);
    playSfx("envelope");
    const flap = flapRef.current;
    const seal = sealRef.current;
    const letter = letterRef.current;
    if (!flap || !seal || !letter) return;

    gsap.set(flap, { transformPerspective: 900, transformOrigin: "50% 0%" });
    const tl = gsap.timeline({
      onComplete: () => {
        setOpened(true);
        setBusy(false);
      },
    });
    tl.to(seal, { scale: 1.2, duration: 0.25, ease: "power2.out" })
      .to(seal, { scale: 0, opacity: 0, rotate: 60, duration: 0.5, ease: "power2.in" })
      .to(flap, { rotateX: -180, duration: 1.1, ease: "power2.inOut" }, "-=0.15")
      .add(() => {
        emit("gold");
        emit("petals");
      }, "-=0.55")
      .fromTo(
        letter,
        { yPercent: 0, opacity: 0, scale: 0.92 },
        { yPercent: -82, opacity: 1, scale: 1, duration: 1.4, ease: "power3.out" },
        "-=0.6"
      );
  };

  return (
    <section id="opening" className="scene scene-opening">
      <div className={`opening-kicker ${opened ? "is-hidden" : ""}`}>
        <Reveal>
          <span className="kicker-year">{OPENING.kicker}</span>
        </Reveal>
      </div>

      <div
        ref={stageRef}
        className="envelope-stage"
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        style={{ ["--rx" as string]: "0deg", ["--ry" as string]: "0deg" }}
      >
        <div className={`envelope ${opened ? "is-open" : ""}`}>
          <div className="env-back" />
          <div ref={letterRef} className="env-letter" style={{ opacity: 0 }}>
            <span className="env-letter-kicker">{OPENING.hiddenKicker}</span>
            <p className="script-text">{OPENING.hidden}</p>
            <p className="env-letter-sign">بحبك يا ملاكي ❤️</p>
          </div>
          <div ref={flapRef} className="env-flap" />
          <div className="env-front">
            <p className="env-front-title">{OPENING.title}</p>
          </div>
          <div ref={sealRef} className="env-seal" aria-hidden="true">
            <svg viewBox="0 0 40 40" width="26" height="26">
              <path
                d="M20 34 C 6 24, 4 18, 8 12 C 12 7, 18 8, 20 13 C 22 8, 28 7, 32 12 C 36 18, 34 24, 20 34 Z"
                fill="#2a1c1a"
                opacity="0.85"
              />
            </svg>
          </div>
          <div className="env-glint" aria-hidden="true" />
        </div>
      </div>

      <div className="opening-copy">
        <h1 className="opening-title display-title">
          <WordReveal text={OPENING.title} baseDelay={300} step={120} />
        </h1>
        <p className="opening-line">
          <WordReveal text={OPENING.line} baseDelay={700} step={90} />
        </p>
        <p className="opening-line gold-text">
          <WordReveal text={OPENING.line2} baseDelay={1100} step={80} />
        </p>

        <div className="opening-actions">
          {!opened ? (
            <button type="button" className="btn-gold" onClick={openEnvelope} disabled={busy}>
              <span>{OPENING.button}</span>
            </button>
          ) : (
            <div className="reveal is-in opening-after">
              <p className="opening-hidden-note">اتفتحت الهدية ❤️</p>
              <button type="button" className="btn-gold" onClick={onNext}>
                <span>{OPENING.next}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
