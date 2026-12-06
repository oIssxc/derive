import type { Difficulty } from '@/content/schema';

const LABEL: Record<Difficulty, string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
const COLOR: Record<Difficulty, string> = { 1: '#5FF4D0', 2: '#7ED6FF', 3: '#D38CFF' };

export function DifficultyPips({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`Difficulty: ${LABEL[difficulty]}`}>
      <span className="inline-flex gap-0.5">
        {[1, 2, 3].map((d) => (
          <span key={d} className="h-1.5 w-3 rounded-full" style={{ background: d <= difficulty ? COLOR[difficulty] : '#2e2e2e', boxShadow: d <= difficulty ? `0 0 6px ${COLOR[difficulty]}` : undefined }} />
        ))}
      </span>
      <span style={{ color: COLOR[difficulty] }}>{LABEL[difficulty]}</span>
    </span>
  );
}

export const DIFFICULTY_LABEL = LABEL;
