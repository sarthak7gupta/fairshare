/** Before/after debt simplification — inline SVG for landing. */
import type { ReactNode } from "react";
export function LandingDebtFlowSvg() {
  return (
    <div className="grid sm:grid-cols-2 gap-6 items-center">
      <div className="md-card-raised p-4">
        <p className="text-xs font-black uppercase tracking-wider text-[var(--md-muted)] mb-3">
          Before (messy)
        </p>
        <svg
          viewBox="0 0 320 150"
          className="w-full h-auto text-[var(--md-ink)]"
          role="img"
          aria-label="Four people with four separate debts before simplification"
        >
          <defs>
            <marker id="landing-flow-owe" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,0 L7,3.5 L0,7" fill="#e11d48" />
            </marker>
            <marker id="landing-flow-owed" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,0 L7,3.5 L0,7" fill="var(--md-green)" />
            </marker>
          </defs>

          {/* You */}
          <circle cx="48" cy="75" r="20" fill="var(--md-green-soft)" stroke="var(--md-green)" strokeWidth="2" />
          <text x="48" y="79" textAnchor="middle" className="fill-current text-[11px] font-bold">
            You
          </text>
          {/* Bob */}
          <circle cx="160" cy="32" r="18" fill="var(--md-surface)" stroke="var(--md-border-strong)" strokeWidth="1.5" />
          <text x="160" y="36" textAnchor="middle" className="fill-[var(--md-muted)] text-[10px] font-semibold">
            Bob
          </text>
          {/* Alice */}
          <circle cx="278" cy="75" r="18" fill="var(--md-surface)" stroke="var(--md-border-strong)" strokeWidth="1.5" />
          <text x="278" y="79" textAnchor="middle" className="fill-[var(--md-muted)] text-[10px] font-semibold">
            Alice
          </text>
          {/* Carol */}
          <circle cx="160" cy="118" r="18" fill="var(--md-surface)" stroke="var(--md-border-strong)" strokeWidth="1.5" />
          <text x="160" y="122" textAnchor="middle" className="fill-[var(--md-muted)] text-[10px] font-semibold">
            Carol
          </text>

          {/* You → Bob ₹200 */}
          <path
            d="M66 62 L142 42"
            stroke="#e11d48"
            strokeWidth="2"
            fill="none"
            markerEnd="url(#landing-flow-owe)"
          />
          <EdgeLabel x={92} y={46} fill="#be123c">
            ₹200
          </EdgeLabel>

          {/* Bob → Alice ₹150 */}
          <path
            d="M177 38 L258 68"
            stroke="#e11d48"
            strokeWidth="2"
            fill="none"
            markerEnd="url(#landing-flow-owe)"
          />
          <EdgeLabel x={210} y={46} fill="#be123c">
            ₹150
          </EdgeLabel>

          {/* You → Carol ₹240 (you still owe — red; green reserved for “after”) */}
          <path
            d="M66 88 L142 108"
            stroke="#e11d48"
            strokeWidth="2"
            fill="none"
            markerEnd="url(#landing-flow-owe)"
          />
          <EdgeLabel x={92} y={104} fill="#be123c">
            ₹240
          </EdgeLabel>

          {/* Carol → Alice ₹90 */}
          <path
            d="M177 112 L258 82"
            stroke="#e11d48"
            strokeWidth="2"
            fill="none"
            markerEnd="url(#landing-flow-owe)"
          />
          <EdgeLabel x={210} y={102} fill="#be123c">
            ₹90
          </EdgeLabel>
        </svg>
      </div>

      <div className="md-card-raised p-4 border-[var(--md-green)]">
        <p className="text-xs font-black uppercase tracking-wider text-[var(--md-green)] mb-3">
          After Fairshare
        </p>
        <svg
          viewBox="0 0 320 120"
          className="w-full h-auto"
          role="img"
          aria-label="One payment from you to Alice after simplification"
        >
          <defs>
            <marker id="landing-flow-after" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8" fill="var(--md-green)" />
            </marker>
          </defs>
          <circle cx="70" cy="60" r="22" fill="var(--md-green-soft)" stroke="var(--md-green)" strokeWidth="2" />
          <text x="70" y="64" textAnchor="middle" className="fill-[var(--md-ink)] text-[11px] font-bold">
            You
          </text>
          <circle cx="250" cy="60" r="20" fill="var(--md-surface)" stroke="var(--md-border-strong)" strokeWidth="2" />
          <text x="250" y="64" textAnchor="middle" className="fill-[var(--md-muted)] text-[10px] font-semibold">
            Alice
          </text>
          <path
            d="M94 60 H228"
            stroke="var(--md-green)"
            strokeWidth="3"
            fill="none"
            markerEnd="url(#landing-flow-after)"
          />
          <EdgeLabel x={162} y={44} fill="var(--md-green)" large>
            ₹440 once
          </EdgeLabel>
        </svg>
      </div>
    </div>
  );
}

function EdgeLabel({
  x,
  y,
  fill,
  children,
  large,
}: {
  x: number;
  y: number;
  fill: string;
  children: ReactNode;
  large?: boolean;
}) {
  const text = String(children);
  const w = large ? text.length * 7 + 12 : text.length * 6.5 + 10;
  const h = large ? 18 : 14;
  return (
    <g>
      <rect
        x={x - w / 2}
        y={y - h / 2 - 1}
        width={w}
        height={h}
        rx={3}
        fill="var(--md-surface)"
        stroke="var(--md-border)"
        strokeWidth="1"
      />
      <text
        x={x}
        y={y + (large ? 4 : 3)}
        textAnchor="middle"
        fill={fill}
        className={large ? "text-[11px] font-bold font-mono" : "text-[9px] font-bold font-mono"}
      >
        {children}
      </text>
    </g>
  );
}
