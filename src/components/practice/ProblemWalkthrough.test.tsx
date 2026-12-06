import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ProblemWalkthrough } from './ProblemWalkthrough';
import type { Problem } from '@/content/schema';

const problem: Problem = {
  id: 'calc2.ibp.p01',
  difficulty: 2,
  statement: 'Evaluate $\\int x e^x\\,dx$.',
  hints: ['Try **integration by parts**.', 'Let $u = x$ and $dv = e^x\\,dx$.'],
  steps: [
    { math: 'u = x,\\ dv = e^x\\,dx', why: 'Differentiating $x$ simplifies it.' },
    { math: '\\int x e^x\\,dx = x e^x - \\int e^x\\,dx', why: 'Apply $uv - \\int v\\,du$.' },
    { math: '= (x - 1)e^x + C', why: 'Integrate the remaining exponential.' },
  ],
  answer: '$(x-1)e^x + C$',
  commonMistakes: ['Forgetting the minus sign.'],
  verify: { type: 'antiderivative' },
} as Problem;

function setup(props: Partial<Parameters<typeof ProblemWalkthrough>[0]> = {}) {
  const onRate = vi.fn();
  const utils = render(<ProblemWalkthrough problem={problem} topicTitle="Integration by parts" onRate={onRate} {...props} />);
  return { onRate, ...utils };
}

describe('ProblemWalkthrough', () => {
  it('shows only the statement at first, rendered with KaTeX', () => {
    const { container } = setup();
    expect(screen.getByTestId('statement')).toHaveTextContent('Evaluate');
    expect(container.querySelector('[data-testid="statement"] .katex')).not.toBeNull();
    expect(screen.queryByTestId('hint')).toBeNull();
    expect(screen.queryByTestId('step')).toBeNull();
    expect(screen.queryByTestId('final-answer')).toBeNull();
  });

  it('reveals tiered hints one at a time', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /^Hint/ }));
    expect(screen.getAllByTestId('hint')).toHaveLength(1);
    expect(screen.getByText('integration by parts')).toBeInTheDocument(); // **bold** rendered
    fireEvent.click(screen.getByRole('button', { name: /Next hint/ }));
    expect(screen.getAllByTestId('hint')).toHaveLength(2);
    expect(screen.getByRole('button', { name: /No more hints/ })).toBeDisabled();
  });

  it('walks through one step per click, each with a why, then shows answer and common mistakes', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /Walk me through it/ }));
    expect(screen.getAllByTestId('step')).toHaveLength(1);
    expect(screen.getAllByTestId('step')[0]).toHaveTextContent(/Why/);
    expect(screen.queryByTestId('final-answer')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Next step \(1\/3\)/ }));
    fireEvent.click(screen.getByRole('button', { name: /Next step \(2\/3\)/ }));
    expect(screen.getAllByTestId('step')).toHaveLength(3);
    expect(screen.getByTestId('final-answer')).toBeInTheDocument();
    expect(screen.getByTestId('common-mistakes')).toHaveTextContent('Forgetting the minus sign');
    expect(screen.getByRole('button', { name: /All steps shown/ })).toBeDisabled();
  });

  it('"Show full solution" reveals everything at once', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /Show full solution/ }));
    expect(screen.getAllByTestId('step')).toHaveLength(3);
    expect(screen.getByTestId('final-answer')).toBeInTheDocument();
  });

  it('"Check answer" shows just the answer', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /Check answer/ }));
    expect(screen.getByTestId('final-answer')).toBeInTheDocument();
    expect(screen.queryByTestId('step')).toBeNull();
  });

  it('reports the rating with how much help was used', () => {
    const { onRate } = setup();
    fireEvent.click(screen.getByRole('button', { name: /^Hint/ }));
    fireEvent.click(screen.getByRole('button', { name: /Walk me through it/ }));
    const group = screen.getByRole('group', { name: 'Rate yourself' });
    fireEvent.click(within(group).getByRole('button', { name: /Got it with hints/ }));
    expect(onRate).toHaveBeenCalledWith('hints', { hintsUsed: 1, stepsRevealed: 1 });
  });

  it('supports keyboard shortcuts: H hint, Space next step, 1-4 rate', () => {
    const { onRate } = setup();
    fireEvent.keyDown(window, { key: 'h' });
    expect(screen.getAllByTestId('hint')).toHaveLength(1);
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getAllByTestId('step')).toHaveLength(2);
    fireEvent.keyDown(window, { key: 'f' });
    expect(screen.getAllByTestId('step')).toHaveLength(3);
    fireEvent.keyDown(window, { key: '3' });
    expect(onRate).toHaveBeenCalledWith('walkthrough', { hintsUsed: 1, stepsRevealed: 3 });
  });

  it('ignores shortcuts while typing in an input', () => {
    setup();
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'h' });
    expect(screen.queryByTestId('hint')).toBeNull();
    input.remove();
  });

  it('locks the rating buttons once rated', () => {
    const { onRate } = setup({ ratedAs: 'got-it' });
    const group = screen.getByRole('group', { name: 'Rate yourself' });
    const gotIt = within(group).getByRole('button', { name: /^Got it1?$/ });
    expect(gotIt).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(group).getByRole('button', { name: /Missed it/ }));
    fireEvent.keyDown(window, { key: '4' });
    expect(onRate).not.toHaveBeenCalled();
  });

  it('can hide the topic until the solution is revealed (mixed review)', () => {
    setup({ hideTopicUntilReveal: true });
    expect(screen.queryByText('Integration by parts')).toBeNull();
    expect(screen.getByText(/identify the technique/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Show full solution/ }));
    expect(screen.getByText('Integration by parts')).toBeInTheDocument();
  });
});
