// Miniature d'une strat : radar + utilitaires + chemins, en lecture seule
import { smooth, toSvgPoints } from "@/lib/geometry";
import { UTILITY_RADIUS_UNITS, getMap, unitsToNormalized } from "@/lib/maps";
import { PLAYER_COLORS, Strat, UTILITY_COLORS } from "@/lib/types";

const VB = 1000;

export default function StratThumbnail({ strat }: { strat: Strat }) {
  const map = getMap(strat.map);
  const smokeR = unitsToNormalized(map, UTILITY_RADIUS_UNITS.smoke) * VB;
  const mollyR = unitsToNormalized(map, UTILITY_RADIUS_UNITS.molotov) * VB;

  return (
    <svg viewBox={`0 0 ${VB} ${VB}`} className="h-full w-full">
      <image href={map.radar} width={VB} height={VB} opacity={0.55} />
      {strat.elements.filter((el) => !el.level).map((el) => {
        if (el.kind === "path") {
          if (el.points.length < 2) return null;
          return (
            <polyline
              key={el.id}
              points={toSvgPoints(smooth(el.points), VB)}
              fill="none"
              stroke={PLAYER_COLORS[el.player]}
              strokeWidth={9}
              strokeDasharray={el.style === "walk" ? "22 14" : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        }
        const cx = el.at.x * VB;
        const cy = el.at.y * VB;
        if (el.kind === "smoke")
          return <circle key={el.id} cx={cx} cy={cy} r={smokeR} fill={UTILITY_COLORS.smoke} fillOpacity={0.75} />;
        if (el.kind === "molotov")
          return <circle key={el.id} cx={cx} cy={cy} r={mollyR} fill={UTILITY_COLORS.molotov} fillOpacity={0.7} />;
        if (el.kind === "player")
          return <circle key={el.id} cx={cx} cy={cy} r={16} fill={PLAYER_COLORS[el.player]} stroke="#0a1122" strokeWidth={3} />;
        return <circle key={el.id} cx={cx} cy={cy} r={14} fill={UTILITY_COLORS[el.kind]} />;
      })}
    </svg>
  );
}
