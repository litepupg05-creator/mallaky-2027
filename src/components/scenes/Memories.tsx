import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { MEMORIES, MEMORIES_INTRO } from "../../data/content";
import { playSfx } from "../../lib/audio";
import { Reveal, WordReveal } from "../ui";

const N = MEMORIES.length;

/* أقصر مسافة دائرية بين الكارت والكارت النشط */
function circularOffset(i: number, active: number) {
  let r = (((i - active) % N) + N) % N;
  if (r > N / 2) r -= N;
  return r;
}

export default function Memories() {
  const [active, setActive] = useState(0);
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const [broken, setBroken] = useState<Record<number, boolean>>({});
  const [lightbox, setLightbox] = useState<number | null>(null);
  const dragStart = useRef<{ x: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const lbStart = useRef<number | null>(null);
  const lbSwiped = useRef(false);

  const next = useCallback(() => {
    setActive((a) => (a + 1) % N);
    setFlipped({});
  }, []);
  const prev = useCallback(() => {
    setActive((a) => (a - 1 + N) % N);
    setFlipped({});
  }, []);

  /* كيبورد داخل الفيوور */
  useEffect(() => {
    if (lightbox === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
      if (e.key === "ArrowLeft") setLightbox((i) => (i === null ? null : (i + 1) % N));
      if (e.key === "ArrowRight") setLightbox((i) => (i === null ? null : (i - 1 + N) % N));
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [lightbox]);

  const onStageDown = (e: RPointerEvent<HTMLDivElement>) => {
    dragStart.current = { x: e.clientX, moved: false };
    suppressClick.current = false;
  };
  const onStageMove = (e: RPointerEvent<HTMLDivElement>) => {
    const s = dragStart.current;
    if (!s) return;
    if (Math.abs(e.clientX - s.x) > 10) s.moved = true;
  };
  const onStageUp = (e: RPointerEvent<HTMLDivElement>) => {
    const s = dragStart.current;
    dragStart.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 45) {
      suppressClick.current = true;
      if (dx < 0) next();
      else prev();
    }
  };

  const onCardClick = (i: number) => {
    if (suppressClick.current) return;
    if (i !== active) {
      setActive(i);
      setFlipped({});
      return;
    }
    setFlipped((f) => {
      const becoming = !f[i];
      if (becoming) playSfx("photo");
      return { ...f, [i]: becoming };
    });
  };

  const onTilt = (e: RPointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--tx", `${(-y * 12).toFixed(2)}deg`);
    el.style.setProperty("--ty", `${(x * 14).toFixed(2)}deg`);
  };
  const onTiltEnd = (e: RPointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty("--tx", "0deg");
    e.currentTarget.style.setProperty("--ty", "0deg");
  };

  const openLightbox = (i: number) => {
    playSfx("photo");
    lbStart.current = null;
    setLightbox(i);
  };

  const lbItem = lightbox !== null ? MEMORIES[lightbox] : null;

  return (
    <section id="memories" className="scene scene-memories">
      <div className="section-head">
        <Reveal>
          <p className="eyebrow">ذكرياتنا</p>
        </Reveal>
        <h2 className="section-title display-title">
          <WordReveal text={MEMORIES_INTRO.title} step={100} />
        </h2>
        <Reveal delay={200}>
          <p className="section-sub">{MEMORIES_INTRO.subtitle}</p>
        </Reveal>
      </div>

      <div
        className="gallery-stage"
        onPointerDown={onStageDown}
        onPointerMove={onStageMove}
        onPointerUp={onStageUp}
        onPointerCancel={() => (dragStart.current = null)}
      >
        {MEMORIES.map((m, i) => {
          const d = circularOffset(i, active);
          const ad = Math.abs(d);
          const visible = ad <= 3;
          const isActive = d === 0;
          const isFlipped = Boolean(flipped[i]) && isActive;
          return (
            <div
              key={m.file}
              className={`mem-card ${isActive ? "is-active" : ""}`}
              style={{
                transform: `translate3d(calc(${d} * var(--shift)), 0, ${-ad * 200}px) rotateY(${-d * 34}deg) scale(${1 - ad * 0.1})`,
                opacity: visible ? 1 - ad * 0.22 : 0,
                zIndex: 50 - ad,
                pointerEvents: visible ? "auto" : "none",
                filter: isActive ? "none" : `blur(${ad * 0.6}px) saturate(${1 - ad * 0.15})`,
              }}
              onClick={() => onCardClick(i)}
              onPointerMove={isActive ? onTilt : undefined}
              onPointerLeave={isActive ? onTiltEnd : undefined}
              role="button"
              tabIndex={visible ? 0 : -1}
              aria-label={`${m.title}: ${m.caption}`}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onCardClick(i);
                }
              }}
            >
              <div className="mem-tilt">
                <div className={`mem-flip ${isFlipped ? "is-flipped" : ""}`}>
                  <div className="mem-face mem-front">
                    <div className="frame-glass">
                      {visible && !broken[i] ? (
                        <img
                          src={`/photos/${m.file}`}
                          alt={m.caption}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          onError={() => setBroken((b) => ({ ...b, [i]: true }))}
                        />
                      ) : (
                        <div className="mem-placeholder">
                          <span className="mem-placeholder-heart">❤</span>
                          <span>{m.title}</span>
                          <small>public/photos/{m.file}</small>
                        </div>
                      )}
                      <div className="frame-sheen" aria-hidden="true" />
                    </div>
                    <span className="mem-tag">{m.title}</span>
                  </div>

                  <div className="mem-face mem-back">
                    <div className="mem-back-inner">
                      <span className="mem-tag">{m.title}</span>
                      <p className="script-text mem-caption">{m.caption}</p>
                      <div className="mem-back-actions">
                        <button
                          type="button"
                          className="btn-mini"
                          onClick={(e) => {
                            e.stopPropagation();
                            openLightbox(i);
                          }}
                        >
                          {MEMORIES_INTRO.expand}
                        </button>
                        <button
                          type="button"
                          className="btn-mini ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFlipped((f) => ({ ...f, [i]: false }));
                          }}
                        >
                          {MEMORIES_INTRO.flip}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="gallery-controls">
        <button type="button" className="round-btn" onClick={next} aria-label="الصورة اللي بعدها">
          <span aria-hidden="true">›</span>
        </button>
        <div className="gallery-dots" role="tablist" aria-label="اختاري صورة">
          {MEMORIES.map((m, i) => (
            <button
              key={m.file}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={m.title}
              className={`dot ${i === active ? "is-on" : ""}`}
              onClick={() => {
                setActive(i);
                setFlipped({});
              }}
            />
          ))}
        </div>
        <button type="button" className="round-btn" onClick={prev} aria-label="الصورة اللي قبلها">
          <span aria-hidden="true">‹</span>
        </button>
      </div>
      <p className="gallery-count">
        {(active + 1).toLocaleString("ar-EG")} / {N.toLocaleString("ar-EG")}
      </p>
      <p className="gallery-hint">{MEMORIES_INTRO.hint}</p>

      {lbItem && lightbox !== null && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={lbItem.title}
          onClick={() => {
            if (lbSwiped.current) {
              lbSwiped.current = false;
              return;
            }
            setLightbox(null);
          }}
          onPointerDown={(e) => {
            lbStart.current = e.clientX;
            lbSwiped.current = false;
          }}
          onPointerUp={(e) => {
            if (lbStart.current === null) return;
            const dx = e.clientX - lbStart.current;
            lbStart.current = null;
            if (Math.abs(dx) > 50) {
              lbSwiped.current = true;
              setLightbox((i) => (i === null ? null : dx < 0 ? (i + 1) % N : (i - 1 + N) % N));
            }
          }}
        >
          <div className="lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="lb-close" onClick={() => setLightbox(null)} aria-label={MEMORIES_INTRO.close}>
              ×
            </button>
            <div className="lb-frame">
              {!broken[lightbox] ? (
                <img
                  key={lbItem.file}
                  src={`/photos/${lbItem.file}`}
                  alt={lbItem.caption}
                  decoding="async"
                  draggable={false}
                  onError={() => setBroken((b) => ({ ...b, [lightbox]: true }))}
                />
              ) : (
                <div className="mem-placeholder big">
                  <span className="mem-placeholder-heart">❤</span>
                  <span>{lbItem.title}</span>
                  <small>public/photos/{lbItem.file}</small>
                </div>
              )}
            </div>
            <p className="script-text lb-caption">{lbItem.caption}</p>
            <div className="lb-nav">
              <button type="button" className="round-btn" onClick={() => setLightbox((i) => (i === null ? null : (i - 1 + N) % N))} aria-label="اللي قبلها">
                ‹
              </button>
              <span className="lb-count">
                {(lightbox + 1).toLocaleString("ar-EG")} / {N.toLocaleString("ar-EG")}
              </span>
              <button type="button" className="round-btn" onClick={() => setLightbox((i) => (i === null ? null : (i + 1) % N))} aria-label="اللي بعدها">
                ›
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
