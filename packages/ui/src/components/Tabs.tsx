import { Tabs as RTabs } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';

export const Tabs = RTabs.Root;

export function TabsList({ className, ...props }: ComponentProps<typeof RTabs.List>) {
  return (
    <RTabs.List
      className={cn(
        'flex gap-1 overflow-x-auto border-b border-border [scrollbar-width:none]',
        className,
      )}
      {...props}
    />
  );
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof RTabs.Trigger>) {
  return (
    <RTabs.Trigger
      className={cn(
        'relative inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 px-3.5 text-sm font-semibold text-3',
        'transition-colors duration-(--dur) hover:text-1',
        'after:absolute after:inset-x-2 after:-bottom-px after:h-[3px] after:rounded-full after:bg-transparent after:transition-colors',
        'data-[state=active]:text-primary data-[state=active]:after:bg-primary',
        '[&_svg]:size-4.5',
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof RTabs.Content>) {
  return (
    <RTabs.Content
      className={cn('pt-4 outline-none data-[state=active]:animate-fade-in', className)}
      {...props}
    />
  );
}
