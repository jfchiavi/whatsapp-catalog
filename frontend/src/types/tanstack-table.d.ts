/* eslint-disable @typescript-eslint/no-unused-vars */
import type { RowData } from '@tanstack/react-table';

declare module '@tanstack/react-table' {
  interface ColumnMeta<TData extends RowData, TValue> {
    className?: string;
    headerClassName?: string;
    hideBelow?: 'sm' | 'md' | 'lg' | 'xl';
    align?: 'left' | 'center' | 'right';
  }
}
