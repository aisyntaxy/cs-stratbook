"use client";

import { useEffect, useRef, useState } from "react";
import { MapConfig, UTILITY_RADIUS_UNITS, unitsToNormalized } from "@/lib/maps";
import {
  PLAYER_COLORS,
  PathElement,
  Point,
  StratElement,
  UTILITY_DURATION,
  UtilityElement,
} from "@/lib/types";

export type Tool = "select" | "smoke" | "flash" | "molotov" | "he" | "path" | "setFrom";

type Props = {
  map: MapConfig;
  elements: StratElement[];
  tool: Tool;
  selectedId: string | null;
  draftPath: Point[];
  // null = tout afficher ; sinon on affiche l'état du round à ce temps-là
  previewTime: number | null;
  onMapClick: (p: Point) => void;
  onMapDoubleClick: () => void;
  onSelect: (id: string | null) => void;
  onMoveUtility: (id: string, p: Point) => void;
};

const VB = 1000; // viewBox 0 → 1000

export default function MapCanvas(props: Props) {
  const { map, elements, tool, selectedId, draftPath, previewTime } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const [radarOk, setRadarOk] = useState<boolean | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [hover, setHover] = useState<Point | null>(null);

  // Vérifie si l'image de radar existe dans /public
  useEffect(() => {
    const img = new Image();
    img.onload = () => setRadarOk(true);
    img.onerror = () => setRadarOk(false);
    img.src = map.radar;
  }, [map.radar]);

  function toPoint(e: React.PointerEvent | React.MouseEvent): Point {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  }

  const smokeR = unitsToNormalized(map, UTILITY_RADIUS_UNITS.smoke) * VB;
  const mollyR = unitsToNormalized(map, UTILITY_RADIUS_UNITS.molotov) * VB;

  const cursor = tool === "select" ? (dragId ? "grabbing" : "default") : "crosshair";

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VB} ${VB}`}
        className="absolute inset-0 h-full w-full select-none"
        style={{ cursor }}
        onPointerDown={(e) => {
          if (tool !== "select") props.onMapClick(toPoint(e));
          else if (e.target === svgRef.current || (e.target as SVGElement).dataset.bg) props.onSelect(null);
        }}
        onDoubleClick={() => tool === "path" && props.onMapDoubleClick()}
        onPointerMove={(e) => {
          const p = toPoint(e);
          setHover(p);
          if (dragId) props.onMoveUtility(dragId, p);
        }}
        onPointerUp={() => setDragId(null)}
        onPointerLeave={() => {
          setDragId(null);
          setHover(null);
        }}
      >
        <defs>
          <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#27272a" strokeWidth="1" />
          </pattern>
          {[1, 2, 3, 4, 5].map((n) => (
            <marker
              key={n}
              id={`arrow-${n}`}
              viewBox="0 0 10 10"
              refX="6"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill={PLAYER_COLORS[n as 1]} />
            </marker>
          ))}
        </defs>

        {/* Fond : radar ou grille */}
        {radarOk ? (
          <image data-bg="1" href={map.radar} x="0" y="0" width={VB} height={VB} />
        ) : (
          <rect data-bg="1" x="0" y="0" width={VB} height={VB} fill="url(#grid)" />
        )}

        {/* Chemins */}
        {elements
          .filter((el): el is PathElement => el.kind === "path")
          .map((el) => (
            <PathShape
              key={el.id}
              el={el}
              selected={el.id === selectedId}
              previewTime={previewTime}
              onSelect={() => props.onSelect(el.id)}
            />
          ))}

        {/* Utilitaires */}
        {elements
          .filter((el): el is UtilityElement => el.kind !== "path")
          .map((el) => (
            <UtilityShape
              key={el.id}
              el={el}
              smokeR={smokeR}
              mollyR={mollyR}
              selected={el.id === selectedId}
              previewTime={previewTime}
              onPointerDown={(e) => {
                if (tool !== "select") return;
                e.stopPropagation();
                props.onSelect(el.id);
                setDragId(el.id);
              }}
            />
          ))}

        {/* Chemin en cours de tracé */}
        {draftPath.length > 0 && (
          <polyline
            points={[...draftPath, ...(hover ? [hover] : [])]
              .map((p) => `${p.x * VB},${p.y * VB}`)
              .join(" ")}
            fill="none"
            stroke="white"
            strokeWidth="4"
            strokeDasharray="10 8"
            pointerEvents="none"
          />
        )}

        {/* Aperçu de la smoke avant de la poser */}
        {tool === "smoke" && hover && (
          <circle
            cx={hover.x * VB}
            cy={hover.y * VB}
            r={smokeR}
            fill="#d4d4d8"
            opacity="0.25"
            pointerEvents="none"
          />
        )}
      </svg>

      {radarOk === false && (
        <div className="pointer-events-none absolute left-3 top-3 max-w-xs rounded bg-zinc-950/90 p-3 text-xs text-zinc-400">
          Radar introuvable. Place l&apos;image dans <code className="text-zinc-200">public{map.radar}</code>{" "}
          (voir CLAUDE.md).
        </div>
      )}
    </div>
  );
}

function UtilityShape({
  el,
  smokeR,
  mollyR,
  selected,
  previewTime,
  onPointerDown,
}: {
  el: UtilityElement;
  smokeR: number;
  mollyR: number;
  selected: boolean;
  previewTime: number | null;
  onPointerDown: (e: React.PointerEvent) => void;
}) {
  const color = PLAYER_COLORS[el.player];
  // En mode preview : visible seulement pendant la durée d'effet
  let opacity = 1;
  if (previewTime !== null) {
    const active = previewTime >= el.time && previewTime < el.time + UTILITY_DURATION[el.kind];
    if (!active) opacity = previewTime < el.time ? 0.12 : 0;
  }
  if (opacity === 0) return null;

  const cx = el.at.x * VB;
  const cy = el.at.y * VB;
  const ring = selected ? { stroke: "white", strokeWidth: 4 } : { stroke: color, strokeWidth: 3 };

  return (
    <g opacity={opacity} style={{ cursor: "pointer" }} onPointerDown={onPointerDown}>
      {el.from && (
        <>
          <line
            x1={el.from.x * VB}
            y1={el.from.y * VB}
            x2={cx}
            y2={cy}
            stroke={color}
            strokeWidth="2"
            strokeDasharray="6 6"
          />
          <circle cx={el.from.x * VB} cy={el.from.y * VB} r="7" fill={color} />
        </>
      )}
      {el.kind === "smoke" && <circle cx={cx} cy={cy} r={smokeR} fill="#d4d4d8" fillOpacity="0.6" {...ring} />}
      {el.kind === "molotov" && <circle cx={cx} cy={cy} r={mollyR} fill="#f97316" fillOpacity="0.45" {...ring} />}
      {el.kind === "flash" && (
        <polygon
          points={star(cx, cy, 18, 8)}
          fill="#fef9c3"
          {...ring}
        />
      )}
      {el.kind === "he" && <circle cx={cx} cy={cy} r="13" fill="#ef4444" {...ring} />}
      {el.label && (
        <text
          x={cx}
          y={cy + 5}
          textAnchor="middle"
          fontSize="16"
          fontWeight="700"
          fill="#09090b"
          pointerEvents="none"
        >
          {el.kind === "smoke" || el.kind === "molotov" ? el.label : ""}
        </text>
      )}
    </g>
  );
}

function PathShape({
  el,
  selected,
  previewTime,
  onSelect,
}: {
  el: PathElement;
  selected: boolean;
  previewTime: number | null;
  onSelect: () => void;
}) {
  const color = PLAYER_COLORS[el.player];
  const pts = el.points.map((p) => ({ x: p.x * VB, y: p.y * VB }));
  if (pts.length < 2) return null;

  // En preview : on montre le chemin parcouru + la position du joueur
  let progress = 1;
  if (previewTime !== null) {
    const span = Math.max(0.1, el.endTime - el.startTime);
    progress = Math.min(1, Math.max(0, (previewTime - el.startTime) / span));
  }
  const { done, head } = partialPath(pts, progress);
  const dash = el.style === "walk" ? "14 10" : undefined;

  return (
    <g style={{ cursor: "pointer" }} onPointerDown={(e) => (e.stopPropagation(), onSelect())}>
      {/* trajet complet en fantôme */}
      <polyline
        points={pts.map((p) => `${p.x},${p.y}`).join(" ")}
        fill="none"
        stroke={color}
        strokeOpacity={previewTime === null ? 0.9 : 0.2}
        strokeWidth={selected ? 8 : 5}
        strokeDasharray={dash}
        strokeLinecap="round"
        strokeLinejoin="round"
        markerEnd={previewTime === null ? `url(#arrow-${el.player})` : undefined}
      />
      {/* zone de clic plus large */}
      <polyline points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="transparent" strokeWidth="22" />
      {previewTime !== null && progress > 0 && (
        <>
          <polyline
            points={done.map((p) => `${p.x},${p.y}`).join(" ")}
            fill="none"
            stroke={color}
            strokeWidth={selected ? 8 : 5}
            strokeDasharray={dash}
            strokeLinecap="round"
          />
          <circle cx={head.x} cy={head.y} r="12" fill={color} stroke="#09090b" strokeWidth="3" />
          <text x={head.x} y={head.y + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill="#09090b">
            {el.player}
          </text>
        </>
      )}
      {selected && pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="5" fill="white" />)}
    </g>
  );
}

// Coupe une polyligne à un pourcentage de sa longueur
function partialPath(pts: { x: number; y: number }[], t: number) {
  const segs = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
  const total = segs.reduce((a, b) => a + b, 0);
  let remaining = total * t;
  const done = [pts[0]];
  for (let i = 0; i < segs.length; i++) {
    if (remaining >= segs[i]) {
      done.push(pts[i + 1]);
      remaining -= segs[i];
    } else {
      const r = segs[i] === 0 ? 0 : remaining / segs[i];
      const p = {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * r,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * r,
      };
      done.push(p);
      return { done, head: p };
    }
  }
  return { done, head: pts[pts.length - 1] };
}

function star(cx: number, cy: number, outer: number, inner: number) {
  const out: string[] = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / 8) * i - Math.PI / 2;
    out.push(`${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`);
  }
  return out.join(" ");
}
