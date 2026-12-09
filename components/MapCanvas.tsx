"use client";

import { useEffect, useRef, useState } from "react";
import { dist, smooth, toSvgPoints } from "@/lib/geometry";
import { MapConfig, UTILITY_RADIUS_UNITS, unitsToNormalized } from "@/lib/maps";
import {
  PLAYER_COLORS,
  PathElement,
  PlayerElement,
  PlayerSlot,
  Point,
  StratElement,
  UTILITY_DURATION,
  UtilityElement,
  isUtility,
} from "@/lib/types";

export type Tool = "select" | "smoke" | "flash" | "molotov" | "he" | "path" | "player" | "setFrom";

type Props = {
  map: MapConfig;
  elements: StratElement[];
  tool: Tool;
  selectedIds: string[];
  // null = tout afficher ; sinon on affiche l'état du round à ce temps-là
  previewTime: number | null;
  spawns: Point[]; // 5 spawns du camp de la strat (index 0 = spawn 1)
  focusSpawns: PlayerSlot[]; // spawns dont on affiche les stuffs et chemins
  playing: boolean; // lecture du round en cours : on montre tout
  showAll: boolean; // « Afficher tous les stuffs »
  radar: string; // image de l'étage affiché
  level: number; // étage affiché (0 = principal) : seuls ses éléments sont montrés
  onSpawnClick: (slot: PlayerSlot, additive: boolean) => void;
  onMapClick: (p: Point) => void;
  onFreehandPath: (pts: Point[]) => void;
  onSelectionChange: (ids: string[]) => void;
  onMoveUtility: (id: string, p: Point) => void;
  activePlayer: PlayerSlot; // spawn actif (couleur de l'aperçu quand on place un joueur)
  onPlacePlayer: (at: Point, facing?: number) => void; // outil Joueur : clic, ou clic + glisser pour la direction
  onRotatePlayer: (id: string, facing: number) => void;
};

// Angle (degrés) du regard de `from` vers `to`, en coordonnées de la radar
function angleTo(from: Point, to: Point) {
  return Math.round((Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI);
}

const VB = 1000; // viewBox 0 → 1000

type Rect = { a: Point; b: Point };

export default function MapCanvas(props: Props) {
  const { map, elements, tool, selectedIds, previewTime, spawns, focusSpawns, showAll } = props;

  // Éléments visibles (uniquement ceux de l'étage affiché) :
  // - « Afficher tous les stuffs » ou élément sélectionné → visible
  // - spawn(s) choisi(s) → seulement leurs éléments, même en déroulant la timeline
  // - aucun spawn choisi → tout le round quand on déroule la timeline ou qu'on la joue, sinon rien
  const timelineActive = props.playing || previewTime !== null;
  const isVisible = (el: StratElement) =>
    (el.level ?? 0) === props.level &&
    (showAll ||
      selectedIds.includes(el.id) ||
      (focusSpawns.length > 0 ? focusSpawns.includes(el.player) : timelineActive));
  const svgRef = useRef<SVGSVGElement>(null);
  const [radarOk, setRadarOk] = useState<boolean | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [hover, setHover] = useState<Point | null>(null);
  // Tracé à main levée en cours (outil Chemin, bouton maintenu)
  const stroke = useRef<{ pts: Point[]; moved: boolean } | null>(null);
  const [freehand, setFreehand] = useState<Point[] | null>(null);
  // Rectangle de sélection en cours (outil Sélection)
  const marquee = useRef<{ rect: Rect; additive: boolean } | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<Rect | null>(null);
  // Outil Joueur : position cliquée + direction en cours (si on glisse)
  const [placing, setPlacing] = useState<{ at: Point; facing?: number } | null>(null);
  // Joueur en train d'être tourné avec sa poignée
  const [rotateId, setRotateId] = useState<string | null>(null);

  // Vérifie si l'image de radar existe dans /public
  useEffect(() => {
    const img = new Image();
    img.onload = () => setRadarOk(true);
    img.onerror = () => setRadarOk(false);
    img.src = props.radar;
  }, [props.radar]);

  function toPoint(e: React.PointerEvent | React.MouseEvent): Point {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  }

  // Comme toPoint, mais renvoie null si la souris est hors de la map.
  // Sert au tracé à main levée : certains événements arrivent avec des coordonnées (0, 0)
  // et, ramenés sur le bord, ils créaient un point parasite dans le coin de la map.
  function toPointInside(e: React.PointerEvent): Point | null {
    const rect = svgRef.current!.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return null;
    return { x, y };
  }

  function elementsInRect(r: Rect) {
    const x1 = Math.min(r.a.x, r.b.x), x2 = Math.max(r.a.x, r.b.x);
    const y1 = Math.min(r.a.y, r.b.y), y2 = Math.max(r.a.y, r.b.y);
    const inside = (p: Point) => p.x >= x1 && p.x <= x2 && p.y >= y1 && p.y <= y2;
    return elements
      .filter((el) => isVisible(el) && (el.kind === "path" ? smooth(el.points).some(inside) : inside(el.at)))
      .map((el) => el.id);
  }

  // Clic sur un élément : sélection simple, ou ajout/retrait avec Shift / Ctrl
  function clickElement(id: string, e: React.PointerEvent) {
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      props.onSelectionChange(
        selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id],
      );
    } else if (!selectedIds.includes(id)) {
      props.onSelectionChange([id]);
    }
  }

  const smokeR = unitsToNormalized(map, UTILITY_RADIUS_UNITS.smoke) * VB;
  const mollyR = unitsToNormalized(map, UTILITY_RADIUS_UNITS.molotov) * VB;

  const cursor = tool === "select" ? (dragId ? "grabbing" : "default") : "crosshair";


  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-line bg-ground/80 shadow-xl shadow-black/30">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VB} ${VB}`}
        className="absolute inset-0 h-full w-full touch-none select-none"
        style={{ cursor }}
        onPointerDown={(e) => {
          const p = toPoint(e);
          if (tool === "path") {
            const start = toPointInside(e);
            if (!start) return;
            svgRef.current?.setPointerCapture(e.pointerId);
            stroke.current = { pts: [start], moved: false };
            return;
          }
          if (tool === "player") {
            svgRef.current?.setPointerCapture(e.pointerId);
            setPlacing({ at: p });
            return;
          }
          if (tool !== "select") return props.onMapClick(p);
          // Outil Sélection, clic sur le fond : début d'un rectangle de sélection
          svgRef.current?.setPointerCapture(e.pointerId);
          marquee.current = { rect: { a: p, b: p }, additive: e.shiftKey || e.ctrlKey || e.metaKey };
        }}
        onPointerMove={(e) => {
          const p = toPoint(e);
          setHover(p);
          if (dragId) return props.onMoveUtility(dragId, p);
          if (rotateId) {
            const el = elements.find((x) => x.id === rotateId);
            if (el && el.kind === "player") props.onRotatePlayer(rotateId, angleTo(el.at, p));
            return;
          }
          if (placing) {
            // on glisse assez loin → la direction suit la souris
            if (dist(placing.at, p) > 0.012) setPlacing({ at: placing.at, facing: angleTo(placing.at, p) });
            return;
          }
          const s = stroke.current;
          if (s) {
            const inside = toPointInside(e);
            if (!inside) return; // hors de la map : on ignore
            if (dist(s.pts[s.pts.length - 1], inside) > 0.003) s.pts.push(inside);
            if (!s.moved && dist(s.pts[0], inside) > 0.015) s.moved = true;
            if (s.moved) setFreehand([...s.pts]);
            return;
          }
          const m = marquee.current;
          if (m) {
            m.rect = { a: m.rect.a, b: p };
            if (dist(m.rect.a, p) > 0.01) setMarqueeRect(m.rect);
          }
        }}
        onPointerUp={() => {
          setDragId(null);
          setRotateId(null);
          if (placing) {
            props.onPlacePlayer(placing.at, placing.facing);
            setPlacing(null);
            return;
          }
          const s = stroke.current;
          if (s) {
            stroke.current = null;
            setFreehand(null);
            // Main levée uniquement : un simple clic sans glisser ne fait rien
            if (s.moved) props.onFreehandPath(s.pts);
            return;
          }
          const m = marquee.current;
          if (m) {
            marquee.current = null;
            setMarqueeRect(null);
            const moved = dist(m.rect.a, m.rect.b) > 0.01;
            const ids = moved ? elementsInRect(m.rect) : [];
            if (m.additive) props.onSelectionChange([...new Set([...selectedIds, ...ids])]);
            else props.onSelectionChange(ids);
          }
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#1f2c4a" strokeWidth="1" />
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
          <image data-bg="1" href={props.radar} x="0" y="0" width={VB} height={VB} />
        ) : (
          <rect data-bg="1" x="0" y="0" width={VB} height={VB} fill="url(#grid)" />
        )}

        {/* Spawns : petits carrés numérotés (clic = afficher / masquer les chemins de ce spawn) */}
        {spawns.map((s, i) => {
          const slot = (i + 1) as PlayerSlot;
          const focused = focusSpawns.includes(slot);
          const size = focused ? 24 : 20;
          return (
            <g
              key={slot}
              style={{ cursor: "pointer" }}
              opacity={focusSpawns.length === 0 || focused ? 1 : 0.55}
              onPointerDown={(e) => {
                if (tool !== "select") return; // outil Chemin : on peut commencer le tracé sur le spawn
                e.stopPropagation();
                props.onSpawnClick(slot, e.shiftKey);
              }}
            >
              <rect
                x={s.x * VB - size / 2}
                y={s.y * VB - size / 2}
                width={size}
                height={size}
                rx="5"
                fill={PLAYER_COLORS[slot]}
                stroke={focused ? "white" : "#0a1122"}
                strokeWidth={focused ? 3 : 2}
              />
              <text
                x={s.x * VB}
                y={s.y * VB + 5}
                textAnchor="middle"
                fontSize="14"
                fontWeight="800"
                fill="#0a1122"
                pointerEvents="none"
              >
                {slot}
              </text>
            </g>
          );
        })}

        {/* Chemins */}
        {elements
          .filter((el): el is PathElement => el.kind === "path" && isVisible(el))
          .map((el) => (
            <PathShape
              key={el.id}
              el={el}
              selected={selectedIds.includes(el.id)}
              previewTime={previewTime}
              onPointerDown={(e) => {
                if (tool !== "select") return;
                e.stopPropagation();
                clickElement(el.id, e);
              }}
            />
          ))}

        {/* Utilitaires */}
        {elements
          .filter((el): el is UtilityElement => isUtility(el) && isVisible(el))
          .map((el) => (
            <UtilityShape
              key={el.id}
              el={el}
              smokeR={smokeR}
              mollyR={mollyR}
              selected={selectedIds.includes(el.id)}
              previewTime={previewTime}
              onPointerDown={(e) => {
                if (tool !== "select") return;
                e.stopPropagation();
                clickElement(el.id, e);
                if (!(e.shiftKey || e.ctrlKey || e.metaKey)) setDragId(el.id);
              }}
            />
          ))}

        {/* Joueurs placés */}
        {elements
          .filter((el): el is PlayerElement => el.kind === "player" && isVisible(el))
          .map((el) => (
            <PlayerShape
              key={el.id}
              el={el}
              selected={selectedIds.includes(el.id)}
              previewTime={previewTime}
              onPointerDown={(e) => {
                if (tool !== "select") return;
                e.stopPropagation();
                clickElement(el.id, e);
                if (!(e.shiftKey || e.ctrlKey || e.metaKey)) setDragId(el.id);
              }}
              // poignée pour tourner le regard : seulement si ce joueur est le seul sélectionné
              onHandleDown={
                tool === "select" && selectedIds.length === 1 && selectedIds[0] === el.id
                  ? (e) => {
                      e.stopPropagation();
                      svgRef.current?.setPointerCapture(e.pointerId);
                      setRotateId(el.id);
                    }
                  : undefined
              }
            />
          ))}

        {/* Joueur en cours de placement (outil Joueur) */}
        {placing && (
          <g opacity={0.75} pointerEvents="none">
            {placing.facing !== undefined && (
              <VisionCone cx={placing.at.x * VB} cy={placing.at.y * VB} facing={placing.facing} color={PLAYER_COLORS[props.activePlayer]} />
            )}
            <circle cx={placing.at.x * VB} cy={placing.at.y * VB} r="16" fill={PLAYER_COLORS[props.activePlayer]} stroke="white" strokeWidth="3" />
          </g>
        )}

        {/* Chemin en cours de tracé (lissé) */}
        {freehand && freehand.length > 1 && (
          <polyline
            points={toSvgPoints(smooth(freehand), VB)}
            fill="none"
            stroke="white"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.9}
            pointerEvents="none"
          />
        )}

        {/* Aperçu de la smoke avant de la poser */}
        {tool === "smoke" && hover && (
          <circle cx={hover.x * VB} cy={hover.y * VB} r={smokeR} fill="#d4d4d8" opacity="0.25" pointerEvents="none" />
        )}

        {/* Rectangle de sélection */}
        {marqueeRect && (
          <rect
            x={Math.min(marqueeRect.a.x, marqueeRect.b.x) * VB}
            y={Math.min(marqueeRect.a.y, marqueeRect.b.y) * VB}
            width={Math.abs(marqueeRect.a.x - marqueeRect.b.x) * VB}
            height={Math.abs(marqueeRect.a.y - marqueeRect.b.y) * VB}
            fill="#7c8cff"
            fillOpacity="0.12"
            stroke="#7c8cff"
            strokeWidth="2"
            strokeDasharray="8 6"
            rx="6"
            pointerEvents="none"
          />
        )}
      </svg>

      {radarOk === false && (
        <div className="pointer-events-none absolute left-3 top-3 max-w-xs rounded-xl bg-panel/95 p-3 text-xs text-muted">
          Radar introuvable. Place l&apos;image dans <code className="text-ink">public{props.radar}</code>{" "}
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
      {el.kind === "flash" && <polygon points={star(cx, cy, 18, 8)} fill="#fef9c3" {...ring} />}
      {el.kind === "he" && <circle cx={cx} cy={cy} r="13" fill="#ef4444" {...ring} />}
      {el.label && (el.kind === "smoke" || el.kind === "molotov") && (
        <text x={cx} y={cy + 5} textAnchor="middle" fontSize="16" fontWeight="700" fill="#09090b" pointerEvents="none">
          {el.label}
        </text>
      )}
      {/* Badge « clip » : ce stuff a une vidéo de lineup */}
      {el.clipPath && (
        <g transform={`translate(${cx + 16}, ${cy - 30})`} pointerEvents="none">
          <rect x="-13" y="-10" width="26" height="20" rx="6" fill="#0a1122" stroke={color} strokeWidth="2" />
          <polygon points="-4,-5 -4,5 5,0" fill="white" />
        </g>
      )}
    </g>
  );
}

// Joueur placé : rond à la couleur du spawn, avec son numéro (et son nom en dessous)
const CONE_LENGTH = 42; // longueur du cône de vision (unités du viewBox)
const CONE_HALF_ANGLE = 25; // demi-ouverture du cône, en degrés
const HANDLE_DIST = 50; // distance de la poignée de rotation

// Cône de vision : un « part de pizza » dans la direction du regard
function VisionCone({ cx, cy, facing, color }: { cx: number; cy: number; facing: number; color: string }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const a1 = rad(facing - CONE_HALF_ANGLE);
  const a2 = rad(facing + CONE_HALF_ANGLE);
  const p1 = { x: cx + Math.cos(a1) * CONE_LENGTH, y: cy + Math.sin(a1) * CONE_LENGTH };
  const p2 = { x: cx + Math.cos(a2) * CONE_LENGTH, y: cy + Math.sin(a2) * CONE_LENGTH };
  return (
    <path
      d={`M ${cx} ${cy} L ${p1.x} ${p1.y} A ${CONE_LENGTH} ${CONE_LENGTH} 0 0 1 ${p2.x} ${p2.y} Z`}
      fill={color}
      fillOpacity="0.3"
      stroke={color}
      strokeOpacity="0.8"
      strokeWidth="2"
      pointerEvents="none"
    />
  );
}

function PlayerShape({
  el,
  selected,
  previewTime,
  onPointerDown,
  onHandleDown,
}: {
  el: PlayerElement;
  selected: boolean;
  previewTime: number | null;
  onPointerDown: (e: React.PointerEvent) => void;
  onHandleDown?: (e: React.PointerEvent) => void;
}) {
  const color = PLAYER_COLORS[el.player];
  const cx = el.at.x * VB;
  const cy = el.at.y * VB;
  // En mode preview : en pointillés tant qu'il n'est pas encore en place
  const pending = previewTime !== null && previewTime < el.time;
  // Poignée : dans la direction du regard (ou vers le haut s'il n'en a pas encore)
  const handleAngle = (((el.facing ?? -90) * Math.PI) / 180);
  const hx = cx + Math.cos(handleAngle) * HANDLE_DIST;
  const hy = cy + Math.sin(handleAngle) * HANDLE_DIST;

  return (
    <g style={{ cursor: "pointer" }} onPointerDown={onPointerDown} opacity={pending ? 0.35 : 1}>
      {el.facing !== undefined && <VisionCone cx={cx} cy={cy} facing={el.facing} color={color} />}
      {onHandleDown && (
        <g style={{ cursor: "grab" }} onPointerDown={onHandleDown}>
          <line x1={cx} y1={cy} x2={hx} y2={hy} stroke="white" strokeWidth="2" strokeDasharray="4 4" opacity="0.8" />
          <circle cx={hx} cy={hy} r="10" fill="white" stroke={color} strokeWidth="3" />
          <title>Glisse pour tourner le regard</title>
        </g>
      )}
      {selected && <circle cx={cx} cy={cy} r="24" fill="white" fillOpacity="0.25" />}
      <circle
        cx={cx}
        cy={cy}
        r="16"
        fill={color}
        stroke={selected ? "white" : "#0a1122"}
        strokeWidth={selected ? 4 : 3}
        strokeDasharray={pending ? "5 4" : undefined}
      />
      <text x={cx} y={cy + 6} textAnchor="middle" fontSize="17" fontWeight="800" fill="#0a1122" pointerEvents="none">
        {el.player}
      </text>
      {el.label && (
        <text
          x={cx}
          y={cy + 36}
          textAnchor="middle"
          fontSize="15"
          fontWeight="700"
          fill="white"
          stroke="#0a1122"
          strokeWidth="4"
          paintOrder="stroke"
          pointerEvents="none"
        >
          {el.label}
        </text>
      )}
    </g>
  );
}

function PathShape({
  el,
  selected,
  previewTime,
  onPointerDown,
}: {
  el: PathElement;
  selected: boolean;
  previewTime: number | null;
  onPointerDown: (e: React.PointerEvent) => void;
}) {
  const color = PLAYER_COLORS[el.player];
  if (el.points.length < 2) return null;
  // Courbe lisse : sert à l'affichage ET à l'animation du joueur
  const curve = smooth(el.points).map((p) => ({ x: p.x * VB, y: p.y * VB }));
  const all = toSvgPoints(curve, 1);

  // En preview : on montre le chemin parcouru + la position du joueur
  let progress = 1;
  if (previewTime !== null) {
    const span = Math.max(0.1, el.endTime - el.startTime);
    progress = Math.min(1, Math.max(0, (previewTime - el.startTime) / span));
  }
  const { done, head } = partialPath(curve, progress);
  const dash = el.style === "walk" ? "14 10" : undefined;

  return (
    <g style={{ cursor: "pointer" }} onPointerDown={onPointerDown}>
      {selected && (
        <polyline points={all} fill="none" stroke="white" strokeOpacity={0.35} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />
      )}
      {/* trajet complet (en fantôme pendant la lecture) */}
      <polyline
        points={all}
        fill="none"
        stroke={color}
        strokeOpacity={previewTime === null ? 0.95 : 0.2}
        strokeWidth={selected ? 7 : 5}
        strokeDasharray={dash}
        strokeLinecap="round"
        strokeLinejoin="round"
        markerEnd={previewTime === null ? `url(#arrow-${el.player})` : undefined}
      />
      {/* zone de clic plus large */}
      <polyline points={all} fill="none" stroke="transparent" strokeWidth="22" />
      {previewTime !== null && progress > 0 && (
        <>
          <polyline
            points={toSvgPoints(done, 1)}
            fill="none"
            stroke={color}
            strokeWidth={selected ? 7 : 5}
            strokeDasharray={dash}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx={head.x} cy={head.y} r="12" fill={color} stroke="#09090b" strokeWidth="3" />
          <text x={head.x} y={head.y + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill="#09090b">
            {el.player}
          </text>
        </>
      )}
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
