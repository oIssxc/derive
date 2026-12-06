import { useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { approximate } from "./numeric";

/**
 * Solids with known cross-sections: a flat base region in the xy-plane, with a
 * square / equilateral triangle / semicircle standing on every chord
 * perpendicular to the x-axis. V = ∫ A(x) dx.
 */
type Base = {
  key: string;
  label: string;
  tex: string;
  a: number;
  b: number;
  lo: (x: number) => number;
  hi: (x: number) => number;
};
type Shape = {
  key: string;
  label: string;
  k: number;
  kTex: string;
  profile: [number, number][];
};

const BASES: Base[] = [
  {
    key: "disk",
    label: "Disk r = 2",
    tex: "x^2 + y^2 \\le 4",
    a: -2,
    b: 2,
    lo: (x) => -Math.sqrt(Math.max(0, 4 - x * x)),
    hi: (x) => Math.sqrt(Math.max(0, 4 - x * x)),
  },
  {
    key: "triangle",
    label: "Triangle",
    tex: "x, y \\ge 0,\\ x + y \\le 2",
    a: 0,
    b: 2,
    lo: () => 0,
    hi: (x) => 2 - x,
  },
  {
    key: "parabola",
    label: "Parabolic",
    tex: "x^2 \\le y \\le 1",
    a: -1,
    b: 1,
    lo: (x) => x * x,
    hi: () => 1,
  },
];

const semicircle: [number, number][] = Array.from({ length: 25 }, (_, i) => {
  const t = (Math.PI * i) / 24;
  return [0.5 + 0.5 * Math.cos(t), 0.5 * Math.sin(t)] as [number, number];
});

const SHAPES: Shape[] = [
  {
    key: "square",
    label: "Squares",
    k: 1,
    kTex: "s^2",
    profile: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
  {
    key: "triangle",
    label: "Equilateral triangles",
    k: Math.sqrt(3) / 4,
    kTex: "\\tfrac{\\sqrt3}{4}s^2",
    profile: [
      [0, 0],
      [1, 0],
      [0.5, Math.sqrt(3) / 2],
    ],
  },
  {
    key: "semicircle",
    label: "Semicircles",
    k: Math.PI / 8,
    kTex: "\\tfrac{\\pi}{8}s^2",
    profile: semicircle,
  },
];

/** Resample a closed polygon to m points evenly spaced by arc length, so every ring has the same vertex count. */
function resample(poly: [number, number][], m: number): [number, number][] {
  const closed = [...poly, poly[0]!];
  const seg = closed
    .slice(1)
    .map((p, i) => Math.hypot(p[0] - closed[i]![0], p[1] - closed[i]![1]));
  const total = seg.reduce((s, v) => s + v, 0);
  const out: [number, number][] = [];
  let j = 0;
  let acc = 0;
  for (let i = 0; i < m; i++) {
    const target = (total * i) / m;
    while (j < seg.length - 1 && acc + seg[j]! < target) acc += seg[j++]!;
    const t = seg[j]! > 0 ? (target - acc) / seg[j]! : 0;
    const p = closed[j]!;
    const q = closed[j + 1]!;
    out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
  }
  return out;
}

function sweptGeometry(
  base: Base,
  shape: Shape,
  x0: number,
  x1: number,
  n: number,
): THREE.BufferGeometry {
  const M = 48;
  const prof = resample(shape.profile, M);
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const lo = base.lo(x);
    const s = Math.max(base.hi(x) - lo, 0);
    for (const [u, v] of prof) pos.push(x, v * s, -(lo + u * s));
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * M + j;
      const b = i * M + ((j + 1) % M);
      const c = (i + 1) * M + j;
      const d = (i + 1) * M + ((j + 1) % M);
      idx.push(a, c, b, b, c, d);
    }
  }
  // end caps (fan from the ring centroid)
  for (const ring of [0, n]) {
    const start = ring * M;
    let cx = 0,
      cy = 0,
      cz = 0;
    for (let j = 0; j < M; j++) {
      cx += pos[3 * (start + j)]!;
      cy += pos[3 * (start + j) + 1]!;
      cz += pos[3 * (start + j) + 2]!;
    }
    const center = pos.length / 3;
    pos.push(cx / M, cy / M, cz / M);
    for (let j = 0; j < M; j++)
      idx.push(center, start + j, start + ((j + 1) % M));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function Scene({
  base,
  shape,
  x,
  showSolid,
}: {
  base: Base;
  shape: Shape;
  x: number;
  showSolid: boolean;
}) {
  const solid = useMemo(
    () => sweptGeometry(base, shape, base.a, base.b, 120),
    [base, shape],
  );
  const dx = (base.b - base.a) / 50;
  const slab = useMemo(
    () =>
      sweptGeometry(
        base,
        shape,
        Math.max(base.a, x - dx / 2),
        Math.min(base.b, x + dx / 2),
        1,
      ),
    [base, shape, x, dx],
  );
  const region = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    const n = 80;
    for (let i = 0; i <= n; i++) {
      const t = base.a + ((base.b - base.a) * i) / n;
      pts.push(new THREE.Vector2(t, base.lo(t)));
    }
    for (let i = n; i >= 0; i--) {
      const t = base.a + ((base.b - base.a) * i) / n;
      pts.push(new THREE.Vector2(t, base.hi(t)));
    }
    return new THREE.ShapeGeometry(new THREE.Shape(pts));
  }, [base]);
  const cx = (base.a + base.b) / 2;

  return (
    <group position={[-cx, 0, 0]}>
      <mesh
        geometry={region}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.004, 0]}
      >
        <meshStandardMaterial
          color="#FFD38C"
          side={THREE.DoubleSide}
          transparent
          opacity={0.85}
        />
      </mesh>
      {showSolid && (
        <mesh geometry={solid}>
          <meshStandardMaterial
            color="#7ED6FF"
            transparent
            opacity={0.4}
            side={THREE.DoubleSide}
            depthWrite={false}
            roughness={0.5}
          />
        </mesh>
      )}
      <mesh geometry={slab}>
        <meshStandardMaterial color="#5FF4D0" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[cx, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.015, 0.015, base.b - base.a + 1.5, 8]} />
        <meshBasicMaterial color="#FF8CC6" />
      </mesh>
    </group>
  );
}

export default function CrossSectionSolid({
  base: base0 = "disk",
  shape: shape0 = "square",
}: {
  base?: string;
  shape?: string;
}) {
  const [bk, setBk] = useState(
    BASES.some((b) => b.key === base0) ? base0 : "disk",
  );
  const [sk, setSk] = useState(
    SHAPES.some((s) => s.key === shape0) ? shape0 : "square",
  );
  const base = BASES.find((b) => b.key === bk)!;
  const shape = SHAPES.find((s) => s.key === sk)!;
  const [t, setT] = useState(0.3);
  const [showSolid, setShowSolid] = useState(true);
  const x = base.a + t * (base.b - base.a);
  const s = base.hi(x) - base.lo(x);
  const { maxH, cam } = useMemo(() => {
    let w = 0;
    for (let i = 0; i <= 100; i++) {
      const u = base.a + ((base.b - base.a) * i) / 100;
      w = Math.max(w, base.hi(u) - base.lo(u));
    }
    const h = w * Math.max(...shape.profile.map((q) => q[1]));
    return { maxH: h, cam: 1.25 * Math.max(base.b - base.a, w, h) + 1.5 };
  }, [base, shape]);
  const V = useMemo(
    () =>
      approximate(
        (u) => shape.k * (base.hi(u) - base.lo(u)) ** 2,
        base.a,
        base.b,
        4000,
        "simpson",
      ),
    [base, shape],
  );

  return (
    <WidgetFrame
      title="Solids with known cross-sections"
      controls={
        <>
          <Segmented
            label="Base"
            value={bk}
            onChange={setBk}
            options={BASES.map((b) => ({ value: b.key, label: b.label }))}
          />
          <Segmented
            label="Cross-section"
            value={sk}
            onChange={setSk}
            options={SHAPES.map((sh) => ({ value: sh.key, label: sh.label }))}
          />
          <Slider
            label="Slice at x"
            value={t}
            min={0}
            max={1}
            step={0.005}
            onChange={setT}
            format={() => x.toFixed(2)}
          />
          <label className="flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={showSolid}
              onChange={(e) => setShowSolid(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Show the whole solid
          </label>
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            Base <Tex tex={base.tex} /> (gold). The slice at{" "}
            <Tex tex={`x = ${x.toFixed(2)}`} /> stands on a chord of length{" "}
            <Tex tex={`s = ${s.toFixed(3)}`} />, so{" "}
            <Tex
              tex={`A(x) = ${shape.kTex} = ${(shape.k * s * s).toFixed(3)}`}
            />
            .
          </p>
          <p>
            <Tex
              tex={`V = \\int_{${base.a}}^{${base.b}} A(x)\\,dx = ${V.toFixed(4)}`}
            />
          </p>
        </div>
      }
    >
      <div
        className="h-80 w-full overflow-hidden rounded-xl bg-[#0b0b0d]"
        data-testid="cross-section-canvas"
      >
        <Canvas
          key={bk + sk}
          camera={{ position: [cam * 0.75, cam * 0.7, cam], fov: 42 }}
          dpr={[1, 2]}
        >
          <ambientLight intensity={0.6} />
          <directionalLight position={[4, 8, 5]} intensity={1.1} />
          <directionalLight position={[-5, -2, -4]} intensity={0.35} />
          <Scene base={base} shape={shape} x={x} showSolid={showSolid} />
          <gridHelper
            args={[10, 20, "#333333", "#1c1c1c"]}
            position={[0, -0.02, 0]}
          />
          <OrbitControls
            enablePan={false}
            makeDefault
            target={[0, maxH / 3, 0]}
          />
        </Canvas>
      </div>
    </WidgetFrame>
  );
}
