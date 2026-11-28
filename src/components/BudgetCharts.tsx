import React, { useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LabelList,
  AreaChart, Area, ReferenceLine,
} from 'recharts';
import { DepartmentSummary, ProjectItem, StrategicCategory, QuarterType, INITIAL_CATEGORIES } from '../data/mockData';
import { MONTHLY_DISBURSEMENT_TREND, BUDGET_BY_TYPE } from '../data/chartData';

// ===================== Shared Helpers =====================

const formatCurrency = (value: number): string => {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(0)}K`;
  return value.toString();
};

const CustomTooltipStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.96)',
  border: '1px solid #ddc1b2',
  borderRadius: '12px',
  padding: '10px 14px',
  fontSize: '12px',
  boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
};

// ===================== 1. CAPSULE CHART: Allocated vs Used by Department =====================

interface DeptBarChartProps {
  departments: DepartmentSummary[];
  projects: ProjectItem[];
  selectedQuarter: QuarterType;
  selectedCategoryId?: string;
}

export const DeptBudgetBarChart = ({
  departments,
  projects,
  selectedQuarter,
  selectedCategoryId = 'all',
}: DeptBarChartProps) => {
  const [viewCount, setViewCount] = useState<8 | 15 | 'all'>(8);
  const [sortMode, setSortMode] = useState<'allocated_desc' | 'pct_desc' | 'pct_asc'>('allocated_desc');

  const rawData = departments
    .map((d) => {
      // Find all projects belonging to this department in the current filtered projects view
      const deptProjects = projects.filter((p) => p.dept.includes(`(${d.code})`));
      const allocated = deptProjects.reduce((sum, p) => sum + p.allocated, 0);
      const spent = deptProjects.reduce((sum, p) => sum + p.spent, 0);
      const safeSpent = Math.min(spent, allocated);
      const prjCount = deptProjects.length;

      const pct = allocated > 0 ? (safeSpent / allocated) * 100 : 0;
      return {
        name: d.code,
        fullName: d.name,
        en: d.en,
        prjCount,
        จัดสรร: allocated,
        เบิกจ่าย: safeSpent,
        remaining: Math.max(0, allocated - safeSpent),
        pct,
        pctFormatted: pct.toFixed(1) + '%',
      };
    })
    .filter((d) => d.จัดสรร > 0 || d.เบิกจ่าย > 0);

  // Sorting
  const sortedData = [...rawData].sort((a, b) => {
    if (sortMode === 'allocated_desc') {
      return b.จัดสรร - a.จัดสรร;
    }
    if (sortMode === 'pct_desc') {
      return b.pct - a.pct;
    }
    if (sortMode === 'pct_asc') {
      return a.pct - b.pct;
    }
    return 0;
  });

  const displayData = viewCount === 'all' ? sortedData : sortedData.slice(0, viewCount);
  const maxAllocated = Math.max(...rawData.map((d) => Math.max(d.จัดสรร, d.เบิกจ่าย)), 1);

  return (
    <div
      className="bg-white rounded-xl p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] border border-slate-200/80 flex flex-col justify-between h-full"
      style={{ fontFamily: "'Sarabun', 'Plus Jakarta Sans', sans-serif" }}
    >
      {/* Header & 2 Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-[#181c20]">
            งบจัดสรร vs เบิกจ่ายจริง รายหน่วยงาน
          </h3>
          <div className="flex items-center gap-4 mt-1.5 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-200 inline-block" />
              งบจัดสรร
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#e87722] inline-block" />
              เบิกจ่ายจริง
            </span>
          </div>
        </div>

        {/* 2 Filter Controls: Sort Dropdown + Segmented Control */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as 'allocated_desc' | 'pct_desc' | 'pct_asc')}
            aria-label="เรียงตาม"
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-[#181c20] focus:outline-none focus:border-slate-400 cursor-pointer"
          >
            <option value="allocated_desc">เรียง: งบสูงสุด</option>
            <option value="pct_desc">เรียง: % สูงสุด</option>
            <option value="pct_asc">เรียง: % ต่ำสุด</option>
          </select>

          <div className="flex items-center bg-slate-100 rounded-lg p-0.5 text-xs">
            {([8, 15, 'all'] as const)
              .filter((cnt) => cnt === 'all' || rawData.length > cnt)
              .map((cnt) => (
                <button
                  key={cnt}
                  onClick={() => setViewCount(cnt)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    viewCount === cnt || (rawData.length <= 8 && cnt === 'all')
                      ? 'bg-white text-[#181c20] shadow-2xs font-semibold'
                      : 'text-slate-500 hover:text-[#181c20]'
                  }`}
                >
                  {cnt === 'all' ? `ทั้งหมด (${rawData.length})` : `Top ${cnt}`}
                </button>
              ))}
          </div>
        </div>
      </div>

      {/* Department Rows */}
      <div
        className={`divide-y divide-slate-100 flex-1 flex flex-col justify-start ${
          viewCount === 'all' || displayData.length > 8 ? 'max-h-[480px] overflow-y-auto pr-1' : ''
        }`}
      >
        {displayData.map((d, index) => {
          const allocPct = (d.จัดสรร / maxAllocated) * 100;
          const spentPctOfMax = (d.เบิกจ่าย / maxAllocated) * 100;

          const pctColor =
            d.pct >= 80
              ? 'text-[#16a34a]'
              : d.pct >= 50
              ? 'text-[#d97706]'
              : 'text-[#dc2626]';

          return (
            <div
              key={d.name}
              className="py-3 first:pt-1 last:pb-1 flex items-center gap-3 sm:gap-4"
              data-tooltip={`${d.fullName} (${d.name}) • เบิกจ่าย ฿${d.เบิกจ่าย.toLocaleString()} / จัดสรร ฿${d.จัดสรร.toLocaleString()}`}
            >
              {/* Small Gray Rank Number */}
              <span className="w-5 text-right text-xs font-medium text-slate-400 tabular-nums shrink-0">
                {index + 1}
              </span>

              {/* Department Name (bold, wraps up to 2 lines) & Code below in small gray */}
              <div className="w-36 sm:w-48 shrink-0">
                <div
                  className="text-xs sm:text-[13px] font-bold text-[#181c20] leading-snug line-clamp-2"
                  title={`${d.fullName} (${d.en})`}
                >
                  {d.fullName}
                </div>
                <div className="text-[11px] text-slate-400 font-normal mt-0.5">
                  {d.name}
                </div>
              </div>

              {/* Single Horizontal Bar: Light gray track (allocated) + Orange fill (spent) */}
              <div className="flex-1 min-w-[70px] relative h-2.5">
                <div
                  className="absolute left-0 top-0 h-2.5 rounded-full bg-slate-200/80"
                  style={{ width: `${allocPct}%` }}
                  data-tooltip={`งบจัดสรร: ฿${d.จัดสรร.toLocaleString()}`}
                />
                <div
                  className="absolute left-0 top-0 h-2.5 rounded-full bg-[#e87722] transition-all duration-500"
                  style={{ width: `${Math.min(allocPct, spentPctOfMax)}%` }}
                  data-tooltip={`เบิกจ่ายจริง: ฿${d.เบิกจ่าย.toLocaleString()} (${d.pctFormatted})`}
                />
              </div>

              {/* Right: Plain text "฿490K / ฿505K" and status-colored % */}
              <div className="flex items-center gap-3 shrink-0 tabular-nums text-right">
                <span className="text-xs text-slate-500 whitespace-nowrap hidden sm:inline">
                  ฿{formatCurrency(d.เบิกจ่าย)} / ฿{formatCurrency(d.จัดสรร)}
                </span>
                <span className={`text-xs sm:text-sm font-bold w-12 text-right ${pctColor}`}>
                  {d.pctFormatted}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ===================== 2. DONUT CHART: Budget Distribution by Category =====================

interface BudgetDonutChartProps {
  categories: StrategicCategory[];
  projects: ProjectItem[];
  selectedQuarter: QuarterType;
  selectedCategoryId?: string;
  onSelectCategory?: (id: string) => void;
}

export const BudgetDonutChart = ({
  categories,
  projects,
  selectedCategoryId = 'all',
  onSelectCategory,
}: BudgetDonutChartProps) => {
  // 5 fixed muted strategic colors: Muted Blue / Lavender / Muted Teal / Soft Slate / Dusty Rose
  const colors: Record<string, string> = {
    'research': '#6b8cae', // น้ำเงินหม่น
    'academic': '#8e7cc3', // ม่วงหม่น
    'student': '#5f9ea0',  // เทอร์ควอยซ์หม่น
    'org': '#94a3b8',      // เทาอ่อน
    'service': '#c98a9e',  // ชมพูหม่น
  };

  // Aggregate category stats directly from projects in the current view
  const categoryStats = categories.map((cat) => {
    const catProjects = projects.filter((p) => p.category === cat.id);
    const allocated = catProjects.reduce((sum, p) => sum + p.allocated, 0);
    const spent = catProjects.reduce((sum, p) => sum + p.spent, 0);
    const remaining = Math.max(0, allocated - spent);
    const spentPct = allocated > 0 ? (spent / allocated) * 100 : 0;

    return {
      id: cat.id,
      name: cat.title,
      code: cat.code,
      value: allocated,
      color: colors[cat.id] || '#64748b',
      allocated,
      spent,
      remaining,
      spentPct,
      projectCount: catProjects.length,
    };
  });

  // Sort descending by allocated budget
  const strategicList = categoryStats
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);

  const total = strategicList.reduce((s, d) => s + d.value, 0);
  const totalRemaining = strategicList.reduce((s, d) => s + d.remaining, 0);

  return (
    <div
      className="bg-white rounded-xl p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] border border-slate-200/80 flex flex-col justify-between h-full"
      style={{ fontFamily: "'Sarabun', 'Plus Jakarta Sans', sans-serif" }}
    >
      {/* Header + Summary Figures */}
      <div className="pb-4 mb-4 border-b border-slate-100">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#181c20]">
            ยุทธศาสตร์: งบประมาณและการเบิกจ่าย
          </h3>
          {selectedCategoryId !== 'all' && (
            <button
              onClick={() => onSelectCategory?.('all')}
              className="text-xs text-slate-500 hover:text-[#181c20] font-medium underline cursor-pointer"
            >
              ล้างการเลือก
            </button>
          )}
        </div>

        <div className="flex items-baseline gap-6 mt-3 tabular-nums">
          <div>
            <span className="text-xs text-slate-400 block">งบจัดสรรรวม</span>
            <span className="text-xl font-bold text-[#181c20]">
              ฿{(total / 1000000).toFixed(2)}M
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">คงเหลือรวม</span>
            <span className="text-xl font-bold text-slate-600">
              ฿{(totalRemaining / 1000000).toFixed(2)}M
            </span>
          </div>
        </div>
      </div>

      {/* 5 Strategic Rows (Sorted descending by budget) */}
      <div className="divide-y divide-slate-100 flex-1 flex flex-col justify-between">
        {strategicList.map((item, idx) => {
          const sharePct = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0.0';
          const isSelected = selectedCategoryId === item.id;
          const codeLabel = item.code || `SO-${idx + 1}`;

          return (
            <div
              key={item.id}
              onClick={() => onSelectCategory?.(isSelected ? 'all' : item.id)}
              className={`py-3 first:pt-1 last:pb-1 px-2 -mx-2 rounded-lg transition-colors cursor-pointer ${
                isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
              }`}
              data-tooltip={`${codeLabel} ${item.name} • จัดสรร ฿${item.allocated.toLocaleString()} • เบิกจ่าย ฿${item.spent.toLocaleString()} • คงเหลือ ฿${item.remaining.toLocaleString()}`}
            >
              {/* Top line: Strategic name + SO-x, Share % and Budget amount */}
              <div className="flex items-baseline justify-between gap-2 mb-2">
                <div className="text-xs sm:text-[13px] font-bold text-[#181c20] leading-snug">
                  <span className="text-slate-400 font-medium mr-1.5">{codeLabel}</span>
                  <span>{item.name}</span>
                </div>
                <div className="text-xs text-slate-500 tabular-nums shrink-0 whitespace-nowrap">
                  {sharePct}% · ฿{(item.allocated / 1000000).toFixed(2)}M
                </div>
              </div>

              {/* Progress Bar + Spent % on right */}
              <div className="flex items-center gap-3">
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, item.spentPct)}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
                <span className="text-xs font-bold text-[#181c20] tabular-nums w-11 text-right shrink-0">
                  {item.spentPct.toFixed(1)}%
                </span>
              </div>

              {/* Bottom small gray remaining balance */}
              <div className="mt-1 text-[11px] text-slate-400 tabular-nums text-right">
                คงเหลือ ฿{(item.remaining / 1000000).toFixed(2)}M
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ===================== 3. AREA/LINE CHART: Cumulative Disbursement Trend =====================

interface DisbursementTrendChartProps {
  selectedQuarter: QuarterType;
  selectedCategoryId?: string;
}

export const DisbursementTrendChart = ({ selectedQuarter, selectedCategoryId = 'all' }: DisbursementTrendChartProps) => {
  let chartData = selectedQuarter === 'all' 
    ? MONTHLY_DISBURSEMENT_TREND 
    : MONTHLY_DISBURSEMENT_TREND.filter(d => d.label.toLowerCase() === selectedQuarter.toLowerCase());
    
  const selectedCat = selectedCategoryId !== 'all' ? INITIAL_CATEGORIES.find(c => c.id === selectedCategoryId) : null;
  const activeCeiling = selectedCat ? selectedCat.budget : 12000000;

  if (selectedCat) {
    const ratio = selectedCat.budget / 8550000;
    const spentRatio = selectedCat.actual / 5820000; // Total actual spent across department projects is 5,820,000
    chartData = chartData.map(d => ({
      ...d,
      plan: Math.round(d.plan * ratio),
      actual: d.actual !== null ? Math.round(d.actual * spentRatio) : null,
    }));
  }

  // Calculate dynamic footer metrics from the latest available month with actual disbursement
  const latestDataWithActual = [...chartData].reverse().find(d => d.actual !== null);
  const latestMonth = latestDataWithActual?.month || 'มิ.ย. 69';
  const latestActual = latestDataWithActual?.actual || 0;
  const latestPlan = latestDataWithActual?.plan || 1;
  const diffPct = ((latestActual - latestPlan) / latestPlan) * 100;
  const isAheadOrOnTrack = diffPct >= 0;
  const diffText = isAheadOrOnTrack 
    ? diffPct === 0 ? 'ตรงเป้า 100%' : `สูงกว่าแผน +${diffPct.toFixed(1)}%`
    : `ต่ำกว่าแผน ${Math.abs(diffPct).toFixed(1)}%`;

  const formattedActual = latestActual >= 1000000 
    ? `฿${(latestActual / 1000000).toFixed(2)}M` 
    : `฿${latestActual.toLocaleString()}`;

  const categoryLabel = selectedCat ? ` (${selectedCat.title})` : ' (ภาพรวมทั้งวิทยาลัย)';

  const CustomTrendTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div style={CustomTooltipStyle}>
        <p className="font-bold text-[#181c20] mb-1">{label}</p>
        {payload.map((p: any) => (
          <div key={p.dataKey} className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }}></span>
            <span className="text-[#564337]">
              {p.name}: <strong className="tabular-nums">฿{p.value?.toLocaleString()}</strong>
            </span>
          </div>
        ))}
        {payload.length === 2 && payload[0].value && payload[1].value && (
          <div className="mt-1 pt-1 border-t border-[#ebeef3] text-[11px]">
            <span className={payload[1].value >= payload[0].value ? 'text-[#366847]' : 'text-[#e87722]'}>
              {payload[1].value >= payload[0].value ? '✅ ตรงเป้า' : '⏳ ตามแผนงาน'}{' '}
              ({((payload[1].value / payload[0].value) * 100).toFixed(0)}%)
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-2xl p-5 shadow-xs border border-[#ddc1b2]/30">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-bold text-[#181c20] flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-[#e87722]">trending_up</span>
            แนวโน้มการเบิกจ่ายสะสมรายเดือน vs แผน {selectedCat && <span className="text-xs text-[#e87722] font-semibold">({selectedCat.title})</span>}
          </h3>
          <p className="text-[11px] text-[#79564b] mt-0.5">ปีงบประมาณ 2569 (ต.ค. 2568 - ก.ย. 2569) • เส้นส้ม = แผน, เส้นเขียว = เบิกจ่ายจริง</p>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-[#e87722] rounded-full inline-block"></span>
            <span className="text-[#79564b] font-bold">แผน</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-[#366847] rounded-full inline-block"></span>
            <span className="text-[#79564b] font-bold">จริง</span>
          </span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id="gradPlan" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#e87722" stopOpacity={0.15} />
              <stop offset="95%" stopColor="#e87722" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="gradActual" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#366847" stopOpacity={0.2} />
              <stop offset="95%" stopColor="#366847" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#ebeef3" vertical={false} />
          <XAxis
            dataKey="month"
            tick={{ fontSize: 10, fill: '#79564b' }}
            axisLine={{ stroke: '#ddc1b2' }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={formatCurrency}
            tick={{ fontSize: 10, fill: '#79564b' }}
            axisLine={false}
            tickLine={false}
            width={50}
          />
          <Tooltip content={<CustomTrendTooltip />} />
          <ReferenceLine
            y={activeCeiling}
            stroke="#e87722"
            strokeDasharray="6 3"
            strokeWidth={1.5}
            label={{
              value: `เพดานงบ ฿${(activeCeiling / 1000000).toFixed(1)}M`,
              position: 'right',
              fontSize: 10,
              fill: '#e87722',
              fontWeight: 700,
            }}
          />
          <Area
            type="monotone"
            dataKey="plan"
            name="แผนการเบิกจ่าย"
            stroke="#e87722"
            strokeWidth={2.5}
            strokeDasharray="6 3"
            fill="url(#gradPlan)"
            dot={false}
            connectNulls
          />
          <Area
            type="monotone"
            dataKey="actual"
            name="เบิกจ่ายจริง"
            stroke="#366847"
            strokeWidth={2.5}
            fill="url(#gradActual)"
            dot={{ r: 3.5, fill: '#366847', stroke: '#fff', strokeWidth: 2 }}
            activeDot={{ r: 5, fill: '#366847', stroke: '#fff', strokeWidth: 2 }}
            connectNulls={false}
          />
        </AreaChart>
      </ResponsiveContainer>
      <div className="flex flex-wrap items-center gap-4 mt-3 pt-3 border-t border-[#ebeef3]">
        <div className="flex items-center gap-1.5 text-[11px]">
          <span className="material-symbols-outlined text-[14px] text-[#e87722]">info</span>
          <span className="text-[#79564b]">
            เดือน {latestMonth}{categoryLabel}: เบิกจ่ายจริง <strong className="text-[#181c20]">{formattedActual}</strong>{' '}
            (<strong className={isAheadOrOnTrack ? 'text-[#366847]' : 'text-[#ba1a1a]'}>{diffText}</strong>)
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px]">
          <span className="material-symbols-outlined text-[14px] text-[#366847]">speed</span>
          <span className="text-[#79564b]">
            คาดว่าจะใช้งบครบ:{' '}
            <strong className="text-[#181c20]">
              {latestActual >= activeCeiling ? 'บรรลุเป้าหมายแล้ว' : 'ก.ย. 2569'}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
};
