import { Lock } from 'lucide-react';
import { TOPIC_STATE_LABELS, type TopicState } from '@/engine/types';
import { Badge } from '@/components/ui/badge';
import { STATE_COLOR } from './state-style';

export function TopicStateBadge({ state }: { state: TopicState }) {
  return (
    <Badge color={STATE_COLOR[state]} className={state === 'review-due' ? 'pulse-due' : undefined} data-state={state}>
      {state === 'locked' && <Lock className="size-3" />}
      {TOPIC_STATE_LABELS[state]}
    </Badge>
  );
}
