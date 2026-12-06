import { useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";

/**
 * Related rates: a ladder of length L slides with its foot moving away at a constant rate.
 * x² + y² = L² links the positions, so x·x′ + y·y′ = 0 links the rates: y′ = −(x/y)·x′.
 * The top speeds up as it nears the ground even though the foot moves steadily.
 */
const L = 10;
const SC = 22; // px per metre
const OX = 40;
const OY = 250;

export default function SlidingLadder({ rate = 1 }: { rate?: number }) {
  const [x, setX] = useState(6);
  const [dxdt, setDxdt] = useState(rate);
  const y = Math.sqrt(Math.max(L * L - x * x, 0));
  const dydt = y > 1e-6 ? (-x / y) * dxdt : -Infinity;

  return (
    <WidgetFrame
      title="Related rates: the sliding ladder"
      controls={
        <>
          <Slider
            label="Foot distance x (m)"
            value={x}
            min={0.5}
            max={9.95}
            step={0.05}
            onChange={setX}
            format={(v) => v.toFixed(2)}
          />
          <Slider
            label="dx/dt (m/s)"
            value={dxdt}
            min={0.2}
            max={3}
            step={0.1}
            onChange={setDxdt}
            format={(v) => v.toFixed(1)}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`x^2 + y^2 = ${L}^2 \\;\\Rightarrow\\; 2x\\frac{dx}{dt} + 2y\\frac{dy}{dt} = 0 \\;\\Rightarrow\\; \\frac{dy}{dt} = -\\frac{x}{y}\\frac{dx}{dt}`}
            />
          </p>
          <p>
            <Tex
              tex={`x = ${x.toFixed(2)},\\ y = ${y.toFixed(2)}:\\quad \\frac{dy}{dt} = -\\frac{${x.toFixed(2)}}{${y.toFixed(2)}}(${dxdt.toFixed(1)}) = ${Number.isFinite(dydt) ? dydt.toFixed(2) : "-\\infty"}\\ \\text{m/s}`}
            />
          </p>
          <p className="opacity-70">
            The foot moves steadily, but the top falls faster and faster as y
            shrinks.
          </p>
        </div>
      }
    >
      <svg
        viewBox="0 0 320 280"
        className="mx-auto w-full max-w-md"
        role="img"
        aria-label="Ladder against a wall"
      >
        <line
          x1={OX}
          y1={OY}
          x2={300}
          y2={OY}
          stroke="currentColor"
          strokeOpacity={0.5}
        />
        <line
          x1={OX}
          y1={OY}
          x2={OX}
          y2={20}
          stroke="currentColor"
          strokeOpacity={0.5}
          strokeWidth={3}
        />
        <line
          x1={OX + x * SC}
          y1={OY}
          x2={OX}
          y2={OY - y * SC}
          stroke="#FFD38C"
          strokeWidth={5}
          strokeLinecap="round"
        />
        <circle cx={OX + x * SC} cy={OY} r={5} fill="#5FF4D0" />
        <circle cx={OX} cy={OY - y * SC} r={5} fill="#F79BD3" />
        {/* foot velocity arrow */}
        <line
          x1={OX + x * SC}
          y1={OY + 14}
          x2={OX + x * SC + dxdt * 14}
          y2={OY + 14}
          stroke="#5FF4D0"
          strokeWidth={2.5}
          markerEnd="url(#ar-g)"
        />
        {/* top velocity arrow, clipped for display */}
        <line
          x1={OX - 14}
          y1={OY - y * SC}
          x2={OX - 14}
          y2={OY - y * SC + Math.min(-dydt * 14, 120)}
          stroke="#F79BD3"
          strokeWidth={2.5}
          markerEnd="url(#ar-p)"
        />
        <text
          x={OX + (x * SC) / 2}
          y={OY + 32}
          fontSize={12}
          fill="currentColor"
          textAnchor="middle"
        >
          x
        </text>
        <text
          x={OX + 8}
          y={OY - (y * SC) / 2}
          fontSize={12}
          fill="currentColor"
        >
          y
        </text>
        <text
          x={OX + (x * SC) / 2 + 8}
          y={OY - (y * SC) / 2 - 6}
          fontSize={12}
          fill="#FFD38C"
        >
          {L} m
        </text>
        <defs>
          <marker
            id="ar-g"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 z" fill="#5FF4D0" />
          </marker>
          <marker
            id="ar-p"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 z" fill="#F79BD3" />
          </marker>
        </defs>
      </svg>
    </WidgetFrame>
  );
}
