import { useEffect, useMemo, useRef, useState } from "react";
import { GAME } from "../../data/content";
import { playSfx } from "../../lib/audio";
import { emit } from "../../lib/events";
import { Reveal, WordReveal } from "../ui";

interface Props {
  onUnlock: () => void;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface MemCard {
  id: number;
  sym: string;
  open: boolean;
  matched: boolean;
}

export default function PuzzleGame({ onUnlock }: Props) {
  const [stage, setStage] = useState(0); // 0,1,2
  const [cleared, setCleared] = useState(false);
  const [won, setWon] = useState(false);
  const [message, setMessage] = useState("");
  const [runKey, setRunKey] = useState(0);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    return () => timers.current.forEach((t) => window.clearTimeout(t));
  }, []);

  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(fn, ms);
    timers.current.push(t);
  };

  const celebrate = () => {
    playSfx("puzzle");
    emit("gold");
  };

  const restart = () => {
    setStage(0);
    setCleared(false);
    setWon(false);
    setMessage("");
    setRunKey((k) => k + 1);
  };

  const nextStage = () => {
    setCleared(false);
    setMessage("");
    setStage((s) => s + 1);
  };

  const onStageCleared = (msg: string) => {
    celebrate();
    setMessage(msg);
    setCleared(true);
  };

  const progressPct = won ? 100 : (stage + (cleared ? 1 : 0)) / 3 * 100;

  return (
    <section id="game" className="scene scene-game">
      <div className="section-head">
        <Reveal>
          <p className="eyebrow">لعبة صغيرة ليكي</p>
        </Reveal>
        <h2 className="section-title display-title">
          <WordReveal text={GAME.title} step={100} />
        </h2>
        <Reveal delay={150}>
          <p className="section-sub">{GAME.intro}</p>
        </Reveal>
      </div>

      <div className="game-card glass">
        <ol className="game-steps" aria-label="تقدم اللعبة">
          {GAME.stages.map((label, i) => {
            const done = won || i < stage || (i === stage && cleared);
            const current = !won && i === stage;
            return (
              <li key={label} className={`game-step ${done ? "is-done" : ""} ${current ? "is-current" : ""}`}>
                <span className="game-step-num">{done ? "✓" : (i + 1).toLocaleString("ar-EG")}</span>
                <span className="game-step-label">{label}</span>
              </li>
            );
          })}
        </ol>
        <div className="game-progress" aria-hidden="true">
          <span style={{ width: `${progressPct}%` }} />
        </div>

        <div className="game-body" key={`${stage}-${runKey}`}>
          {won ? (
            <div className="game-won">
              <p className="won-title script-text">{GAME.success}</p>
              <p className="won-sub">{GAME.successSub}</p>
              <div className="game-actions">
                <button type="button" className="btn-gold" onClick={onUnlock}>
                  <span>{GAME.unlock}</span>
                </button>
                <button type="button" className="btn-ghost" onClick={restart}>
                  {GAME.replay}
                </button>
              </div>
            </div>
          ) : stage === 0 ? (
            <StageOne
              disabled={cleared}
              onCleared={() => onStageCleared(GAME.stage1Cleared)}
              setMessage={setMessage}
              later={later}
            />
          ) : stage === 1 ? (
            <StageTwo
              disabled={cleared}
              onCleared={() => onStageCleared(GAME.stage2Done)}
              later={later}
            />
          ) : (
            <StageThree
              onSolved={() => {
                celebrate();
                emit("fireworks", { big: true });
                playSfx("celebration");
                setWon(true);
              }}
            />
          )}

          {message && !won && (
            <p className="game-msg" role="status">
              {message}
            </p>
          )}

          {cleared && !won && stage < 2 && (
            <div className="game-actions">
              <button type="button" className="btn-gold" onClick={nextStage}>
                <span>{GAME.next}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------- المرحلة 1: لقي المختلف ---------- */
function StageOne({
  disabled,
  onCleared,
  setMessage,
  later,
}: {
  disabled: boolean;
  onCleared: () => void;
  setMessage: (m: string) => void;
  later: (fn: () => void, ms: number) => void;
}) {
  const [round, setRound] = useState(0);
  const [bad, setBad] = useState<number | null>(null);
  const [good, setGood] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const TILES = 12;
  const r = GAME.stage1Rounds[round];

  const oddIdx = useMemo(() => Math.floor(Math.random() * TILES), [round]);
  const rots = useMemo(() => Array.from({ length: TILES }, () => Math.round((Math.random() - 0.5) * 50)), [round]);

  const tap = (i: number) => {
    if (locked || disabled) return;
    if (i === oddIdx) {
      setGood(i);
      setLocked(true);
      playSfx("puzzle");
      emit("gold");
      setMessage(GAME.stage1Good);
      later(() => {
        if (round < GAME.stage1Rounds.length - 1) {
          setRound((x) => x + 1);
          setGood(null);
          setLocked(false);
          setMessage(GAME.stage1Next);
        } else {
          onCleared();
        }
      }, 1100);
    } else {
      setBad(i);
      setMessage(GAME.stage1Wrong);
      later(() => setBad(null), 450);
    }
  };

  return (
    <div className="puzzle-stage">
      <p className="puzzle-hint">
        {GAME.stage1Hints[round]} <span className="round-count">({(round + 1).toLocaleString("ar-EG")} / {GAME.stage1Rounds.length.toLocaleString("ar-EG")})</span>
      </p>
      <div className="tile-grid">
        {Array.from({ length: TILES }, (_, i) => {
          const isOdd = i === oddIdx;
          const sym = isOdd ? r.odd : r.base;
          return (
            <button
              key={`${round}-${i}`}
              type="button"
              className={`tile ${good === i ? "is-good" : ""} ${bad === i ? "is-bad" : ""}`}
              style={{ animationDelay: `${i * 40}ms`, ["--rot" as string]: `${rots[i]}deg` }}
              onClick={() => tap(i)}
              aria-label="اختاري"
            >
              <span className="tile-sym">{sym}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- المرحلة 2: طابقي الرموز ---------- */
function StageTwo({
  disabled,
  onCleared,
  later,
}: {
  disabled: boolean;
  onCleared: () => void;
  later: (fn: () => void, ms: number) => void;
}) {
  const [cards, setCards] = useState<MemCard[]>(() =>
    shuffle([...GAME.stage2Symbols, ...GAME.stage2Symbols]).map((sym, id) => ({ id, sym, open: false, matched: false }))
  );
  const [openIds, setOpenIds] = useState<number[]>([]);
  const busy = useRef(false);
  const doneRef = useRef(false);

  const flip = (id: number) => {
    if (disabled || busy.current) return;
    const card = cards[id];
    if (!card || card.open || card.matched) return;
    playSfx("star");
    const nextOpen = [...openIds, id];
    setCards((cs) => cs.map((c) => (c.id === id ? { ...c, open: true } : c)));
    if (nextOpen.length < 2) {
      setOpenIds(nextOpen);
      return;
    }
    busy.current = true;
    setOpenIds([]);
    const [a, b] = nextOpen;
    const same = cards[a].sym === cards[b].sym;
    later(() => {
      setCards((cs) =>
        cs.map((c) =>
          c.id === a || c.id === b ? { ...c, open: same, matched: same ? true : c.matched } : c
        )
      );
      busy.current = false;
      if (same) {
        playSfx("puzzle");
        emit("gold");
      }
    }, same ? 350 : 850);
  };

  useEffect(() => {
    if (cards.length && cards.every((c) => c.matched) && !doneRef.current) {
      doneRef.current = true;
      later(onCleared, 900);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards]);

  return (
    <div className="puzzle-stage">
      <p className="puzzle-hint">{GAME.stage2Hint}</p>
      <div className="memory-grid">
        {cards.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`mem-tile ${c.open || c.matched ? "is-open" : ""} ${c.matched ? "is-matched" : ""}`}
            onClick={() => flip(c.id)}
            aria-label="كارت"
          >
            <span className="mem-tile-inner">
              <span className="mem-tile-back" aria-hidden="true">✦</span>
              <span className="mem-tile-front">{c.sym}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- المرحلة 3: اللغز والقفل ---------- */
function StageThree({ onSolved }: { onSolved: () => void }) {
  const [answered, setAnswered] = useState(false);
  const [riddleWrong, setRiddleWrong] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [shake, setShake] = useState(false);
  const [msg, setMsg] = useState("");

  const pickAnswer = (i: number) => {
    if (i === GAME.stage3Riddle.answer) {
      setAnswered(true);
      setMsg("");
      playSfx("puzzle");
    } else {
      setRiddleWrong(i);
      setMsg(GAME.stage3Wrong);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim() === GAME.stage3Code) {
      setMsg("");
      onSolved();
    } else {
      setShake(true);
      setMsg(GAME.stage3Wrong);
      window.setTimeout(() => setShake(false), 500);
    }
  };

  return (
    <div className="puzzle-stage">
      {!answered ? (
        <>
          <p className="riddle-q script-text">{GAME.stage3Riddle.q}</p>
          <div className="riddle-options">
            {GAME.stage3Riddle.options.map((o, i) => (
              <button
                key={o}
                type="button"
                className={`riddle-opt ${riddleWrong === i ? "is-bad" : ""}`}
                onClick={() => pickAnswer(i)}
              >
                {o}
              </button>
            ))}
          </div>
        </>
      ) : (
        <form className={`lock-form ${shake ? "is-shake" : ""}`} onSubmit={submit}>
          <p className="puzzle-hint">{GAME.stage3Hint}</p>
          <div className="lock-row">
            <input
              className="lock-input"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
              aria-label="الكود"
              placeholder="• • • •"
            />
          </div>
          <button type="submit" className="btn-gold" disabled={code.length < 4}>
            <span>افتحي القفل</span>
          </button>
        </form>
      )}
      {msg && <p className="game-msg" role="status">{msg}</p>}
    </div>
  );
}
