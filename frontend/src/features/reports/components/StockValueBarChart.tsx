// Lo usamos así:
// Eje Y → name
// Barra → valuation (valor monetario)
// Tooltip → stock + valor

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { useMoney } from '@/hooks/useMoney';

interface Props {
  data: {
    productId: string;
    name: string;
    totalStock: number;
    inventoryValue: number;
  }[];
}

export function StockValueBarChart({ data }: Props) {
  const { format } = useMoney();

  return (
    <div className="w-full h-80">
      <ResponsiveContainer>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ left: 40 }}
        >
          <CartesianGrid strokeDasharray="3 3" />

          <XAxis type="number" />

          <YAxis
            type="category"
            dataKey="name"
            tick={{ fontSize: 12 }}
            width={120}
          />

          <Tooltip
            formatter={(value, name) => {
              if (name === 'inventoryValue') {
                return [format(Number(value) || 0), 'Valor'];
              }
              return [value, name];
            }}
          />

          <Legend />

          <Bar
            dataKey="inventoryValue"
            name="Valor en stock"
            fill="#16a34a" // verde
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
