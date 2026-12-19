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
    branchId: string;
    branchName: string;
    totalSales: number;
    totalAmount: number;
  }[];
}

export function BranchComparisonBarChart({ data }: Props) {
  const { format, locale, currencyCode } = useMoney();
  const compactMoney = createCompactMoneyFormatter(locale, currencyCode);
  const chartData = [...data].slice(0, 10);

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 8, right: 8, left: 0, bottom: 44 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />

          <XAxis
            dataKey="branchName"
            tick={{ fontSize: 11, fill: '#71717a' }}
            tickFormatter={(value) => truncateLabel(String(value), 15)}
            interval={0}
            angle={-20}
            textAnchor="end"
            height={64}
            tickLine={false}
            axisLine={{ stroke: '#d4d4d8' }}
          />

          <YAxis
            yAxisId="left"
            allowDecimals={false}
            width={42}
            tick={{ fontSize: 11, fill: '#71717a' }}
            tickLine={false}
            axisLine={false}
          />

          <YAxis
            yAxisId="right"
            orientation="right"
            width={74}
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
            contentStyle={{
              borderRadius: 12,
              borderColor: '#e4e4e7',
              fontSize: 12,
            }}
          />

          <Legend wrapperStyle={{ fontSize: 12 }} />

          <Bar
            yAxisId="left"
            dataKey="totalSales"
            name="Ventas"
            fill="#18181b"
            radius={[5, 5, 0, 0]}
            maxBarSize={36}
          />

          <Bar
            yAxisId="right"
            dataKey="totalAmount"
            name="Ingresos"
            fill="#2563eb"
            radius={[5, 5, 0, 0]}
            maxBarSize={36}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
