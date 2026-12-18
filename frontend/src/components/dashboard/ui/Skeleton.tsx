import { cn } from '@/utils/cn';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-zinc-200/70', className)} />;
}

export function TableSkeleton({
  rows = 5,
  columns = 5,
}: {
  rows?: number;
  columns?: number;
}) {
  return Array.from({ length: rows }).map((_, rowIndex) => (
    <tr key={rowIndex} className="border-b border-zinc-100 last:border-0">
      {Array.from({ length: columns }).map((__, columnIndex) => (
        <td key={columnIndex} className="px-3 py-3.5">
          <Skeleton className={cn('h-4', columnIndex === 0 ? 'w-32' : 'w-20')} />
        </td>
      ))}
    </tr>
  ));
}
