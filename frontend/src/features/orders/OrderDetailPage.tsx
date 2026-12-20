import { useParams } from 'react-router-dom';
import { OrderDetailPanel } from './OrderDetailPanel';

export default function OrderDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  return <OrderDetailPanel orderId={id} />;
}
