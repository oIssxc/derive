import { useEffect, useMemo, useState } from "react";
import { Circle, Coordinates, Mafs, Point, Polygon, Polyline, Text } from "mafs";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { GM_EARTH, R_EARTH, circularSpeed, escapeSpeed, integrateOrbit, orbitElements, sampleAt, sweptWedges } from "./dynamics";

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

const fmt = (x: number, d = 2) => x.toFixed(d);
const km = (r: number) => `${Math.round((r - R_EARTH) / 1000).toLocaleString("en-US")} km`;
const LOOP_SECONDS = 8; // real seconds per orbit (or per reference period)
const WEDGES = 8;

function duration(s: number): string {
  if (!Number.isFinite(s)) return "∞";
  if (s < 2 * 3600) return `${fmt(s / 60, 1)} min`;
  if (s < 3 * 86400) return `${fmt(s / 3600, 2)} h`;
  return `${fmt(s / 86400, 1)} days`;
}

/** Speed fraction scale with markers at circular (1) and escape (√2) speed. */
function SpeedScale({ f }: { f: number }) {
  const W = 320;
  const x = (v: number) => 10 + ((v - 0.5) / 1.0) * (W - 20);
  return (
    <svg viewBox={`0 0 ${W} 34`} className="w-full" role="img" aria-label={`Launch speed ${fmt(f)} v_circ; circular at 1, escape at 1.41`}>
      <rect x={x(0.5)} y={10} width={x(Math.SQRT2) - x(0.5)} height={6} fill="#6BCB77" opacity={0.35} />
      <rect x={x(Math.SQRT2)} y={10} width={x(1.5) - x(Math.SQRT2)} height={6} fill="#FF6B6B" opacity={0.35} />
      <line x1={x(1)} x2={x(1)} y1={6} y2={20} stroke="#c8c8c8" />
      <text x={x(1)} y={30} fontSize={9} textAnchor="middle" fill="#c8c8c8">
        v_circ
      </text>
      <line x1={x(Math.SQRT2)} x2={x(Math.SQRT2)} y1={4} y2={22} stroke="#FF6B6B" strokeWidth={2} />
      <text x={x(Math.SQRT2)} y={30} fontSize={9} textAnchor="middle" fill="#FF6B6B">
        v_esc = √2 v_circ
      </text>
      <text x={x(0.75)} y={30} fontSize={9} textAnchor="middle" fill="#6BCB77">
        bound
      </text>
      <polygon points={`${x(f)},9 ${x(f) - 5},1 ${x(f) + 5},1`} fill="var(--accent)" />
    </svg>
  );
}

/** Horizontal launch at altitude h: ellipse, circle, crash or escape, with Kepler's second law wedges. */
export default function OrbitLab() {
  const [hKm, setHKm] = useState(2000);
  const [f, setF] = useState(1.2);
  const [showAreas, setShowAreas] = useState(false);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [clock, setClock] = useState(0);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setClock((x) => x + dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const r0 = R_EARTH + hKm * 1000;
  const vc = circularSpeed(r0);
  const v0 = f * vc;
  const el = orbitElements(r0, v0);
  const crashes = el.rPeri < R_EARTH;
  const Tcirc = 2 * Math.PI * Math.sqrt((r0 * r0 * r0) / GM_EARTH);
  const tRef = el.bound ? el.period : 3 * Tcirc;

  // View: whole closed orbit, capped so a near-escape ellipse does not shrink the planet to a dot.
  const ext = (el.bound && !crashes ? Math.min(el.rApo, 14 * r0) : el.bound ? r0 : 3.5 * r0) * 1.12;
  const path = useMemo(
    () => integrateOrbit(r0, v0, { tEnd: el.bound ? el.period : 3 * 2 * Math.PI * Math.sqrt((r0 * r0 * r0) / GM_EARTH), rSurface: R_EARTH, rMax: el.bound ? Infinity : ext * 1.6 }),
    [r0, v0, el.bound, el.period, ext],
  );
  const tPathEnd = path.t[path.t.length - 1] ?? 0;
  const pts = useMemo(() => {
    const n = path.x.length;
    const stride = Math.max(1, Math.ceil(n / 1500));
    const out: [number, number][] = [];
    for (let i = 0; i < n; i += stride) out.push([(path.x[i] ?? 0) / R_EARTH, (path.y[i] ?? 0) / R_EARTH]);
    out.push([(path.x[n - 1] ?? 0) / R_EARTH, (path.y[n - 1] ?? 0) / R_EARTH]);
    return out;
  }, [path]);
  const wedges = useMemo(
    () => (showAreas && !path.hit ? sweptWedges(path, el.bound ? el.period : tPathEnd, WEDGES, 30).map((w) => w.map(([x, y]) => [x / R_EARTH, y / R_EARTH] as [number, number])) : []),
    [showAreas, path, el.bound, el.period, tPathEnd],
  );

  // Animation time: one reference period per LOOP_SECONDS; a crash or escape replays after a pause.
  const tSim = (() => {
    const t = (clock / LOOP_SECONDS) * tRef;
    if (el.bound && !path.hit) return t % el.period;
    return Math.min(t % (tPathEnd * 1.25), tPathEnd);
  })();
  const [sx, sy] = sampleAt(path, tSim);
  const rNow = Math.hypot(sx, sy);
  const vNow = Math.sqrt(Math.max(0, 2 * (el.energy + GM_EARTH / rNow)));
  const E = ext / R_EARTH;
  const btn = "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-[var(--accent)]";
  const status = crashes ? "bound, but the orbit dips below the surface: it crashes" : el.bound ? (Math.abs(f - 1) < 1e-9 ? "bound: circular orbit" : "bound: ellipse") : "unbound: escapes (parabola/hyperbola)";

  return (
    <WidgetFrame
      title="Orbit lab"
      controls={
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => setPlaying(!playing)} aria-pressed={playing}>
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className={btn} onClick={() => setClock(0)}>
              <RotateCcw className="size-3.5" /> Restart
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-ink">
              <input type="checkbox" checked={showAreas} onChange={(e) => setShowAreas(e.target.checked)} className="accent-[var(--accent)]" />
              Equal areas (Kepler's 2nd law)
            </label>
          </div>
          <Slider label="Altitude h" value={hKm} min={200} max={20000} step={100} onChange={(v) => (setHKm(v), setClock(0))} format={(v) => `${v.toLocaleString("en-US")} km`} />
          <Slider label="Speed v₀ / v_circ" value={f} min={0.5} max={1.5} step={0.01} onChange={(v) => (setF(v), setClock(0))} format={(v) => fmt(v)} />
          <SpeedScale f={f} />
        </>
      }
      caption={
        <p>
          Start at 1.00 (a circle), then speed up: the far side swings out into a longer ellipse until, past √2 ≈ 1.41, the total energy turns positive and the satellite never returns. Slow down and the
          near side dips toward Earth. Turn on the equal-area wedges: each takes the same time, so they are long and thin far out and short and fat near perigee, where the satellite is fastest.
        </p>
      }
    >
      <Mafs height={320} viewBox={{ x: [-E, E], y: [-E, E], padding: 0 }} pan={false} zoom={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: niceStep(2 * E), labels: (v) => `${fmt(v, 0)}R` }} yAxis={{ lines: niceStep(2 * E), labels: () => "" }} />
        {wedges.map((w, i) => (
          <Polygon key={i} points={w} color={i % 2 ? "#6BA8FF" : "#FFB36B"} fillOpacity={i % 2 ? 0.18 : 0.32} weight={1} strokeOpacity={0.6} />
        ))}
        <Circle center={[0, 0]} radius={1} color="#4a7bc0" fillOpacity={0.6} />
        <Text x={0} y={0} size={11} color="#F0F0F0">
          Earth
        </Text>
        <Polyline points={pts} color="var(--accent)" weight={2} />
        <Point x={r0 / R_EARTH} y={0} color="#c8c8c8" opacity={0.6} />
        <Point x={sx / R_EARTH} y={sy / R_EARTH} color="#F0F0F0" />
      </Mafs>
      <p className="mt-1 text-xs text-muted">
        Distances in Earth radii (R = 6370 km); launched from the grey dot moving straight up the page. {el.bound && !crashes && el.rApo > 14 * r0 ? "Apogee is beyond the view." : ""}
        {showAreas && path.hit ? " (Wedges need a path that does not hit the planet.)" : ""}
      </p>

      <div className="mt-2 grid gap-x-4 gap-y-1 text-xs text-muted sm:grid-cols-2">
        <p>
          v₀ = <span className="font-mono text-ink">{fmt(v0 / 1000, 2)} km/s</span> · v_circ = <span className="font-mono text-ink">{fmt(vc / 1000, 2)} km/s</span> · v_esc ={" "}
          <span className="font-mono text-ink">{fmt(escapeSpeed(r0) / 1000, 2)} km/s</span>
        </p>
        <p>
          Energy per kg ε = v²/2 − GM/r = <span className="font-mono text-ink">{fmt(el.energy / 1e6, 2)} MJ/kg</span> {el.energy < 0 ? "(< 0)" : "(≥ 0)"} →{" "}
          <span className="font-semibold text-ink">{status}</span>
        </p>
        <p>
          Perigee: <span className="font-mono text-ink">{crashes ? `${km(el.rPeri)} (inside Earth)` : km(el.rPeri)}</span> · Apogee: <span className="font-mono text-ink">{el.bound ? km(el.rApo) : "∞"}</span>{" "}
          (altitudes) · e = <span className="font-mono text-ink">{fmt(el.e, 3)}</span>
        </p>
        <p>
          Period (Kepler III): <span className="font-mono text-ink">{el.bound ? duration(el.period) : "none (unbound)"}</span> · now: r ={" "}
          <span className="font-mono text-ink">{km(rNow)}</span> alt., v = <span className="font-mono text-ink">{fmt(vNow / 1000, 2)} km/s</span>
        </p>
        <p className="overflow-x-auto sm:col-span-2">
          <Tex
            tex={`T = 2\\pi\\sqrt{\\frac{a^3}{GM}},\\quad a = -\\frac{GM}{2\\varepsilon}${el.bound ? ` = ${fmt(el.a / 1000, 0)}\\ \\text{km}` : ""},\\quad v_{\\text{esc}} = \\sqrt{2}\\,v_{\\text{circ}} = \\sqrt{\\frac{2GM}{r}}`}
          />
        </p>
      </div>
    </WidgetFrame>
  );
}

function niceStep(range: number): number {
  if (!(range > 0)) return 1;
  const raw = range / 6;
  const p = 10 ** Math.floor(Math.log10(raw));
  const r = raw / p;
  return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * p;
}
