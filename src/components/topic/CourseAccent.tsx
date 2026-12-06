import type { CSSProperties, ReactNode } from 'react';

/** Sets the --accent CSS variable for a course's subtree. */
export function CourseAccent({ color, children, className }: { color: string; children: ReactNode; className?: string }) {
  return (
    <div style={{ '--accent': color } as CSSProperties} className={className}>
      {children}
    </div>
  );
}
