import * as React from 'react';
import { cn } from '@/lib/utils';

export function Badge({ className, color, style, ...props }: React.HTMLAttributes<HTMLSpanElement> & { color?: string | undefined }) {
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4', className)}
      style={{
        borderColor: color ? `color-mix(in oklab, ${color} 45%, transparent)` : '#2a2a2a',
        color: color ?? '#aaaaaa',
        background: color ? `color-mix(in oklab, ${color} 10%, transparent)` : 'transparent',
        ...style,
      }}
      {...props}
    />
  );
}
