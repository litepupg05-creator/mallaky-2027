import { useState } from "react";
import { FINALE } from "../../data/content";
import { playSfx } from "../../lib/audio";
import { emit } from "../../lib/events";
import { Reveal, WordReveal } from "../ui";

/* المشهد الأخير: القلب من النجوم في السما + الرسالة الكبيرة */
export default function Finale() {
  const [lastShown, setLastShown] = useState(false);

  const celebrate = () => {
    playSfx("celebration");
    emit("fireworks", { big: true });
    emit("gold");
    emit("petals");
    setLastShown(true);
  };

  return (
    <section id="finale" className="scene scene-finale">
      <div className="finale-inner">
        <Reveal>
          <p className="eyebrow">آخر حاجة ليكي الليلة</p>
        </Reveal>
        <h2 className="finale-title display-title">
          <WordReveal text={FINALE.title} step={110} />
        </h2>
        <Reveal delay={200}>
          <p className="finale-big script-text">{FINALE.big}</p>
        </Reveal>

        <Reveal delay={250}>
          <div className="finale-letter glass">
            {FINALE.long.split("\n").map((line, i) => (
              <p key={i} className="finale-line">
                {line}
              </p>
            ))}
          </div>
        </Reveal>

        <Reveal delay={300}>
          <div className="finale-cta">
            <button type="button" className="btn-gold btn-xl" onClick={celebrate}>
              <span>{FINALE.button}</span>
            </button>
          </div>
        </Reveal>

        <div className={`last-message glass ${lastShown ? "is-shown" : ""}`} aria-live="polite">
          <p className="last-title script-text">{FINALE.lastTitle}</p>
          {FINALE.last.split("\n").map((line, i) => (
            <p key={i} className="last-line">
              {line}
            </p>
          ))}
          <p className="last-year display-title">{FINALE.lastYear}</p>
        </div>

        <p className="finale-footer">{FINALE.footer}</p>
      </div>
    </section>
  );
}
