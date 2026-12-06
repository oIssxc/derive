import type { TopicState } from '@/engine/types';

export const STATE_COLOR: Record<TopicState, string> = {
  planned: '#4a4a4a',
  locked: '#6b6b6b',
  available: '#7ED6FF',
  'in-progress': '#FFD38C',
  mastered: '#5FF4D0',
  'review-due': '#FF9ECF',
};
