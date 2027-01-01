import { useCallback, useEffect, useRef, useState } from "react";
import CinematicBackground from "./components/CinematicBackground";
import Loader from "./components/Loader";
import MusicToggle from "./components/MusicToggle";
import JourneyProgress from "./components/JourneyProgress";
import Opening from "./components/scenes/Opening";
import Welcome from "./components/scenes/Welcome";
import Memories from "./components/scenes/Memories";
import Reasons from "./components/scenes/Reasons";
import Letter from "./components/scenes/Letter";
import PuzzleGame from "./components/scenes/PuzzleGame";
import Finale from "./components/scenes/Finale";
import type { WorldMode } from "./three/world";

/* كل مشهد ليه جو مختلف في الخلفية ثلاثية الأبعاد */
const SECTION_MODE: Record<string, WorldMode> = {
  opening: "night",
  welcome: "garden",
  memories: "garden",
  reasons: "night",
  letter: "letter",
  game: "game",
  finale: "final",
};

export default function App() {
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState("opening");
  const cursorRef = useRef<HTMLDivElement>(null);

  const jump = useCallback((id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  /* معرفة المشهد الحالي */
  useEffect(() => {
    if (loading) return;
    const sections = Array.from(document.querySelectorAll<HTMLElement>("section.scene"));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting && en.intersectionRatio >= 0.45) setActive(en.target.id);
        });
      },
      { threshold: [0.45, 0.6, 0.8] }
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [loading]);

  /* إضاءة مؤشر الماوس (وفيها تأثير لمس على الموبايل) */
  useEffect(() => {
    const el = cursorRef.current;
    if (!el) return;
    const move = (e: PointerEvent) => {
      el.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
      el.style.opacity = "1";
    };
    const leave = () => (el.style.opacity = "0");
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div className="app-root">
      <CinematicBackground mode={SECTION_MODE[active] ?? "night"} />
      <div className="grain" aria-hidden="true" />
      <div className="vignette" aria-hidden="true" />
      <div ref={cursorRef} className="cursor-light" aria-hidden="true" />

      {loading && <Loader onDone={() => setLoading(false)} />}

      <JourneyProgress active={active} onJump={jump} />
      <MusicToggle />

      <main className="app-main">
        <Opening onNext={() => jump("welcome")} />
        <Welcome onNext={() => jump("memories")} />
        <Memories />
        <Reasons />
        <Letter />
        <PuzzleGame onUnlock={() => jump("finale")} />
        <Finale />
      </main>
    </div>
  );
}
