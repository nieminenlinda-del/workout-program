import { MUSCLE_LABEL, muscleHeatLevel, type MuscleGroup, type MuscleSetCounts } from '../../domain/muscleMap';

const HEAT = ['#4a5160', '#8a6230', '#c4842e', '#e8a04a', '#f6d08a'] as const;

function fill(counts: MuscleSetCounts, group: MuscleGroup, max: number): string {
  return HEAT[muscleHeatLevel(counts[group], max)];
}

export function BodyMap({ counts }: { counts: MuscleSetCounts }) {
  const max = Math.max(0, ...Object.values(counts));
  return (
    <div className="os-bodymap">
      <svg viewBox="0 0 220 280" role="img" aria-label="Front body map of sets trained in the last 7 days">
        <text x="110" y="16" textAnchor="middle" fill="#9a9488" fontSize="11">
          Front
        </text>
        <ellipse cx="110" cy="40" rx="16" ry="18" fill="#5a6170" />
        <rect x="98" y="56" width="24" height="14" rx="6" fill="#5a6170" />
        <path d="M78 74 Q110 68 142 74 L150 118 Q110 128 70 118 Z" fill={fill(counts, 'chest', max)} />
        <ellipse cx="70" cy="82" rx="14" ry="12" fill={fill(counts, 'front_delts', max)} />
        <ellipse cx="150" cy="82" rx="14" ry="12" fill={fill(counts, 'front_delts', max)} />
        <ellipse cx="58" cy="96" rx="10" ry="16" fill={fill(counts, 'side_delts', max)} />
        <ellipse cx="162" cy="96" rx="10" ry="16" fill={fill(counts, 'side_delts', max)} />
        <rect x="48" y="108" width="16" height="36" rx="8" fill={fill(counts, 'biceps', max)} />
        <rect x="156" y="108" width="16" height="36" rx="8" fill={fill(counts, 'biceps', max)} />
        <rect x="46" y="144" width="14" height="32" rx="7" fill="#5a6170" />
        <rect x="160" y="144" width="14" height="32" rx="7" fill="#5a6170" />
        <path d="M86 120 Q110 116 134 120 L130 168 Q110 176 90 168 Z" fill={fill(counts, 'core', max)} />
        <path d="M84 170 Q110 166 136 170 L132 196 Q110 204 88 196 Z" fill={fill(counts, 'glutes', max)} />
        <rect x="86" y="198" width="20" height="48" rx="9" fill={fill(counts, 'quads', max)} />
        <rect x="114" y="198" width="20" height="48" rx="9" fill={fill(counts, 'quads', max)} />
        <rect x="88" y="246" width="16" height="26" rx="7" fill={fill(counts, 'calves', max)} />
        <rect x="116" y="246" width="16" height="26" rx="7" fill={fill(counts, 'calves', max)} />
      </svg>
      <svg viewBox="0 0 220 280" role="img" aria-label="Back body map of sets trained in the last 7 days">
        <text x="110" y="16" textAnchor="middle" fill="#9a9488" fontSize="11">
          Back
        </text>
        <ellipse cx="110" cy="40" rx="16" ry="18" fill="#5a6170" />
        <rect x="98" y="56" width="24" height="14" rx="6" fill="#5a6170" />
        <path d="M80 74 Q110 70 140 74 L146 108 Q110 114 74 108 Z" fill={fill(counts, 'upper_back', max)} />
        <ellipse cx="70" cy="84" rx="13" ry="11" fill={fill(counts, 'rear_delts', max)} />
        <ellipse cx="150" cy="84" rx="13" ry="11" fill={fill(counts, 'rear_delts', max)} />
        <path d="M78 108 Q92 130 96 158 L78 150 Q70 128 78 108 Z" fill={fill(counts, 'lats', max)} />
        <path d="M142 108 Q128 130 124 158 L142 150 Q150 128 142 108 Z" fill={fill(counts, 'lats', max)} />
        <rect x="48" y="108" width="16" height="36" rx="8" fill={fill(counts, 'triceps', max)} />
        <rect x="156" y="108" width="16" height="36" rx="8" fill={fill(counts, 'triceps', max)} />
        <path d="M96 112 Q110 108 124 112 L122 168 Q110 174 98 168 Z" fill={fill(counts, 'lower_back', max)} />
        <path d="M84 170 Q110 164 136 170 L134 200 Q110 210 86 200 Z" fill={fill(counts, 'glutes', max)} />
        <rect x="86" y="202" width="20" height="44" rx="9" fill={fill(counts, 'hamstrings', max)} />
        <rect x="114" y="202" width="20" height="44" rx="9" fill={fill(counts, 'hamstrings', max)} />
        <rect x="88" y="246" width="16" height="26" rx="7" fill={fill(counts, 'calves', max)} />
        <rect x="116" y="246" width="16" height="26" rx="7" fill={fill(counts, 'calves', max)} />
      </svg>
      <ul className="os-muscle-legend">
        {(Object.keys(counts) as MuscleGroup[])
          .filter((group) => counts[group] > 0)
          .sort((a, b) => counts[b] - counts[a])
          .slice(0, 8)
          .map((group) => (
            <li key={group}>
              <i style={{ background: fill(counts, group, max) }} />
              {MUSCLE_LABEL[group]} · {counts[group]}
            </li>
          ))}
      </ul>
    </div>
  );
}
