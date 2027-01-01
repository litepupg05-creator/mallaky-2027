import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { on } from "../lib/events";

export type WorldMode = "night" | "garden" | "letter" | "game" | "final";

interface Palette {
  top: string;
  mid: string;
  bottom: string;
  fog: string;
  fogDensity: number;
  fireworks: number;
  heart: number;
  gold: number;
  ambient: number;
}

const PALETTES: Record<WorldMode, Palette> = {
  night: { top: "#03040B", mid: "#0A0E24", bottom: "#1C1534", fog: "#120E24", fogDensity: 0.0042, fireworks: 0, heart: 0, gold: 1, ambient: 1 },
  garden: { top: "#040619", mid: "#0B1030", bottom: "#271D3D", fog: "#1A1431", fogDensity: 0.005, fireworks: 0.55, heart: 0, gold: 1, ambient: 1.05 },
  letter: { top: "#020308", mid: "#080A16", bottom: "#15101E", fog: "#0C0A14", fogDensity: 0.0075, fireworks: 0, heart: 0, gold: 0.45, ambient: 0.6 },
  game: { top: "#050718", mid: "#0E1333", bottom: "#29203D", fog: "#16122A", fogDensity: 0.0058, fireworks: 0.25, heart: 0, gold: 0.8, ambient: 0.95 },
  final: { top: "#02030A", mid: "#0A0E2B", bottom: "#33244A", fog: "#1D1638", fogDensity: 0.0042, fireworks: 1.1, heart: 1, gold: 1.7, ambient: 1.1 },
};

const MOON_POS = new THREE.Vector3(46, 60, -230);
const FW_PALETTES = [
  ["#D8B878", "#F6EBDD"],
  ["#E9AFC1", "#F6EBDD"],
  ["#D8B878", "#E9AFC1", "#F6EBDD"],
  ["#FFFFFF", "#D8B878"],
];

function rand(a: number, b: number) {
  return a + Math.random() * (b - a);
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.18, "rgba(255,255,255,0.85)");
  grd.addColorStop(0.45, "rgba(255,255,255,0.22)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function moonTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const base = g.createRadialGradient(256, 256, 40, 256, 256, 256);
  base.addColorStop(0, "#fbf3e4");
  base.addColorStop(0.8, "#e6d8c0");
  base.addColorStop(1, "#c9b796");
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 110; i++) {
    const x = rand(0, 512);
    const y = rand(0, 512);
    const r = rand(3, 42);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, "rgba(110,92,72,0.22)");
    grd.addColorStop(0.7, "rgba(110,92,72,0.09)");
    grd.addColorStop(1, "rgba(110,92,72,0)");
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ---------- جسيمات الانفجار (ألعاب نارية / ذهب) ---------- */
interface BurstOpts {
  speed: number;
  life: number;
  gravity: number;
  drag: number;
  size: number;
  colors: string[];
  tex: THREE.Texture;
}

class Burst {
  readonly points: THREE.Points;
  private geo: THREE.BufferGeometry;
  private mat: THREE.PointsMaterial;
  private vel: Float32Array;
  private life: number;
  private readonly max: number;

  constructor(parent: THREE.Object3D, origin: THREE.Vector3, count: number, private o: BurstOpts) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const u = rand(-1, 1);
      const th = rand(0, Math.PI * 2);
      const s = Math.sqrt(1 - u * u);
      const sp = o.speed * rand(0.35, 1);
      this.vel[i * 3] = s * Math.cos(th) * sp;
      this.vel[i * 3 + 1] = u * sp;
      this.vel[i * 3 + 2] = s * Math.sin(th) * sp;
      pos[i * 3] = origin.x;
      pos[i * 3 + 1] = origin.y;
      pos[i * 3 + 2] = origin.z;
      c.set(pick(o.colors));
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    this.mat = new THREE.PointsMaterial({
      size: o.size,
      map: o.tex,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    parent.add(this.points);
    this.life = o.life;
    this.max = o.life;
  }

  update(dt: number): boolean {
    this.life -= dt;
    const attr = this.geo.getAttribute("position") as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const drag = Math.pow(this.o.drag, dt * 60);
    for (let i = 0; i < arr.length; i++) {
      if (i % 3 === 1) this.vel[i] -= this.o.gravity * dt;
      this.vel[i] *= drag;
      arr[i] += this.vel[i] * dt;
    }
    attr.needsUpdate = true;
    this.mat.opacity = Math.max(0, Math.min(1, (this.life / this.max) * 1.6));
    return this.life > 0;
  }

  dispose(parent: THREE.Object3D) {
    parent.remove(this.points);
    this.geo.dispose();
    this.mat.dispose();
  }
}

interface Rocket {
  mesh: THREE.Points;
  geo: THREE.BufferGeometry;
  mat: THREE.PointsMaterial;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  dur: number;
  colors: string[];
  big: boolean;
}

interface Petal {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fall: number;
  phase: number;
  rx: number;
  ry: number;
  rz: number;
  rs: number;
  s: number;
}

/* ============================================================
   العالم السينمائي: سماء + قمر + نجوم + حديقة + ممر + أنوار + ورد
   ============================================================ */
export class CinematicWorld {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private canvas: HTMLCanvasElement;
  private last = performance.now();
  private elapsed = 0;
  private raf = 0;
  private alive = true;
  private intro = 0;
  private mouse = new THREE.Vector2();
  private mouseS = new THREE.Vector2();
  private camS = new THREE.Vector3(0, 3.2, 44);
  private lookS = new THREE.Vector3(0, 2, -60);
  private pixelRatio: number;
  private isMobile: boolean;
  private glow: THREE.CanvasTexture;
  private skyMat!: THREE.ShaderMaterial;
  private starMat!: THREE.ShaderMaterial;
  private goldPoints!: THREE.Points;
  private goldPos!: Float32Array;
  private goldVel!: Float32Array;
  private goldMat!: THREE.PointsMaterial;
  private petals!: THREE.InstancedMesh;
  private petalData: Petal[] = [];
  private dummy = new THREE.Object3D();
  private bursts: Burst[] = [];
  private rockets: Rocket[] = [];
  private heart!: THREE.Group;
  private heartMatO!: THREE.PointsMaterial;
  private heartMatF!: THREE.PointsMaterial;
  private ambient!: THREE.AmbientLight;
  private fairy: { s: THREE.Sprite; p: number }[] = [];
  private nextLaunch = 1.2;
  private bigLeft = 0;
  private bigTimer = 0;
  private unsubs: (() => void)[] = [];

  private cur = {
    top: new THREE.Color(PALETTES.night.top),
    mid: new THREE.Color(PALETTES.night.mid),
    bottom: new THREE.Color(PALETTES.night.bottom),
    fog: new THREE.Color(PALETTES.night.fog),
    fogDensity: PALETTES.night.fogDensity,
    fireworks: 0,
    heart: 0,
    gold: 1,
    ambient: 1,
  };
  private tgt = {
    top: new THREE.Color(PALETTES.night.top),
    mid: new THREE.Color(PALETTES.night.mid),
    bottom: new THREE.Color(PALETTES.night.bottom),
    fog: new THREE.Color(PALETTES.night.fog),
    fogDensity: PALETTES.night.fogDensity,
    fireworks: 0,
    heart: 0,
    gold: 1,
    ambient: 1,
  };

  constructor(container: HTMLElement) {
    this.isMobile = window.innerWidth < 768;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2);

    this.canvas = document.createElement("canvas");
    this.canvas.className = "world-canvas";
    container.appendChild(this.canvas);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !this.isMobile,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environmentIntensity = 0.35;

    this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 1500);
    this.camera.position.copy(this.camS);
    this.camera.lookAt(this.lookS);

    this.scene.fog = new THREE.FogExp2(new THREE.Color(PALETTES.night.fog), PALETTES.night.fogDensity);
    this.glow = glowTexture();

    this.buildSky();
    this.buildStars();
    this.buildMoon();
    this.buildGround();
    this.buildTrees();
    this.buildFlowers();
    this.buildLanterns();
    this.buildFairyLights();
    this.buildPetals();
    this.buildGold();
    this.buildHeart();
    this.buildLights();

    this.unsubs.push(
      on("gold", () => this.burstGold()),
      on("petals", () => this.boostPetals()),
      on("fireworks", (d) => this.showFireworks(Boolean(d.big)))
    );
    window.addEventListener("pointermove", this.onMove, { passive: true });
    window.addEventListener("resize", this.onResize);
    this.onResize();
    this.raf = requestAnimationFrame(this.tick);
  }

  /* ---------- API ---------- */
  setMode(mode: WorldMode) {
    const p = PALETTES[mode];
    this.tgt.top.set(p.top);
    this.tgt.mid.set(p.mid);
    this.tgt.bottom.set(p.bottom);
    this.tgt.fog.set(p.fog);
    this.tgt.fogDensity = p.fogDensity;
    this.tgt.fireworks = p.fireworks;
    this.tgt.heart = p.heart;
    this.tgt.gold = p.gold;
    this.tgt.ambient = p.ambient;
  }

  dispose() {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("resize", this.onResize);
    this.unsubs.forEach((u) => u());
    this.scene.traverse((obj) => {
      const any = obj as THREE.Mesh;
      if (any.geometry) any.geometry.dispose();
      const m = any.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(m)) m.forEach((x) => x.dispose());
      else if (m) m.dispose();
    });
    this.glow.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }

  /* ---------- البناء ---------- */
  private buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: this.cur.top.clone() },
        uMid: { value: this.cur.mid.clone() },
        uBottom: { value: this.cur.bottom.clone() },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBottom;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 c = mix(uBottom, uMid, smoothstep(-0.05, 0.35, h));
          c = mix(c, uTop, smoothstep(0.35, 0.95, h));
          gl_FragColor = linearToOutputTexel(vec4(c, 1.0));
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), this.skyMat);
    this.scene.add(sky);
  }

  private buildStars() {
    const count = this.isMobile ? 1500 : 2800;
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const phase = new Float32Array(count);
    const col = new Float32Array(count * 3);
    const palette = ["#F6EBDD", "#D8B878", "#E9AFC1", "#BFD4FF", "#FFFFFF"];
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const u = rand(0.02, 1);
      const th = rand(0, Math.PI * 2);
      const s = Math.sqrt(1 - u * u);
      const r = rand(330, 420);
      pos[i * 3] = s * Math.cos(th) * r;
      pos[i * 3 + 1] = u * r;
      pos[i * 3 + 2] = s * Math.sin(th) * r;
      size[i] = Math.random() < 0.06 ? rand(3.2, 4.8) : rand(1.2, 2.6);
      phase[i] = Math.random();
      c.set(pick(palette));
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    this.starMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uPR: { value: this.pixelRatio }, uOpacity: { value: 1 } },
      vertexShader: `
        attribute float aSize; attribute float aPhase; attribute vec3 aColor;
        uniform float uTime; uniform float uPR;
        varying float vA; varying vec3 vC;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float tw = 0.55 + 0.45 * sin(uTime * (1.2 + aPhase * 0.9) + aPhase * 6.2831);
          gl_PointSize = aSize * uPR * (0.9 + tw * 0.5);
          gl_Position = projectionMatrix * mv;
          vA = tw; vC = aColor;
        }`,
      fragmentShader: `
        uniform float uOpacity; varying float vA; varying vec3 vC;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          float a = smoothstep(0.5, 0.0, d);
          if (a < 0.01) discard;
          gl_FragColor = linearToOutputTexel(vec4(vC, a * vA * uOpacity));
        }`,
    });
    const stars = new THREE.Points(geo, this.starMat);
    stars.frustumCulled = false;
    this.scene.add(stars);
  }

  private buildMoon() {
    const mat = new THREE.MeshStandardMaterial({
      fog: false,
      map: moonTexture(),
      emissive: new THREE.Color("#F6EBDD"),
      emissiveIntensity: 0.22,
      roughness: 1,
      metalness: 0,
    });
    const moon = new THREE.Mesh(new THREE.SphereGeometry(18, 64, 48), mat);
    moon.position.copy(MOON_POS);
    this.scene.add(moon);

    const halo1 = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.glow, color: "#F6EBDD", transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    );
    halo1.scale.setScalar(100);
    halo1.position.copy(MOON_POS);
    this.scene.add(halo1);

    const halo2 = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.glow, color: "#D8B878", transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    );
    halo2.scale.setScalar(280);
    halo2.position.copy(MOON_POS);
    this.scene.add(halo2);
  }

  private buildGround() {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(700, 700),
      new THREE.MeshStandardMaterial({ color: "#17112A", roughness: 0.92, metalness: 0 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -10;
    this.scene.add(ground);

    // الممر العاكس
    const path = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 260),
      new THREE.MeshStandardMaterial({ color: "#2B2344", roughness: 0.14, metalness: 0.55, envMapIntensity: 1.4 })
    );
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, -9.95, -80);
    this.scene.add(path);
  }

  private buildTrees() {
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.45, 6, 8);
    const canopyGeo = new THREE.IcosahedronGeometry(1, 2);
    const trunkMat = new THREE.MeshStandardMaterial({ color: "#0E0B17", roughness: 1 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: "#1A1632", roughness: 1 });
    const count = this.isMobile ? 12 : 22;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const g = new THREE.Group();
      const s = rand(2.0, 4.2);
      g.position.set(side * rand(18, 60), -10, rand(-190, -14));
      g.scale.setScalar(s * 0.8);
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 3;
      const canopy = new THREE.Mesh(canopyGeo, canopyMat);
      canopy.position.y = 6.4;
      canopy.scale.set(2.6, 2.9, 2.6);
      canopy.rotation.y = rand(0, Math.PI);
      g.add(trunk, canopy);
      this.scene.add(g);
    }
  }

  private buildFlowers() {
    const count = this.isMobile ? 70 : 120;
    const geo = new THREE.SphereGeometry(0.2, 8, 6);
    const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#E9AFC1", emissiveIntensity: 0.55, roughness: 0.5 });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    const colors = ["#E9AFC1", "#F6EBDD", "#D8B878", "#b86e8d"].map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.dummy.position.set(side * rand(2.4, 22), -9.7, rand(-170, 12));
      this.dummy.scale.set(1, 0.45, 1);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
      mesh.setColorAt(i, pick(colors));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.scene.add(mesh);

    // وهج الورد
    for (let i = 0; i < 30; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: this.glow, color: "#E9AFC1", transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, fog: true })
      );
      const side = Math.random() < 0.5 ? -1 : 1;
      sp.position.set(side * rand(3, 18), -9.2, rand(-150, 10));
      sp.scale.setScalar(rand(1.6, 2.8));
      this.scene.add(sp);
    }
  }

  private buildLanterns() {
    const count = 26;
    const geo = new THREE.SphereGeometry(0.22, 12, 10);
    const mat = new THREE.MeshStandardMaterial({ color: "#D8B878", emissive: "#D8B878", emissiveIntensity: 2.4, roughness: 0.4 });
    const mesh = new THREE.InstancedMesh(geo, mat, count * 2);
    let idx = 0;
    for (let i = 0; i < count; i++) {
      const z = 16 - i * 6.5;
      for (const side of [-1, 1]) {
        this.dummy.position.set(side * 3.6, -9.2, z);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(idx++, this.dummy.matrix);
        if (i % 2 === 0) {
          const sp = new THREE.Sprite(
            new THREE.SpriteMaterial({ map: this.glow, color: "#FFD9A0", transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })
          );
          sp.position.set(side * 3.6, -8.6, z);
          sp.scale.setScalar(2.4);
          this.scene.add(sp);
        }
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.scene.add(mesh);
  }

  private buildFairyLights() {
    const strings = [-12, -34, -60, -94];
    const perString = this.isMobile ? 16 : 24;
    strings.forEach((z, si) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= perString; i++) {
        const t = i / perString;
        const x = -26 + 52 * t;
        const y = 7.6 - 2.6 * (1 - Math.pow(2 * t - 1, 2)) + (si % 2) * 0.6;
        pts.push(new THREE.Vector3(x, y, z));
      }
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: "#3a2a30", transparent: true, opacity: 0.6 })
      );
      this.scene.add(line);
      pts.forEach((p, i) => {
        if (i === 0 || i === perString) return;
        const s = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: this.glow, color: "#FFD9A0", transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })
        );
        s.position.copy(p);
        s.scale.setScalar(1.1);
        this.scene.add(s);
        this.fairy.push({ s, p: Math.random() * 6 });
      });
    });
  }

  private buildPetals() {
    const count = this.isMobile ? 80 : 170;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.42, 0.18, 0.46, 0.78, 0, 1);
    shape.bezierCurveTo(-0.46, 0.78, -0.42, 0.18, 0, 0);
    const geo = new THREE.ShapeGeometry(shape, 6);
    const mat = new THREE.MeshStandardMaterial({
      color: "#E9AFC1",
      roughness: 0.45,
      metalness: 0,
      side: THREE.DoubleSide,
      emissive: "#7a3a50",
      emissiveIntensity: 0.25,
    });
    this.petals = new THREE.InstancedMesh(geo, mat, count);
    for (let i = 0; i < count; i++) {
      this.petalData.push({
        x: rand(-35, 35),
        y: rand(-8, 22),
        z: rand(-70, 30),
        vx: 0,
        vy: 0,
        vz: 0,
        fall: rand(0.9, 1.9),
        phase: rand(0, Math.PI * 2),
        rx: rand(0, 3),
        ry: rand(0, 3),
        rz: rand(0, 3),
        rs: rand(0.4, 1.4),
        s: rand(0.14, 0.26),
      });
    }
    this.scene.add(this.petals);
  }

  private buildGold() {
    const count = this.isMobile ? 450 : 900;
    this.goldPos = new Float32Array(count * 3);
    this.goldVel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.goldPos[i * 3] = rand(-50, 50);
      this.goldPos[i * 3 + 1] = rand(-8, 26);
      this.goldPos[i * 3 + 2] = rand(-130, 30);
      this.goldVel[i * 3] = rand(-0.1, 0.1);
      this.goldVel[i * 3 + 1] = rand(0.2, 0.7);
      this.goldVel[i * 3 + 2] = rand(-0.05, 0.05);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.goldPos, 3));
    this.goldMat = new THREE.PointsMaterial({
      color: "#D8B878",
      size: 0.45,
      map: this.glow,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.goldPoints = new THREE.Points(geo, this.goldMat);
    this.goldPoints.frustumCulled = false;
    this.scene.add(this.goldPoints);
  }

  private buildHeart() {
    this.heart = new THREE.Group();
    this.heart.position.set(0, 25, -125);
    const outline: number[] = [];
    for (let i = 0; i < 420; i++) {
      const t = (i / 420) * Math.PI * 2;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      outline.push(x + rand(-0.25, 0.25), y + rand(-0.25, 0.25), rand(-0.5, 0.5));
    }
    const fill: number[] = [];
    while (fill.length < 900 * 3) {
      const u = rand(-1.2, 1.2);
      const v = rand(-1.1, 1.3);
      if (Math.pow(u * u + v * v - 1, 3) - u * u * v * v * v <= 0) {
        fill.push(u * 14.5, v * 12.5 - 2.5, rand(-0.5, 0.5));
      }
    }
    const gO = new THREE.BufferGeometry();
    gO.setAttribute("position", new THREE.Float32BufferAttribute(outline, 3));
    const gF = new THREE.BufferGeometry();
    gF.setAttribute("position", new THREE.Float32BufferAttribute(fill, 3));
    this.heartMatO = new THREE.PointsMaterial({ color: "#F3DDA6", size: 1.4, map: this.glow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.heartMatF = new THREE.PointsMaterial({ color: "#E9AFC1", size: 0.8, map: this.glow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.heart.add(new THREE.Points(gO, this.heartMatO), new THREE.Points(gF, this.heartMatF));
    this.heart.visible = false;
    this.scene.add(this.heart);
  }

  private buildLights() {
    this.ambient = new THREE.AmbientLight(0x3b3468, 0.9);
    const hemi = new THREE.HemisphereLight(0x7c6aa8, 0x0a0812, 0.6);
    const moonLight = new THREE.DirectionalLight(0xf6ebdd, 1.1);
    moonLight.position.copy(MOON_POS).normalize().multiplyScalar(200);
    const warm = new THREE.PointLight(0xd8b878, 40, 90, 1.6);
    warm.position.set(0, 6, -18);
    this.scene.add(this.ambient, hemi, moonLight, warm);
  }

  /* ---------- الأحداث ---------- */
  private burstGold() {
    const origin = this.camera.position.clone().add(new THREE.Vector3(0, -1, -7));
    this.bursts.push(
      new Burst(this.scene, origin, this.isMobile ? 160 : 260, {
        speed: 11,
        life: 3.2,
        gravity: 0.8,
        drag: 0.965,
        size: 0.22,
        colors: ["#D8B878", "#F3DDA6", "#F6EBDD"],
        tex: this.glow,
      })
    );
  }

  private boostPetals() {
    const c = this.camera.position;
    for (const p of this.petalData) {
      const dir = new THREE.Vector3(rand(-1, 1), rand(-0.6, 0.8), rand(-1, 1)).normalize();
      const sp = rand(8, 16);
      p.vx = dir.x * sp;
      p.vy = dir.y * sp;
      p.vz = dir.z * sp;
      p.x = c.x + rand(-4, 4);
      p.y = c.y + rand(-3, 3);
      p.z = c.z - rand(6, 14);
    }
  }

  private launchRocket(big = false) {
    const x = rand(-95, 95);
    const z = rand(-190, -100);
    const palette = pick(FW_PALETTES);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0], 3));
    const mat = new THREE.PointsMaterial({ color: "#F3DDA6", size: 1.6, map: this.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Points(geo, mat);
    const from = new THREE.Vector3(x, -8, z);
    const to = new THREE.Vector3(x + rand(-6, 6), rand(38, 72), z);
    mesh.position.copy(from);
    this.scene.add(mesh);
    this.rockets.push({ mesh, geo, mat, from, to, t: 0, dur: rand(0.9, 1.3), colors: palette, big });
  }

  private showFireworks(big: boolean) {
    if (big) {
      this.bigLeft = 9;
      this.bigTimer = 0;
    } else {
      this.launchRocket();
    }
  }

  /* ---------- الحلقة ---------- */
  private onMove = (e: PointerEvent) => {
    this.mouse.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
  };

  private onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 66 : 55;
    this.camera.updateProjectionMatrix();
    this.heart.scale.setScalar(w / h < 0.8 ? 0.68 : 1);
  };

  private tick = () => {
    if (!this.alive) return;
    this.raf = requestAnimationFrame(this.tick);
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.elapsed += dt;
    const t = this.elapsed;
    this.step(dt, t);
    this.renderer.render(this.scene, this.camera);
  };

  private step(dt: number, t: number) {
    /* الألوان والضباب */
    const k = 1 - Math.exp(-dt * 1.4);
    this.cur.top.lerp(this.tgt.top, k);
    this.cur.mid.lerp(this.tgt.mid, k);
    this.cur.bottom.lerp(this.tgt.bottom, k);
    this.cur.fog.lerp(this.tgt.fog, k);
    this.cur.fogDensity += (this.tgt.fogDensity - this.cur.fogDensity) * k;
    this.cur.fireworks += (this.tgt.fireworks - this.cur.fireworks) * k;
    this.cur.heart += (this.tgt.heart - this.cur.heart) * k;
    this.cur.gold += (this.tgt.gold - this.cur.gold) * k;
    this.cur.ambient += (this.tgt.ambient - this.cur.ambient) * k;

    const u = this.skyMat.uniforms;
    (u.uTop.value as THREE.Color).copy(this.cur.top);
    (u.uMid.value as THREE.Color).copy(this.cur.mid);
    (u.uBottom.value as THREE.Color).copy(this.cur.bottom);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(this.cur.fog);
    fog.density = this.cur.fogDensity;
    this.ambient.intensity = 0.9 * this.cur.ambient;
    this.goldMat.opacity = Math.min(1, 0.85 * this.cur.gold);
    this.starMat.uniforms.uTime.value = t;

    /* الكاميرا: دخول سينمائي + حركة مع السكرول + بارالاكس الماوس */
    this.intro = Math.min(1, this.intro + dt / 6);
    const ease = 1 - Math.pow(1 - this.intro, 3);
    const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, window.scrollY / docH));
    this.mouseS.lerp(this.mouse, 1 - Math.exp(-dt * 2.5));
    const tx = this.mouseS.x * 1.3 + Math.sin(t * 0.11) * 0.5;
    const ty = 3.2 + this.mouseS.y * 0.6 + Math.sin(t * 0.17) * 0.15;
    const tz = (44 - (44 - 26) * ease) - p * 38;
    this.camS.lerp(new THREE.Vector3(tx, ty, tz), 1 - Math.exp(-dt * 2.2));
    this.camera.position.copy(this.camS);
    this.lookS.lerp(new THREE.Vector3(this.mouseS.x * -0.9, 2 + this.mouseS.y * 0.4, this.camS.z - 60), 1 - Math.exp(-dt * 2));
    this.camera.lookAt(this.lookS);

    this.updatePetals(dt, t);
    this.updateGold(dt, t);
    this.updateFairy(t);
    this.updateFireworks(dt);
    this.updateBursts(dt);

    /* القلب */
    this.heart.visible = this.cur.heart > 0.02;
    if (this.heart.visible) {
      const beat = 1 + 0.025 * Math.sin(t * 2.2) * this.cur.heart;
      const sc = (window.innerWidth / window.innerHeight < 0.8 ? 0.68 : 1) * beat;
      this.heart.scale.setScalar(sc);
      this.heartMatO.opacity = 0.95 * this.cur.heart;
      this.heartMatF.opacity = 0.5 * this.cur.heart;
    }
  }

  private updatePetals(dt: number, t: number) {
    const cam = this.camera.position;
    const damp = Math.pow(0.3, dt);
    for (let i = 0; i < this.petalData.length; i++) {
      const p = this.petalData[i];
      p.vx *= damp;
      p.vy *= damp;
      p.vz *= damp;
      p.x += (p.vx + Math.sin(t * 0.7 + p.phase) * 0.6) * dt;
      p.y += (p.vy - p.fall) * dt;
      p.z += p.vz * dt;
      if (p.y < -9.5 || p.z > cam.z + 10 || p.z < cam.z - 90 || Math.abs(p.x - cam.x) > 50) {
        p.x = rand(-35, 35) + cam.x * 0.3;
        p.y = rand(14, 24);
        p.z = cam.z - rand(12, 80);
        p.vx = p.vy = p.vz = 0;
      }
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.rx + t * p.rs, p.ry + t * p.rs * 0.7, p.rz + t * p.rs * 0.5);
      this.dummy.scale.setScalar(p.s);
      this.dummy.updateMatrix();
      this.petals.setMatrixAt(i, this.dummy.matrix);
    }
    this.petals.instanceMatrix.needsUpdate = true;
  }

  private updateGold(dt: number, t: number) {
    const cam = this.camera.position;
    const attr = this.goldPoints.geometry.getAttribute("position") as THREE.BufferAttribute;
    const n = this.goldPos.length / 3;
    for (let i = 0; i < n; i++) {
      this.goldPos[i * 3] += (this.goldVel[i * 3] + Math.sin(t * 0.4 + i) * 0.08) * dt;
      this.goldPos[i * 3 + 1] += this.goldVel[i * 3 + 1] * dt;
      if (this.goldPos[i * 3 + 1] > 26) this.goldPos[i * 3 + 1] = -8;
      if (this.goldPos[i * 3 + 2] > cam.z + 6) {
        this.goldPos[i * 3 + 2] = cam.z - rand(20, 130);
        this.goldPos[i * 3] = rand(-50, 50);
      }
    }
    attr.needsUpdate = true;
  }

  private updateFairy(t: number) {
    for (const f of this.fairy) {
      const v = 0.6 + 0.4 * Math.sin(t * 1.6 + f.p);
      (f.s.material as THREE.SpriteMaterial).opacity = 0.55 + 0.4 * v;
    }
  }

  private updateFireworks(dt: number) {
    const fwRate = this.cur.fireworks;
    if (fwRate > 0.02) {
      this.nextLaunch -= dt;
      if (this.nextLaunch <= 0) {
        this.launchRocket();
        this.nextLaunch = rand(2.4, 4.4) / fwRate;
      }
    }
    if (this.bigLeft > 0) {
      this.bigTimer -= dt;
      if (this.bigTimer <= 0) {
        this.launchRocket(true);
        this.bigLeft--;
        this.bigTimer = rand(0.3, 0.6);
      }
    }
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.t += dt;
      const p = Math.min(1, r.t / r.dur);
      const e = 1 - Math.pow(1 - p, 2.2);
      r.mesh.position.lerpVectors(r.from, r.to, e);
      if (p >= 1) {
        const count = this.isMobile ? 90 : 150;
        this.bursts.push(
          new Burst(this.scene, r.to.clone(), count, {
            speed: r.big ? 22 : 17,
            life: r.big ? 2.6 : 2.2,
            gravity: 9,
            drag: 0.965,
            size: 1.25,
            colors: r.colors,
            tex: this.glow,
          })
        );
        this.scene.remove(r.mesh);
        r.geo.dispose();
        r.mat.dispose();
        this.rockets.splice(i, 1);
      }
    }
  }

  private updateBursts(dt: number) {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      if (!this.bursts[i].update(dt)) {
        this.bursts[i].dispose(this.scene);
        this.bursts.splice(i, 1);
      }
    }
  }
}
