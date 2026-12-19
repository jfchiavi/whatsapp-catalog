import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMoney } from '@/hooks/useMoney';
import { createCompactMoneyFormatter, truncateLabel } from '@/utils/chartFormat';

interface Props {
  data: {
    productId: string;
    name: string;
    totalStock: number;
    inventoryValue: number;
  }[];
}

export function StockValueBarChart({ data }: Props) {
  const { format, locale, currencyCode } = useMoney();
  const compactMoney = createCompactMoneyFormatter(locale, currencyCode);
  const chartData = [...data].slice(0, 10);

  return (
    <div className="h-96 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 8, right: 24, left: 8, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" horizontal={false} />

          <XAxis
            type="number"
            tick={{ fontSize: 11, fill: '#71717a' }}
            tickFormatter={(value) => compactMoney(Number(value) || 0)}
            tickLine={false}
            axisLine={{ stroke: '#d4d4d8' }}
          />

          <YAxis
            type="category"
            dataKey="name"
            width={148}
            tick={{ fontSize: 11, fill: '#71717a' }}
            tickFormatter={(value) => truncateLabel(String(value), 22)}
            tickLine={false}
            axisLine={false}
          />

          <Tooltip
            formatter={(value, name) => {
              if (name === 'inventoryValue') {
                return [format(Number(value) || 0), 'Valor en stock'];
              }
              return [value, name];
            }}
            contentStyle={{
              borderRadius: 12,
              borderColor: '#e4e4e7',
              fontSize: 12,
            }}
          />

          <Legend wrapperStyle={{ fontSize: 12 }} />

          <Bar
            dataKey="inventoryValue"
            name="Valor en stock"
            fill="#16a34a"
            radius={[0, 6, 6, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
