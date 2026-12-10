import { useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { imageDrawX, isMirror, principalRays, signedFocal, thinLensImage, type OpticMode } from "./optics";

const MODE_OPTIONS: { value: OpticMode; label: string }[] = [
  { value: "converging", label: "Converging lens" },
  { value: "diverging", label: "Diverging lens" },
  { value: "concave-mirror", label: "Concave mirror" },
  { value: "convex-mirror", label: "Convex mirror" },
];

// World units are cm. Element at x = 0.
const W = 360;
const H = 210;
const S = 3; // px per cm
const X0 = W / 2;
const Y0 = H / 2;
const HOBJ = 8;
const DO_MIN = 2;
const DO_MAX = 58;
const sx = (x: number) => X0 + x * S;
const sy = (y: number) => Y0 - y * S;

const RAY_COLORS = { 1: "#FFB36B", 2: "#7ED6FF", 3: "#B9F18C" } as const;
const OBJ = "#F0F0F0";
const IMG = "#FF8FB1";

function Arrow({ x, h, color, dashed, label }: { x: number; h: number; color: string; dashed?: boolean; label: string }) {
  const tipY = sy(h);
  const dir = h >= 0 ? 1 : -1;
  return (
    <g stroke={color} fill={color}>
      <line x1={sx(x)} y1={sy(0)} x2={sx(x)} y2={tipY + dir * 5} strokeWidth={3} strokeDasharray={dashed ? "4 3" : undefined} />
      <polygon points={`${sx(x)},${tipY} ${sx(x) - 5},${tipY + dir * 8} ${sx(x) + 5},${tipY + dir * 8}`} />
      <text x={sx(x)} y={h >= 0 ? tipY - 5 : tipY + 13} fontSize={10} textAnchor="middle" stroke="none">
        {label}
      </text>
    </g>
  );
}

/** Thin lens / spherical mirror ray diagram with the three principal rays and the image equation. */
export default function ThinLens({ mode: mode0 = "converging" }: { mode?: OpticMode }) {
  const [mode, setMode] = useState<OpticMode>(mode0);
  const [fMag, setFMag] = useState(12);
  const [dObj, setDObj] = useState(30);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const f = signedFocal(mode, fMag);
  const img = thinLensImage(dObj, f);
  const mirror = isMirror(mode);
  const rays = principalRays(mode, dObj, HOBJ, fMag, 140);
  const imgX = img.atInfinity ? null : imageDrawX(mode, img.di);
  const imgH = img.m * HOBJ;

  const toDo = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    if (r.width === 0) return;
    const xWorld = ((clientX - r.left) / r.width * W - X0) / S;
    setDObj(Math.round(Math.min(DO_MAX, Math.max(DO_MIN, -xWorld)) * 2) / 2);
  };
  const onDown = (e: RPointerEvent<SVGGElement>) => {
    dragging.current = true;
    svgRef.current?.setPointerCapture?.(e.pointerId);
    toDo(e.clientX);
  };
  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    if (dragging.current) toDo(e.clientX);
  };
  const onUp = () => {
    dragging.current = false;
  };

  const element = (() => {
    const top = sy(26);
    const bot = sy(-26);
    const x = sx(0);
    if (mode === "converging" || mode === "diverging") {
      const out = mode === "converging" ? -1 : 1; // arrowheads point outwards for converging
      return (
        <g stroke="#B9A7FF" fill="#B9A7FF">
          <ellipse cx={x} cy={Y0} rx={mode === "converging" ? 5 : 2} ry={26 * S} fill="#B9A7FF" fillOpacity={0.12} stroke="none" />
          <line x1={x} y1={top} x2={x} y2={bot} strokeWidth={2} />
          <polygon points={`${x},${top + (out < 0 ? 0 : 8)} ${x - 6},${top + (out < 0 ? 8 : 0)} ${x + 6},${top + (out < 0 ? 8 : 0)}`} />
          <polygon points={`${x},${bot - (out < 0 ? 0 : 8)} ${x - 6},${bot - (out < 0 ? 8 : 0)} ${x + 6},${bot - (out < 0 ? 8 : 0)}`} />
        </g>
      );
    }
    // mirror facing left: concave curves toward the object, convex away
    const bulge = mode === "concave-mirror" ? 8 : -8;
    const edgeX = x - bulge / 2;
    return (
      <g>
        <path d={`M${edgeX},${top} Q${x + bulge / 2},${Y0} ${edgeX},${bot}`} fill="none" stroke="#B9A7FF" strokeWidth={3} />
        {Array.from({ length: 11 }, (_, i) => {
          const y = top + (i / 10) * (bot - top);
          return <line key={i} x1={x + 4} y1={y} x2={x + 10} y2={y - 6} stroke="#B9A7FF" strokeWidth={1} opacity={0.6} />;
        })}
      </g>
    );
  })();

  // Focal points: lens has F on both sides; mirror's F is in front (concave) or behind (convex).
  const focals = mirror ? [{ x: -f, l: "F" }, { x: -2 * f, l: "C" }] : [{ x: -fMag, l: "F" }, { x: fMag, l: "F′" }, { x: -2 * fMag, l: "2F" }, { x: 2 * fMag, l: "2F′" }];

  const describe = img.atInfinity
    ? "no image (rays leave parallel: image at infinity)"
    : `${img.real ? "real" : "virtual"}, ${img.upright ? "upright" : "inverted"}, ${img.magnified ? "magnified" : "reduced"}`;
  const side = img.atInfinity ? "" : mirror ? (img.real ? "in front of the mirror" : "behind the mirror") : img.real ? "on the far side of the lens" : "on the object's side of the lens";

  return (
    <WidgetFrame
      title="Lenses and mirrors"
      controls={
        <>
          <Segmented label="Element" options={MODE_OPTIONS} value={mode} onChange={setMode} />
          <Slider label="Focal length |f|" value={fMag} min={5} max={25} step={0.5} onChange={setFMag} format={(v) => `${v.toFixed(1)} cm`} />
          <Slider label="Object distance dₒ" value={dObj} min={DO_MIN} max={DO_MAX} step={0.5} onChange={setDObj} format={(v) => `${v.toFixed(1)} cm`} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={
                img.atInfinity
                  ? `\\frac{1}{d_o} + \\frac{1}{d_i} = \\frac{1}{f}:\\ d_o = f = ${f.toFixed(1)}\\ \\text{cm} \\Rightarrow d_i \\to \\infty`
                  : `\\frac{1}{${dObj.toFixed(1)}} + \\frac{1}{d_i} = \\frac{1}{${f.toFixed(1)}} \\Rightarrow d_i = ${img.di.toFixed(1)}\\ \\text{cm},\\quad m = -\\frac{d_i}{d_o} = ${img.m.toFixed(2)}`
              }
            />
          </p>
          <p>
            Image: <strong>{describe}</strong>
            {side && `, ${side}`}
            {!img.atInfinity && ` (height ${imgH.toFixed(1)} cm for an ${HOBJ} cm object).`}
          </p>
          <p className="text-muted">
            Drag the object (or use the slider). Watch the converging lens or concave mirror as the object crosses F: the real, inverted image runs off to infinity and comes back as a virtual, upright, magnified one. Diverging lenses and convex mirrors only ever make small upright virtual images. Dashed lines are virtual: light only appears to come from there. Sign convention: f &gt; 0 converging/concave, dᵢ &gt; 0 real image.
          </p>
        </div>
      }
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none rounded-lg bg-[color-mix(in_oklab,var(--accent)_4%,transparent)]"
        role="img"
        aria-label={`Ray diagram: object ${dObj} cm from a ${mode.replace("-", " ")} with focal length ${f} cm; image ${describe}`}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <defs>
          <clipPath id="thinlens-clip">
            <rect x={0} y={0} width={W} height={H} />
          </clipPath>
        </defs>
        <line x1={0} y1={Y0} x2={W} y2={Y0} stroke="currentColor" className="text-muted" strokeWidth={1} opacity={0.6} />
        {focals.map((p) =>
          Math.abs(p.x) <= 58 ? (
            <g key={p.l} fill="currentColor" className="text-muted">
              <circle cx={sx(p.x)} cy={Y0} r={2.5} />
              <text x={sx(p.x)} y={Y0 + 13} fontSize={9} textAnchor="middle">{p.l}</text>
            </g>
          ) : null,
        )}
        {element}
        <g clipPath="url(#thinlens-clip)">
          {rays.map((r, i) => (
            <line
              key={i}
              x1={sx(r.x1)}
              y1={sy(r.y1)}
              x2={sx(r.x2)}
              y2={sy(r.y2)}
              stroke={RAY_COLORS[r.ray]}
              strokeWidth={r.kind === "virtual" ? 1.2 : 1.6}
              strokeDasharray={r.kind === "virtual" ? "4 4" : undefined}
              opacity={r.kind === "virtual" ? 0.8 : 1}
            />
          ))}
          {imgX !== null && Math.abs(imgX) < 70 && <Arrow x={imgX} h={imgH} color={IMG} dashed={!img.real} label={img.real ? "real image" : "virtual image"} />}
        </g>
        <g onPointerDown={onDown} style={{ cursor: "ew-resize" }}>
          <rect x={sx(-dObj) - 12} y={sy(HOBJ) - 14} width={24} height={HOBJ * S + 18} fill="transparent" />
          <Arrow x={-dObj} h={HOBJ} color={OBJ} label="object ↔" />
        </g>
        <g fontSize={9}>
          <text x={6} y={H - 22} fill={RAY_COLORS[1]}>1 parallel → F</text>
          <text x={6} y={H - 12} fill={RAY_COLORS[2]}>2 through {mirror ? "vertex" : "centre"}</text>
          <text x={6} y={H - 2} fill={RAY_COLORS[3]}>3 via F → parallel</text>
        </g>
      </svg>
    </WidgetFrame>
  );
}
