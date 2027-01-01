import { emit } from "../../lib/events";
import { playSfx } from "../../lib/audio";
import { WELCOME } from "../../data/content";
import { Reveal, WordReveal } from "../ui";

interface Props {
  onNext: () => void;
}

/* المشهد التاني: الحديقة والسنة الجديدة */
export default function Welcome({ onNext }: Props) {
  const fireworks = () => {
    playSfx("celebration");
    emit("fireworks", { big: true });
    emit("gold");
  };

  return (
    <section id="welcome" className="scene scene-welcome">
      <div className="welcome-inner">
        <Reveal>
          <p className="eyebrow">مرحباً بيكي في</p>
        </Reveal>

        <div className="year-wrap" aria-label={WELCOME.year}>
          {WELCOME.year.split("").map((ch, i) => (
            <span
              key={i}
              className="year-digit"
              style={{ animationDelay: `${0.2 + i * 0.18}s` }}
            >
              {ch}
            </span>
          ))}
          <span className="year-shine" aria-hidden="true" />
        </div>

        <h2 className="welcome-title display-title">
          <WordReveal text={WELCOME.title} baseDelay={200} step={110} />
        </h2>

        <Reveal delay={300}>
          <p className="welcome-body">{WELCOME.body}</p>
        </Reveal>

        <Reveal delay={450}>
          <div className="welcome-actions">
            <button type="button" className="btn-ghost" onClick={fireworks}>
              <span className="spark" aria-hidden="true">✦</span>
              {WELCOME.button}
            </button>
            <button type="button" className="btn-gold" onClick={onNext}>
              <span>{WELCOME.next}</span>
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
