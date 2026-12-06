import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-150 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--accent)] text-black hover:brightness-110 shadow-[0_0_22px_-6px_var(--accent)] active:scale-[0.98]',
        secondary: 'bg-card-2 text-ink border border-line hover:border-[color-mix(in_oklab,var(--accent)_50%,#2a2a2a)] hover:bg-[#262626]',
        ghost: 'text-muted hover:text-ink hover:bg-card-2',
        outline: 'border border-[color-mix(in_oklab,var(--accent)_55%,transparent)] text-[var(--accent)] hover:bg-[color-mix(in_oklab,var(--accent)_12%,transparent)]',
        danger: 'border border-danger/60 text-danger hover:bg-danger/10',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-10 px-4',
        lg: 'h-12 px-6 text-base',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
});
Button.displayName = 'Button';

// eslint-disable-next-line react-refresh/only-export-components
export { buttonVariants };
