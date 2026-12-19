import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMoney } from '@/hooks/useMoney';
import { createCompactMoneyFormatter } from '@/utils/chartFormat';

interface Props {
  data: {
    date: string;
    totalSales: number;
    totalAmount: number;
  }[];
}

export function SalesLineChart({ data }: Props) {
  const { format, locale, currencyCode } = useMoney();
  const compactMoney = createCompactMoneyFormatter(locale, currencyCode);

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />

          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: '#71717a' }}
            tickFormatter={(value) => String(value).slice(5)}
            interval="preserveStartEnd"
            minTickGap={28}
            tickLine={false}
            axisLine={{ stroke: '#d4d4d8' }}
          />

          <YAxis
            yAxisId="left"
            allowDecimals={false}
            width={44}
            tick={{ fontSize: 11, fill: '#71717a' }}
            tickLine={false}
            axisLine={false}
          />

          <YAxis
            yAxisId="right"
            orientation="right"
            width={76}
            tick={{ fontSize: 11, fill: '#71717a' }}
            tickFormatter={(value) => compactMoney(Number(value) || 0)}
            tickLine={false}
            axisLine={false}
          />

          <Tooltip
            formatter={(value, name) =>
              name === 'totalAmount'
                ? [format(Number(value) || 0), 'Ingresos']
                : [value, 'Ventas']
            }
            labelFormatter={(label) => `Fecha: ${String(label)}`}
            contentStyle={{
              borderRadius: 12,
              borderColor: '#e4e4e7',
              fontSize: 12,
            }}
          />

          <Legend wrapperStyle={{ fontSize: 12 }} />

          <Line
            yAxisId="left"
            type="monotone"
            dataKey="totalSales"
            name="Ventas"
            stroke="#18181b"
            strokeWidth={2.25}
            dot={false}
            activeDot={{ r: 4 }}
          />

          <Line
            yAxisId="right"
            type="monotone"
            dataKey="totalAmount"
            name="Ingresos"
            stroke="#2563eb"
            strokeWidth={2.25}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
