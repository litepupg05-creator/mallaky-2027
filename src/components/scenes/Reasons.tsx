import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { REASONS, REASONS_INTRO } from "../../data/content";
import { playSfx } from "../../lib/audio";
import { Reveal, WordReveal } from "../ui";

const TOTAL = REASONS.length;
const GOLD = new THREE.Color("#D8B878");
const IVORY = new THREE.Color("#F6EBDD");

function glowTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.2, "rgba(255,255,255,0.8)");
  grd.addColorStop(0.5, "rgba(255,255,255,0.18)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* محرك الكونستيليشن: 30 نجمة في الفراغ + تفاعل بالمس والسحب */
class Constellation {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private group = new THREE.Group();
  private sprites: THREE.Sprite[] = [];
  private tex: THREE.CanvasTexture;
  private raycaster = new THREE.Raycaster();
  private ro: ResizeObserver;
  private raf = 0;
  private alive = true;
  private visible = true;
  private dragging = false;
  private downX = 0;
  private downY = 0;
  private lastX = 0;
  private moved = 0;
  private spin = 0.1;
  private sparkles: { pts: THREE.Points; dirs: Float32Array; start: THREE.Vector3; t: number }[] = [];
  private disposables: { dispose(): void }[] = [];
  private last = performance.now();
  private elapsed = 0;
  private observer: IntersectionObserver;

  constructor(private container: HTMLElement, private onPick: (i: number) => void) {
    this.tex = glowTex();
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.domElement.className = "constellation-canvas";
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    this.camera.position.set(0, 0, 22);
    this.scene.add(this.group);

    this.buildStars();
    this.buildDust();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.observer = new IntersectionObserver(([e]) => (this.visible = e.isIntersecting), { threshold: 0 });
    this.observer.observe(container);

    const c = this.renderer.domElement;
    c.addEventListener("pointerdown", this.down);
    c.addEventListener("pointermove", this.move);
    c.addEventListener("pointerup", this.up);
    c.addEventListener("pointercancel", this.cancel);
    c.addEventListener("pointerleave", this.cancel);

    this.resize();
    this.raf = requestAnimationFrame(this.loop);
  }

  private buildStars() {
    const pts: number[] = [];
    const R = 6.2;
    const positions: THREE.Vector3[] = [];
    for (let i = 0; i < TOTAL; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / TOTAL);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const jitter = () => (Math.random() - 0.5) * 0.5;
      const p = new THREE.Vector3(
        R * 1.25 * Math.sin(phi) * Math.cos(theta) + jitter(),
        R * Math.cos(phi) * 1.05 + jitter(),
        R * Math.sin(phi) * Math.sin(theta) * 0.9 + jitter()
      );
      positions.push(p);
      const mat = new THREE.SpriteMaterial({
        map: this.tex,
        color: GOLD,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const s = new THREE.Sprite(mat);
      const base = 0.85 + Math.random() * 0.25;
      s.position.copy(p);
      s.scale.setScalar(base);
      s.userData = { index: i, base };
      this.group.add(s);
      this.sprites.push(s);
      this.disposables.push(mat);
    }

    // خطوط خفيفة بين النجوم القريبة + الترتيب
    for (let i = 0; i < TOTAL; i++) {
      for (let j = i + 1; j < TOTAL; j++) {
        const d = positions[i].distanceTo(positions[j]);
        if (j === i + 1 || d < 4.1) {
          pts.push(positions[i].x, positions[i].y, positions[i].z, positions[j].x, positions[j].y, positions[j].z);
        }
      }
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const lineMat = new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.16, depthWrite: false });
    this.group.add(new THREE.LineSegments(lineGeo, lineMat));
    this.disposables.push(lineGeo, lineMat);
  }

  private buildDust() {
    const n = 220;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 10 + Math.random() * 8;
      const u = Math.random() * 2 - 1;
      const th = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      arr[i * 3] = s * Math.cos(th) * r;
      arr[i * 3 + 1] = u * r;
      arr[i * 3 + 2] = s * Math.sin(th) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({ color: IVORY, size: 0.07, transparent: true, opacity: 0.5, depthWrite: false, map: this.tex, blending: THREE.AdditiveBlending });
    this.group.add(new THREE.Points(geo, mat));
    this.disposables.push(geo, mat);
  }

  private resize() {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.group.scale.setScalar(w / h < 0.9 ? 0.74 : 1);
  }

  /* ---------- تفاعل ---------- */
  private down = (e: PointerEvent) => {
    this.dragging = true;
    this.moved = 0;
    this.downX = this.lastX = e.clientX;
    this.downY = e.clientY;
  };
  private move = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    this.lastX = e.clientX;
    this.moved += Math.abs(dx);
    this.group.rotation.y += dx * 0.008;
  };
  private up = (e: PointerEvent) => {
    if (!this.dragging) return;
    this.dragging = false;
    const dist = Math.hypot(e.clientX - this.downX, e.clientY - this.downY);
    if (dist < 9 && this.moved < 9) this.tap(e);
  };
  private cancel = () => {
    this.dragging = false;
  };

  private tap(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.sprites, false);
    if (hits.length) {
      const idx = (hits[0].object.userData as { index: number }).index;
      this.onPick(idx);
    }
  }

  /* ---------- API للمكون ---------- */
  markVisited(i: number) {
    const s = this.sprites[i];
    if (!s) return;
    (s.material as THREE.SpriteMaterial).color.copy(IVORY);
    s.userData.base = (s.userData.base as number) * 1.18;
  }

  pulse(i: number) {
    const s = this.sprites[i];
    if (!s) return;
    const base = s.userData.base as number;
    gsap.timeline()
      .to(s.scale, { x: base * 1.9, y: base * 1.9, duration: 0.35, ease: "back.out(2)" })
      .to(s.scale, { x: base * 1.2, y: base * 1.2, duration: 0.7, ease: "power2.out" });

    // حلقة ذهبية بتتوسع
    const ringMat = new THREE.MeshBasicMaterial({ color: "#F3DDA6", transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.62, 64), ringMat);
    ring.position.copy(s.getWorldPosition(new THREE.Vector3()));
    this.scene.add(ring);
    gsap.to(ring.scale, { x: 6, y: 6, duration: 1.2, ease: "power2.out" });
    gsap.to(ringMat, {
      opacity: 0,
      duration: 1.2,
      ease: "power1.out",
      onComplete: () => {
        this.scene.remove(ring);
        ring.geometry.dispose();
        ringMat.dispose();
      },
    });

    // شرارات صغيرة
    const n = 18;
    const pos = new Float32Array(n * 3);
    const dirs = new Float32Array(n * 3);
    const start = s.getWorldPosition(new THREE.Vector3());
    for (let k = 0; k < n; k++) {
      pos[k * 3] = start.x;
      pos[k * 3 + 1] = start.y;
      pos[k * 3 + 2] = start.z;
      const u = Math.random() * 2 - 1;
      const th = Math.random() * Math.PI * 2;
      const sq = Math.sqrt(1 - u * u);
      const sp = 1.6 + Math.random() * 1.6;
      dirs[k * 3] = sq * Math.cos(th) * sp;
      dirs[k * 3 + 1] = u * sp;
      dirs[k * 3 + 2] = sq * Math.sin(th) * sp;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: "#FFF3D6", size: 0.32, map: this.tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    this.sparkles.push({ pts, dirs, start, t: 0 });
  }

  /* ---------- الحلقة ---------- */
  private loop = () => {
    if (!this.alive) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.elapsed += dt;
    const t = this.elapsed;

    if (!this.dragging) this.group.rotation.y += dt * this.spin;
    this.group.rotation.x = Math.sin(t * 0.25) * 0.08;

    this.sprites.forEach((s, i) => {
      const mat = s.material as THREE.SpriteMaterial;
      mat.opacity = 0.7 + 0.3 * Math.sin(t * 2 + i * 0.7);
    });

    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const sp = this.sparkles[i];
      sp.t += dt / 0.9;
      const arr = sp.pts.geometry.getAttribute("position") as THREE.BufferAttribute;
      const a = arr.array as Float32Array;
      const e = 1 - Math.pow(1 - Math.min(1, sp.t), 2);
      for (let k = 0; k < a.length / 3; k++) {
        a[k * 3] = sp.start.x + sp.dirs[k * 3] * e;
        a[k * 3 + 1] = sp.start.y + sp.dirs[k * 3 + 1] * e - 0.6 * sp.t * sp.t;
        a[k * 3 + 2] = sp.start.z + sp.dirs[k * 3 + 2] * e;
      }
      arr.needsUpdate = true;
      (sp.pts.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - sp.t);
      if (sp.t >= 1) {
        this.scene.remove(sp.pts);
        sp.pts.geometry.dispose();
        (sp.pts.material as THREE.Material).dispose();
        this.sparkles.splice(i, 1);
      }
    }

    if (this.visible) this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.observer.disconnect();
    const c = this.renderer.domElement;
    c.removeEventListener("pointerdown", this.down);
    c.removeEventListener("pointermove", this.move);
    c.removeEventListener("pointerup", this.up);
    c.removeEventListener("pointercancel", this.cancel);
    c.removeEventListener("pointerleave", this.cancel);
    this.sprites.forEach((s) => (s.material as THREE.SpriteMaterial).dispose());
    this.disposables.forEach((d) => d.dispose());
    this.sparkles.forEach((s) => {
      s.pts.geometry.dispose();
      (s.pts.material as THREE.Material).dispose();
    });
    this.tex.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    c.remove();
  }
}

export default function Reasons() {
  const stageRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Constellation | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [visited, setVisited] = useState<number[]>([]);
  const [webglOk, setWebglOk] = useState(true);
  const pickRef = useRef<(i: number) => void>(() => {});

  pickRef.current = (i: number) => {
    const eng = engineRef.current;
    playSfx("star");
    eng?.pulse(i);
    eng?.markVisited(i);
    setActive(i);
    setVisited((v) => (v.includes(i) ? v : [...v, i]));
  };

  useEffect(() => {
    if (!stageRef.current) return;
    try {
      engineRef.current = new Constellation(stageRef.current, (i) => pickRef.current(i));
    } catch {
      setWebglOk(false);
    }
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const pickRandom = () => {
    const left = Array.from({ length: TOTAL }, (_, i) => i).filter((i) => !visited.includes(i));
    const pool = left.length ? left : Array.from({ length: TOTAL }, (_, i) => i);
    pickRef.current(pool[Math.floor(Math.random() * pool.length)]);
  };

  const done = visited.length === TOTAL;
  const current = active !== null ? REASONS[active] : null;

  return (
    <section id="reasons" className="scene scene-reasons">
      <div className="section-head">
        <Reveal>
          <p className="eyebrow">{REASONS_INTRO.counter} · {visited.length.toLocaleString("ar-EG")} / {TOTAL.toLocaleString("ar-EG")}</p>
        </Reveal>
        <h2 className="section-title display-title">
          <WordReveal text={REASONS_INTRO.title} step={90} />
        </h2>
        <Reveal delay={200}>
          <p className="section-sub">{REASONS_INTRO.subtitle}</p>
        </Reveal>
      </div>

      <div className="constellation-wrap">
        <div ref={stageRef} className="constellation-stage" aria-label="كونستيليشن الأسباب" />
        {!webglOk && <p className="fallback-note">{REASONS_INTRO.idle}</p>}
      </div>

      <div className="reason-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${visited.length / TOTAL})` }} />
      </div>

      <div className="reason-panel-wrap">
        <div className={`reason-panel glass ${current ? "is-live" : ""}`} key={active ?? "idle"} aria-live="polite">
          {current && active !== null ? (
            <>
              <span className="reason-tag">
                {REASONS_INTRO.reasonLabel} {(active + 1).toLocaleString("ar-EG")} · {current.tag}
              </span>
              <p className="reason-text">{current.text}</p>
            </>
          ) : (
            <p className="reason-idle">{REASONS_INTRO.idle}</p>
          )}
          {done && <p className="reason-done">{REASONS_INTRO.done}</p>}
        </div>
        <button type="button" className="btn-ghost reason-random" onClick={pickRandom}>
          <span className="spark" aria-hidden="true">✦</span>
          {done ? "افتكري سبب تاني" : "نجمة عشوائية"}
        </button>
      </div>
    </section>
  );
}
