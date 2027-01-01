import { useEffect, useRef } from "react";
import { CinematicWorld, type WorldMode } from "../three/world";

interface Props {
  mode: WorldMode;
}

/* خلفية ثلاثية الأبعاد ثابتة بتتغير حسب السكشن الحالي */
export default function CinematicBackground({ mode }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<CinematicWorld | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    let world: CinematicWorld | null = null;
    try {
      world = new CinematicWorld(containerRef.current);
      world.setMode(mode);
    } catch (err) {
      console.warn("WebGL unavailable, showing static background", err);
      world = null;
    }
    worldRef.current = world;
    return () => {
      world?.dispose();
      worldRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    worldRef.current?.setMode(mode);
  }, [mode]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none"
      style={{ background: "radial-gradient(ellipse at 70% 20%, #1C1534 0%, #080B19 55%, #09090D 100%)" }}
      aria-hidden="true"
    />
  );
}
