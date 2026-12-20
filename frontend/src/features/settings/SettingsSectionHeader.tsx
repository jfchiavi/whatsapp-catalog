import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface SettingsSectionHeaderProps {
  icon: LucideIcon;
  title: string;
  description: string;
  meta?: ReactNode;
}

export function SettingsSectionHeader({
  icon: Icon,
  title,
  description,
  meta,
}: SettingsSectionHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600">
          <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-zinc-950">{title}</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-zinc-500">{description}</p>
        </div>
      </div>
      {meta && <div className="shrink-0">{meta}</div>}
    </div>
  );
}
