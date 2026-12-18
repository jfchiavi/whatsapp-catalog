import { Badge } from './Badge';

interface Props {
  quantity: number;
  min?: number;
}

export const StockBadge = ({ quantity, min = 0 }: Props) => {
  const isLow = quantity <= min;
  const variant = isLow ? 'danger' : quantity <= 3 ? 'warning' : 'success';

  return <Badge variant={variant}>{quantity}</Badge>;
};
