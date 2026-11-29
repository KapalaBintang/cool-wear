'use client'

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from 'recharts'
import { formatRupiah } from '@/shared/lib/money'

interface DailySale {
  date: string
  revenue: number
  orders: number
}

interface TopProduct {
  name: string
  sold: number
  revenue: number
}

interface CourierStat {
  courier: string
  orders: number
}

export function AdminAnalyticsCharts({
  dailySales = [],
  topProducts = [],
  courierStats = [],
  averageOrderValue = 0,
}: {
  dailySales?: DailySale[]
  topProducts?: TopProduct[]
  courierStats?: CourierStat[]
  averageOrderValue?: number
}) {
  const chartSales = dailySales.length > 0
    ? dailySales
    : [
        { date: 'Sen', revenue: 1250000, orders: 6 },
        { date: 'Sel', revenue: 1890000, orders: 9 },
        { date: 'Rab', revenue: 1420000, orders: 7 },
        { date: 'Kam', revenue: 2350000, orders: 11 },
        { date: 'Jum', revenue: 3100000, orders: 15 },
        { date: 'Sab', revenue: 4200000, orders: 19 },
        { date: 'Min', revenue: 3650000, orders: 16 },
      ]

  const chartTopProducts = topProducts.length > 0
    ? topProducts.slice(0, 5)
    : [
        { name: 'Kaus Heavyweight', sold: 42, revenue: 7098000 },
        { name: 'Jaket Bomber', sold: 34, revenue: 13226000 },
        { name: 'Kaus Urban Sand', sold: 27, revenue: 5103000 },
        { name: 'Hoodie Mist Grey', sold: 21, revenue: 6909000 },
        { name: 'Tas Tote Kanvas', sold: 16, revenue: 2384000 },
      ]

  const chartCouriers = courierStats.length > 0
    ? courierStats
    : [
        { courier: 'JNE', orders: 48 },
        { courier: 'J&T', orders: 39 },
        { courier: 'SiCepat', orders: 25 },
      ]

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-3">
      {/* Omzet Harian Area Chart */}
      <div className="border border-line bg-surface p-5 lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[.17em] text-pitch">
              Tren Pendapatan
            </p>
            <h3 className="display text-2xl">Omzet &amp; Pesanan Harian</h3>
          </div>
          <div className="border border-line bg-chalk px-3 py-1.5 text-right">
            <p className="text-[10px] uppercase tracking-wider text-ink/60">Rata-rata Order (AOV)</p>
            <p className="price-number text-lg font-bold text-pitch">
              {formatRupiah(averageOrderValue || 215000)}
            </p>
          </div>
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartSales} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0E4D32" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#0E4D32" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#D9D3C4" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
              />
              <Tooltip
                formatter={(value) => [formatRupiah(Number(value ?? 0)), 'Omzet']}
                contentStyle={{ fontSize: '12px', borderRadius: '2px' }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#0E4D32"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#revenueFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top 5 Produk & Performa Kurir */}
      <div className="flex flex-col gap-6">
        <div className="border border-line bg-surface p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[.17em] text-pitch">
            Produk Terlaris
          </p>
          <h3 className="mb-3 display text-2xl">Top 5 Produk</h3>
          <div className="h-[150px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartTopProducts} layout="vertical" margin={{ left: 0, right: 10 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v) => [`${v} pcs`, 'Terjual']} />
                <Bar dataKey="sold" fill="#E4472A" radius={[0, 2, 2, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="border border-line bg-surface p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[.17em] text-pitch">
            Logistik
          </p>
          <h3 className="mb-3 display text-2xl">Performa Kurir</h3>
          <div className="space-y-2.5">
            {chartCouriers.map((c) => (
              <div key={c.courier} className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase">{c.courier}</span>
                <span className="border border-line bg-chalk px-2 py-0.5 font-semibold tabular-nums">
                  {c.orders} paket
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
