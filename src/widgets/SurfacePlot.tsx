import { useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { partials, surfaceMesh, tangentPlane, type Fn2 } from "./multivar";

type Preset = { key: string; label: string; f: Fn2; tex: string; fx: string; fy: string; R: number };

const PRESETS: Preset[] = [
  { key: "paraboloid", label: "Bowl", f: (x, y) => (x * x + y * y) / 2, tex: "\\tfrac12(x^2 + y^2)", fx: "x", fy: "y", R: 2 },
  { key: "saddle", label: "Saddle", f: (x, y) => (x * x - y * y) / 2, tex: "\\tfrac12(x^2 - y^2)", fx: "x", fy: "-y", R: 2 },
  { key: "hill", label: "Gaussian hill", f: (x, y) => 2 * Math.exp(-(x * x + y * y) / 2), tex: "2e^{-(x^2 + y^2)/2}", fx: "-x\\,f", fy: "-y\\,f", R: 3 },
  { key: "ripple", label: "Ripple", f: (x, y) => Math.cos(Math.hypot(x, y) * 2) / (1 + 0.3 * (x * x + y * y)), tex: "\\frac{\\cos(2r)}{1 + 0.3r^2}", fx: "\\cdots", fy: "\\cdots", R: 3 },
  { key: "monkey", label: "Monkey saddle", f: (x, y) => (x * x * x - 3 * x * y * y) / 3, tex: "\\tfrac13(x^3 - 3xy^2)", fx: "x^2 - y^2", fy: "-2xy", R: 1.8 },
];

function Surface({ f, R }: { f: Fn2; R: number }) {
  const geom = useMemo(() => {
    const n = 70;
    const m = surfaceMesh(f, R, n, 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
    let lo = Infinity;
    let hi = -Infinity;
    for (const h of m.heights) {
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    const colors = new Float32Array(m.heights.length * 3);
    const c = new THREE.Color();
    m.heights.forEach((h, i) => {
      const t = hi > lo ? (h - lo) / (hi - lo) : 0.5;
      c.setHSL(0.62 - 0.55 * t, 0.75, 0.55);
      colors.set([c.r, c.g, c.b], 3 * i);
    });
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.setIndex(m.indices);
    g.computeVertexNormals();
    return g;
  }, [f, R]);
  return (
    <mesh geometry={geom}>
      <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.6} transparent opacity={0.92} />
    </mesh>
  );
}

function Plane({ f, x0, y0, s }: { f: Fn2; x0: number; y0: number; s: number }) {
  const geom = useMemo(() => {
    const T = tangentPlane(f, x0, y0);
    const pts = [
      [x0 - s, y0 - s],
      [x0 + s, y0 - s],
      [x0 + s, y0 + s],
      [x0 - s, y0 + s],
    ].map(([x, y]) => [x!, T.at(x!, y!), -y!]);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts.flat()), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    return g;
  }, [f, x0, y0, s]);
  return (
    <mesh geometry={geom}>
      <meshStandardMaterial color="#FF8CC6" side={THREE.DoubleSide} transparent opacity={0.55} />
    </mesh>
  );
}

/** z = f(x, y) in 3D with a movable point, its tangent plane, and the gradient drawn on the floor. */
export default function SurfacePlot({ preset = "paraboloid" }: { preset?: string }) {
  const [key, setKey] = useState(PRESETS.some((p) => p.key === preset) ? preset : "paraboloid");
  const P = PRESETS.find((p) => p.key === key)!;
  const [x0, setX0] = useState(0.8);
  const [y0, setY0] = useState(0.6);
  const [showPlane, setShowPlane] = useState(true);
  const z0 = P.f(x0, y0);
  const [fx, fy] = partials(P.f, x0, y0);
  const g = Math.hypot(fx, fy);
  const floor = -Math.max(2.2, P.R * 0.8);
  const arrow = useMemo(() => {
    if (g < 1e-6) return null;
    const dir = new THREE.Vector3(fx / g, 0, -fy / g);
    return new THREE.ArrowHelper(dir, new THREE.Vector3(x0, floor + 0.01, -y0), Math.min(1.5, 0.4 + g * 0.5), 0xffd38c, 0.25, 0.15);
  }, [fx, fy, g, x0, y0, floor]);
  const f2 = (v: number) => (Math.abs(v) < 5e-3 ? "0" : v.toFixed(2));

  return (
    <WidgetFrame
      title="Surface plot"
      controls={
        <>
          <Segmented label="Surface" value={key} onChange={setKey} options={PRESETS.map((p) => ({ value: p.key, label: p.label }))} />
          <Slider label="x₀" value={x0} min={-P.R * 0.9} max={P.R * 0.9} step={0.05} onChange={setX0} format={f2} />
          <Slider label="y₀" value={y0} min={-P.R * 0.9} max={P.R * 0.9} step={0.05} onChange={setY0} format={f2} />
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={showPlane} onChange={(e) => setShowPlane(e.target.checked)} className="accent-[var(--accent)]" />
            Show tangent plane
          </label>
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`z = ${P.tex},\\quad f_x = ${P.fx},\\quad f_y = ${P.fy}`} />
          </p>
          <p>
            <Tex
              tex={`f(${f2(x0)}, ${f2(y0)}) = ${f2(z0)},\\quad \\nabla f = \\langle ${f2(fx)}, ${f2(fy)} \\rangle,\\quad \\lVert\\nabla f\\rVert = ${f2(g)}`}
            />
          </p>
          <p>
            <Tex tex={`\\text{tangent plane: } z = ${f2(z0)} ${fx < 0 ? "-" : "+"} ${f2(Math.abs(fx))}(x - ${f2(x0)}) ${fy < 0 ? "-" : "+"} ${f2(Math.abs(fy))}(y - ${f2(y0)})`} />
          </p>
          <p className="text-muted">
            Gold arrow on the floor: the gradient, the uphill direction. Where it vanishes the tangent plane is flat: a max, a min or a saddle. Drag to orbit.
          </p>
        </div>
      }
    >
      <div className="h-80 w-full overflow-hidden rounded-xl bg-[#0b0b0d]" data-testid="surface-canvas">
        <Canvas key={key} camera={{ position: [P.R * 2.6, P.R * 2.0, P.R * 3.0], fov: 40 }} dpr={[1, 2]}>
          <ambientLight intensity={0.6} />
          <directionalLight position={[5, 8, 6]} intensity={1.0} />
          <directionalLight position={[-6, -3, -4]} intensity={0.35} />
          <Surface f={P.f} R={P.R} />
          {showPlane && <Plane f={P.f} x0={x0} y0={y0} s={P.R * 0.35} />}
          <mesh position={[x0, z0, -y0]}>
            <sphereGeometry args={[0.07, 16, 16]} />
            <meshStandardMaterial color="#FFFFFF" />
          </mesh>
          {arrow && <primitive object={arrow} />}
          <gridHelper args={[P.R * 2, 8, "#3a3a3a", "#222222"]} position={[0, floor, 0]} />
          <OrbitControls enablePan={false} makeDefault />
        </Canvas>
      </div>
    </WidgetFrame>
  );
}
