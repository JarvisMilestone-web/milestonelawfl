import { Drawing } from "@/components/HomeLayers";
import type { AssetId } from "@/lib/portal-sample";

/**
 * The drawing beside an asset in the funding review: the sample home, a bank
 * or a form, in the same line work as the home in four layers. The mark at
 * the corner says whether that asset's evidence has been reviewed.
 */

// ── The isometric kit the home drawing uses ─────────────────────────────
const S = 30;
const COS = Math.cos(Math.PI / 6);
type V = [number, number, number];
const P = ([x, y, z]: V): string => `${((x - y) * COS * S).toFixed(1)},${((x + y) * 0.5 * S - z * S).toFixed(1)}`;
const poly = (points: V[]) => points.map(P).join(" ");
const xy = (v: V): [number, number] => P(v).split(",").map(Number) as [number, number];

interface Box {
  x: [number, number];
  y: [number, number];
  z: [number, number];
}

/** A box as three visible faces: the one facing left, the one facing right, and the top. */
function Solid({ b, left = "#184a63", right = "#123a50", top = "#2a6b7c", stroke = "#8fd6cb" }: { b: Box; left?: string; right?: string; top?: string; stroke?: string }) {
  const l: V[] = [[b.x[0], b.y[1], b.z[0]], [b.x[1], b.y[1], b.z[0]], [b.x[1], b.y[1], b.z[1]], [b.x[0], b.y[1], b.z[1]]];
  const r: V[] = [[b.x[1], b.y[0], b.z[0]], [b.x[1], b.y[1], b.z[0]], [b.x[1], b.y[1], b.z[1]], [b.x[1], b.y[0], b.z[1]]];
  const t: V[] = [[b.x[0], b.y[0], b.z[1]], [b.x[1], b.y[0], b.z[1]], [b.x[1], b.y[1], b.z[1]], [b.x[0], b.y[1], b.z[1]]];
  return (
    <g strokeLinejoin="round" stroke={stroke} strokeWidth="1.1">
      <polygon points={poly(l)} fill={left} />
      <polygon points={poly(r)} fill={right} />
      <polygon points={poly(t)} fill={top} />
    </g>
  );
}

function Ground({ w, d }: { w: number; d: number }) {
  const [cx, cy] = xy([w / 2, d / 2, 0]);
  return (
    <>
      <ellipse cx={cx} cy={cy + 6} rx="190" ry="95" fill="none" stroke="rgba(143,214,203,0.2)" />
      <ellipse cx={cx} cy={cy + 6} rx="216" ry="108" fill="none" stroke="rgba(143,214,203,0.28)" strokeDasharray="2 7" />
    </>
  );
}

/** The mark at the corner: a filled check once the evidence is reviewed, a dashed ring until then. */
function Seal({ at, reviewed }: { at: V; reviewed: boolean }) {
  const [x, y] = xy(at);
  return reviewed ? (
    <g>
      <circle cx={x} cy={y} r="17" fill="#8fd6cb" />
      <path d={`M${x - 7},${y} l5,5 l9,-10`} fill="none" stroke="#081527" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ) : (
    <g>
      <circle cx={x} cy={y} r="17" fill="rgba(8,21,39,0.6)" stroke="#e3c56a" strokeWidth="1.6" strokeDasharray="4 4" />
      <circle cx={x} cy={y} r="2.4" fill="#e3c56a" />
    </g>
  );
}

function Bank({ reviewed }: { reviewed: boolean }) {
  const columns = [0.75, 2.05, 3.35, 4.65];
  return (
    <svg viewBox="-190 -150 400 330" role="img" aria-label={`A bank, drawn in outline. Its letter ${reviewed ? "has been reviewed" : "has not been reviewed yet"}.`} className="h-auto w-full">
      <Ground w={6} d={4} />
      {/* Steps */}
      <Solid b={{ x: [0, 6], y: [0, 4], z: [0, 0.3] }} left="#123049" right="#0e2740" top="#17405a" />
      <Solid b={{ x: [0.3, 5.7], y: [0.3, 3.7], z: [0.3, 0.6] }} left="#123049" right="#0e2740" top="#1c4a66" />
      {/* The hall behind the columns */}
      <Solid b={{ x: [0.7, 5.3], y: [0.7, 2.7], z: [0.6, 2.9] }} left="#103247" right="#0c2a3d" top="#184a63" />
      {/* A lit doorway */}
      <polygon points={poly([[2.6, 2.7, 0.6], [3.4, 2.7, 0.6], [3.4, 2.7, 2], [2.6, 2.7, 2]])} fill="rgba(227,197,106,0.7)" stroke="#e3c56a" strokeWidth="1" />
      {/* Columns along the front */}
      {columns.map((x) => (
        <Solid key={x} b={{ x: [x, x + 0.6], y: [2.9, 3.5], z: [0.6, 2.9] }} left="#1f5a75" right="#17485f" top="#3f8fa0" stroke="#a8e3da" />
      ))}
      {/* The beam, and the gable above it */}
      <Solid b={{ x: [0.3, 5.7], y: [0.3, 3.7], z: [2.9, 3.25] }} left="#184a63" right="#123a50" top="#2a6b7c" />
      <polygon points={poly([[0.3, 3.7, 3.25], [5.7, 3.7, 3.25], [3, 3.7, 4.35]])} fill="#1f5a75" stroke="#a8e3da" strokeWidth="1.1" strokeLinejoin="round" />
      <polygon points={poly([[5.7, 3.7, 3.25], [5.7, 0.3, 3.25], [3, 0.3, 4.35], [3, 3.7, 4.35]])} fill="#2a6b7c" stroke="#a8e3da" strokeWidth="1.1" strokeLinejoin="round" />
      <circle cx={xy([3, 3.7, 3.65])[0]} cy={xy([3, 3.7, 3.65])[1]} r="4" fill="none" stroke="#e3c56a" strokeWidth="1.4" />
      <Seal at={[6.6, 0.2, 1.4]} reviewed={reviewed} />
    </svg>
  );
}

function Form({ reviewed }: { reviewed: boolean }) {
  const z = 0.9;
  const lines = [1, 1.6, 2.2, 3.4, 4, 5.2, 5.8];
  return (
    <svg viewBox="-200 -70 400 330" role="img" aria-label={`A form with two names marked on it, drawn in outline. It ${reviewed ? "has been reviewed" : "has not been reviewed yet"}.`} className="h-auto w-full">
      <Ground w={5} d={7} />
      {/* Sheets beneath, then the form on top */}
      {[0, 0.45].map((h) => (
        <polygon key={h} points={poly([[0, 0, h], [5, 0, h], [5, 7, h], [0, 7, h]])} fill="rgba(95,191,178,0.05)" stroke="rgba(143,214,203,0.6)" strokeWidth="1.2" strokeLinejoin="round" />
      ))}
      <polygon points={poly([[0, 0, z], [5, 0, z], [5, 7, z], [0, 7, z]])} fill="rgba(18,48,73,0.92)" stroke="#a8e3da" strokeWidth="1.4" strokeLinejoin="round" />
      {/* A heading and the lines of the form */}
      <line x1={xy([0.6, 0.6, z])[0]} y1={xy([0.6, 0.6, z])[1]} x2={xy([3, 0.6, z])[0]} y2={xy([3, 0.6, z])[1]} stroke="#e3c56a" strokeWidth="3" strokeLinecap="round" />
      {lines.map((y) => (
        <line key={y} x1={xy([0.6, y, z])[0]} y1={xy([0.6, y, z])[1]} x2={xy([4.4, y, z])[0]} y2={xy([4.4, y, z])[1]} stroke="rgba(143,214,203,0.55)" strokeWidth="1.3" strokeLinecap="round" />
      ))}
      {/* The two rows that name a person */}
      {[2.8, 4.6].map((y) => (
        <g key={y}>
          <polygon points={poly([[0.45, y - 0.32, z], [4.55, y - 0.32, z], [4.55, y + 0.32, z], [0.45, y + 0.32, z]])} fill="rgba(227,197,106,0.14)" stroke="#e3c56a" strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx={xy([0.95, y, z])[0]} cy={xy([0.95, y, z])[1]} r="3.6" fill="#e3c56a" />
          <line x1={xy([1.5, y, z])[0]} y1={xy([1.5, y, z])[1]} x2={xy([3.6, y, z])[0]} y2={xy([3.6, y, z])[1]} stroke="#e3c56a" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ))}
      <Seal at={[5.6, 0.4, 1.6]} reviewed={reviewed} />
    </svg>
  );
}

export default function AssetArt({ asset, reviewed }: { asset: AssetId; reviewed: boolean }) {
  // The home is drawn with its recording plate lit: that is the evidence this asset turns on.
  if (asset === "home") return <Drawing active={2} stacked={false} />;
  return asset === "bank" ? <Bank reviewed={reviewed} /> : <Form reviewed={reviewed} />;
}
