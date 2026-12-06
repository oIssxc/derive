import { useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { shellVolume, washerVolume } from "./numeric";

/**
 * 3D solid of revolution, built from a 2D region swept around an axis.
 * Every solid is described in (r, h) coordinates: r = distance from the axis,
 * h = position along the axis. The outline of the region in that plane is
 * lathed around the axis; a slider sweeps it from 0 to 360°.
 *
 *  - washer spec: cross-sections perpendicular to the axis, outer radius R(u), inner r(u), u ∈ [a, b] along the axis.
 *  - shell spec:  cylinders parallel to the axis, radius u ∈ [a, b], from h = bottom(u) to h = top(u).
 */
type WasherSpec = {
  kind: "washer";
  a: number;
  b: number;
  R: (u: number) => number;
  r: (u: number) => number;
  formula: string;
};
type ShellSpec = {
  kind: "shell";
  a: number;
  b: number;
  top: (u: number) => number;
  bottom: (u: number) => number;
  formula: string;
};
type Spec = WasherSpec | ShellSpec;
type Preset = {
  key: string;
  label: string;
  axis: "x" | "y";
  region: string;
  exact: string;
  methods: { washer?: WasherSpec; shell?: ShellSpec };
};

const PRESETS: Preset[] = [
  {
    key: "sqrt",
    label: "Disk: √x about x-axis",
    axis: "x",
    region: "y = \\sqrt{x},\\ 0 \\le x \\le 4",
    exact: "8\\pi",
    methods: {
      washer: {
        kind: "washer",
        a: 0,
        b: 4,
        R: (x) => Math.sqrt(x),
        r: () => 0,
        formula: "V = \\pi\\int_0^4 (\\sqrt{x})^2\\,dx",
      },
    },
  },
  {
    key: "sphere",
    label: "Disk: sphere",
    axis: "x",
    region: "y = \\sqrt{1.5^2 - x^2}",
    exact: "\\tfrac43\\pi(1.5)^3 = 4.5\\pi",
    methods: {
      washer: {
        kind: "washer",
        a: -1.5,
        b: 1.5,
        R: (x) => Math.sqrt(Math.max(0, 2.25 - x * x)),
        r: () => 0,
        formula: "V = \\pi\\int_{-1.5}^{1.5} (2.25 - x^2)\\,dx",
      },
    },
  },
  {
    key: "washer",
    label: "Washer: x and x² about x-axis",
    axis: "x",
    region: "x^2 \\le y \\le x,\\ 0 \\le x \\le 1",
    exact: "\\tfrac{2\\pi}{15}",
    methods: {
      washer: {
        kind: "washer",
        a: 0,
        b: 1,
        R: (x) => x,
        r: (x) => x * x,
        formula: "V = \\pi\\int_0^1 \\big[x^2 - (x^2)^2\\big]\\,dx",
      },
    },
  },
  {
    key: "cup",
    label: "Same solid, two methods",
    axis: "y",
    region: "0 \\le y \\le x^2,\\ 0 \\le x \\le 1",
    exact: "\\tfrac{\\pi}{2}",
    methods: {
      shell: {
        kind: "shell",
        a: 0,
        b: 1,
        top: (x) => x * x,
        bottom: () => 0,
        formula: "V = 2\\pi\\int_0^1 x\\cdot x^2\\,dx",
      },
      washer: {
        kind: "washer",
        a: 0,
        b: 1,
        R: () => 1,
        r: (y) => Math.sqrt(y),
        formula: "V = \\pi\\int_0^1 \\big[1^2 - (\\sqrt{y})^2\\big]\\,dy",
      },
    },
  },
  {
    key: "bump",
    label: "Shell: 2x − x² about y-axis",
    axis: "y",
    region: "0 \\le y \\le 2x - x^2",
    exact: "\\tfrac{8\\pi}{3}",
    methods: {
      shell: {
        kind: "shell",
        a: 0,
        b: 2,
        top: (x) => 2 * x - x * x,
        bottom: () => 0,
        formula: "V = 2\\pi\\int_0^2 x(2x - x^2)\\,dx",
      },
    },
  },
];

const N = 96;

/** Closed outline of the region in (r, h) coordinates. */
function outline(s: Spec): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const u = s.a + ((s.b - s.a) * i) / N;
    pts.push(s.kind === "washer" ? [s.R(u), u] : [u, s.bottom(u)]);
  }
  for (let i = N; i >= 0; i--) {
    const u = s.a + ((s.b - s.a) * i) / N;
    pts.push(s.kind === "washer" ? [s.r(u), u] : [u, s.top(u)]);
  }
  pts.push(pts[0]!);
  return pts;
}

/** Outline of one representative slice (a thin washer or a thin shell) at parameter u. */
function sliceOutline(s: Spec, u: number): [number, number][] {
  const d = (s.b - s.a) / 60;
  if (s.kind === "washer") {
    const R = s.R(u);
    const r = Math.min(s.r(u), R - 1e-3);
    return [
      [r, u - d],
      [R, u - d],
      [R, u + d],
      [r, u + d],
      [r, u - d],
    ];
  }
  const lo = s.bottom(u);
  const hi = Math.max(s.top(u), lo + 1e-3);
  const r0 = Math.max(0, u - d);
  return [
    [r0, lo],
    [u + d, lo],
    [u + d, hi],
    [r0, hi],
    [r0, lo],
  ];
}

function solidVolume(s: Spec): number {
  return s.kind === "washer"
    ? washerVolume(s.R, s.r, s.a, s.b)
    : shellVolume(
        (u) => u,
        (u) => s.top(u) - s.bottom(u),
        s.a,
        s.b,
      );
}

function Solid({
  spec,
  axis,
  sweep,
  u,
  showSlice,
}: {
  spec: Spec;
  axis: "x" | "y";
  sweep: number;
  u: number;
  showSlice: boolean;
}) {
  // Lathe sweeps around local +Y starting at phiStart. For the x-axis we place the
  // profile on local −X (phiStart = −π/2) and rotate the group so local Y → world X.
  const sgn = axis === "x" ? -1 : 1;
  const phiStart = (sgn * Math.PI) / 2;
  const pts = useMemo(() => outline(spec), [spec]);
  const lathe = useMemo(
    () =>
      new THREE.LatheGeometry(
        pts.map(([r, h]) => new THREE.Vector2(Math.max(r, 0), h)),
        72,
        phiStart,
        Math.max(sweep, 0.0001),
      ),
    [pts, phiStart, sweep],
  );
  const shape = useMemo(() => {
    const sh = new THREE.Shape(
      pts.map(([r, h]) => new THREE.Vector2(sgn * r, h)),
    );
    return new THREE.ShapeGeometry(sh);
  }, [pts, sgn]);
  const slicePts = useMemo(() => sliceOutline(spec, u), [spec, u]);
  const slice = useMemo(
    () =>
      new THREE.LatheGeometry(
        slicePts.map(([r, h]) => new THREE.Vector2(Math.max(r, 0), h)),
        72,
        0,
        Math.PI * 2,
      ),
    [slicePts],
  );
  const lo = Math.min(...pts.map((p) => p[1])) - 0.6;
  const hi = Math.max(...pts.map((p) => p[1])) + 0.6;
  const mid = (lo + hi) / 2;

  return (
    <group rotation={[0, 0, axis === "x" ? -Math.PI / 2 : 0]}>
      <group position={[0, -mid, 0]}>
        <mesh geometry={lathe}>
          <meshStandardMaterial
            color="#7ED6FF"
            transparent
            opacity={showSlice ? 0.28 : 0.55}
            side={THREE.DoubleSide}
            metalness={0.1}
            roughness={0.55}
            depthWrite={false}
          />
        </mesh>
        <mesh geometry={shape}>
          <meshStandardMaterial color="#FFD38C" side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={shape} rotation={[0, sweep, 0]}>
          <meshStandardMaterial
            color="#FFD38C"
            transparent
            opacity={0.6}
            side={THREE.DoubleSide}
          />
        </mesh>
        {showSlice && (
          <mesh geometry={slice}>
            <meshStandardMaterial color="#5FF4D0" side={THREE.DoubleSide} />
          </mesh>
        )}
        {/* axis of revolution */}
        <mesh position={[0, (lo + hi) / 2, 0]}>
          <cylinderGeometry args={[0.02, 0.02, hi - lo, 8]} />
          <meshBasicMaterial color="#FF8CC6" />
        </mesh>
      </group>
    </group>
  );
}

export default function SolidOfRevolution({
  preset: preset0 = "sqrt",
  method: method0,
}: {
  preset?: string;
  method?: "washer" | "shell";
}) {
  const [key, setKey] = useState(
    PRESETS.some((p) => p.key === preset0) ? preset0 : "sqrt",
  );
  const P = PRESETS.find((p) => p.key === key)!;
  const available = (["washer", "shell"] as const).filter((m) => P.methods[m]);
  const [methodPref, setMethod] = useState<"washer" | "shell">(
    method0 ?? "washer",
  );
  const method: "washer" | "shell" = P.methods[methodPref]
    ? methodPref
    : (available[0] ?? "washer");
  const spec = P.methods[method]!;
  const [sweepDeg, setSweep] = useState(300);
  const [s, setS] = useState(0.5);
  const [showSlice, setShowSlice] = useState(true);
  const u = spec.a + s * (spec.b - spec.a);
  const V = useMemo(() => solidVolume(spec), [spec]);
  const d =
    spec.kind === "washer"
      ? P.axis === "x"
        ? "x"
        : "y"
      : P.axis === "y"
        ? "x"
        : "y";

  const pts = outline(spec);
  const maxR = Math.max(...pts.map((p) => Math.abs(p[0])));
  const hs = pts.map((p) => p[1]);
  const size = Math.max(2 * maxR, Math.max(...hs) - Math.min(...hs));
  const cam =
    1.1 * Math.hypot(2 * maxR, Math.max(...hs) - Math.min(...hs)) + 0.4;
  const floor =
    P.axis === "x"
      ? -maxR - 0.25
      : -(Math.max(...hs) - Math.min(...hs)) / 2 - 0.6;

  const sliceTex =
    spec.kind === "washer"
      ? `dV = \\pi\\big[R^2 - r^2\\big]\\,d${d} = \\pi\\big[${spec.R(u).toFixed(2)}^2 - ${spec.r(u).toFixed(2)}^2\\big]\\,d${d}`
      : `dV = 2\\pi\\,(\\text{radius})(\\text{height})\\,d${d} = 2\\pi(${u.toFixed(2)})(${(spec.top(u) - spec.bottom(u)).toFixed(2)})\\,d${d}`;

  return (
    <WidgetFrame
      title="Solid of revolution"
      controls={
        <>
          <Segmented
            label="Solid"
            value={key}
            onChange={(k) => {
              setKey(k);
              setS(0.5);
            }}
            options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
          />
          {available.length > 1 && (
            <Segmented<"washer" | "shell">
              label="Method"
              value={method}
              onChange={setMethod}
              options={available.map((m) => ({
                value: m,
                label: m === "washer" ? "Washers" : "Shells",
              }))}
            />
          )}
          <Slider
            label="Revolve"
            value={sweepDeg}
            min={0}
            max={360}
            step={1}
            onChange={setSweep}
            format={(v) => `${v}°`}
          />
          <Slider
            label={`Slice at ${d}`}
            value={s}
            min={0}
            max={1}
            step={0.005}
            onChange={setS}
            format={() => u.toFixed(2)}
          />
          <label className="flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={showSlice}
              onChange={(e) => setShowSlice(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Show one{" "}
            {spec.kind === "washer"
              ? spec.r(u) > 1e-9
                ? "washer"
                : "disk"
              : "shell"}
          </label>
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            Region <Tex tex={P.region} /> revolved about the{" "}
            <strong>{P.axis}-axis</strong> (pink). Drag to orbit; scroll to
            zoom.
          </p>
          <p>
            <Tex tex={sliceTex} />
          </p>
          <p>
            <Tex tex={`${spec.formula} = ${V.toFixed(4)}`} />{" "}
            <span className="text-muted">
              (exact: <Tex tex={P.exact} />)
            </span>
          </p>
        </div>
      }
    >
      <div
        className="h-80 w-full overflow-hidden rounded-xl bg-[#0b0b0d]"
        data-testid="solid-canvas"
      >
        <Canvas
          key={`${key}-${method}`}
          camera={{ position: [cam * 0.8, cam * 0.55, cam], fov: 40 }}
          dpr={[1, 2]}
        >
          <ambientLight intensity={0.6} />
          <directionalLight position={[5, 8, 6]} intensity={1.1} />
          <directionalLight position={[-6, -3, -4]} intensity={0.35} />
          <Solid
            spec={spec}
            axis={P.axis}
            sweep={(sweepDeg * Math.PI) / 180}
            u={u}
            showSlice={showSlice}
          />
          <gridHelper
            args={[
              Math.ceil(size * 3),
              Math.ceil(size * 3) * 2,
              "#333333",
              "#1c1c1c",
            ]}
            position={[0, floor, 0]}
          />
          <OrbitControls enablePan={false} makeDefault />
        </Canvas>
      </div>
    </WidgetFrame>
  );
}
