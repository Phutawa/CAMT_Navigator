import { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ProjectItem,
  StrategicCategory,
  QuarterType,
  DepartmentSummary,
  INITIAL_DEPARTMENTS,
  getQuarterBudgetStatus,
  getProjectWeeklySummary,
} from '../data/mockData';
import { BudgetRequestItem, UserRole } from '../data/roleData';
import {
  CENTRAL_RESERVE_BREAKDOWN,
  computeExecutiveHealth,
} from '../data/module4Data';
import {
  MONTHLY_DISBURSEMENT_TREND,
  HISTORICAL_YEARS_DATA,
} from '../data/chartData';
import { formatMoney, formatPercent, formatCount } from '../utils/formatters';

interface OverviewScreenProps {
  currentRole?: UserRole;
  categories: StrategicCategory[];
  departments?: DepartmentSummary[];
  projects: ProjectItem[];
  requests?: BudgetRequestItem[];
  searchQuery: string;
  syncTime?: string;
  centralReserve: number;
  totalAllocated: number;
  totalSpent: number;
  selectedQuarter: QuarterType;
  onChangeQuarter: (q: QuarterType) => void;
  onOpenProjectModal: (prj?: ProjectItem) => void;
  onOpenReduceModal?: (prj: ProjectItem) => void;
  onOpenCloseModal?: (prj: ProjectItem) => void;
  onApproveRequest?: (requestId: string) => void;
  onReturnRequestToOfficer?: (requestId: string) => void;
  onContactBudgetTeam?: (recipientName: string, message: string) => void;
  pendingApproved?: boolean;
  pendingCount?: number;
  onToggleApprovePending?: () => void;
  onExportReport?: (projects?: ProjectItem[]) => void;
}

type ExecutiveTimeframe = 'month' | 'quarter' | 'year';

const TIMEFRAME_INSIGHTS: Record<
  ExecutiveTimeframe,
  { badge: string; question: string; action: string }
> = {
  month: {
    badge: 'มุมมองรายเดือน',
    question: 'เดือนนี้เงินไหลออกทันแผนหรือชะลอตัว?',
    action: 'ใช้ตรวจจังหวะการเบิกจ่ายระยะสั้นและดูว่าควรเร่งรัดหน่วยงานใดก่อนสิ้นไตรมาส',
  },
  quarter: {
    badge: 'มุมมองรายไตรมาส',
    question: 'ไตรมาสนี้หน่วยงานและยุทธศาสตร์ใดเดินหน้าดี หรือต้องช่วย?',
    action: 'ใช้ประเมินภาพรวมทั้งคณะเพื่อปรับเกลี่ยงบกลางระหว่างไตรมาสและจัดลำดับความสำคัญ',
  },
  year: {
    badge: 'มุมมองรายปี',
    question: 'ปีนี้ใช้งบคุ้มค่าแค่ไหน และควรตั้งกรอบงบปีหน้าเท่าไร?',
    action: 'ใช้เทียบแนวโน้มย้อนหลัง 5 ปี ยอดคืนคลังกลาง และกันเงินเหลื่อมปีเพื่อวางนโยบายปีงบ 2570',
  },
};

export const OverviewScreen = ({
  categories,
  projects,
  requests = [],
  searchQuery,
  centralReserve,
  totalAllocated,
  selectedQuarter,
  onChangeQuarter,
  onExportReport,
}: OverviewScreenProps) => {
  const [timeframe, setTimeframe] = useState<ExecutiveTimeframe>('quarter');
  const [reportPurpose, setReportPurpose] = useState<'in_year' | 'year_end'>('in_year');
  const [selectedMonth, setSelectedMonth] = useState<string>('มิ.ย. 69');
  const [selectedDeptCode, setSelectedDeptCode] = useState<string>('');
  const [historySpan, setHistorySpan] = useState<3 | 5>(5);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const activeQuarterForScope: QuarterType =
    timeframe === 'year' ? 'all' : selectedQuarter === 'all' ? 'q3' : selectedQuarter;

  const scopedProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (timeframe === 'quarter' && selectedQuarter !== 'all' && p.quarter !== selectedQuarter) {
        return false;
      }
      if (selectedDeptCode && !p.dept.includes(`(${selectedDeptCode})`)) return false;
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.dept.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [projects, timeframe, selectedQuarter, selectedDeptCode, searchQuery]);

  const health = useMemo(() => computeExecutiveHealth(scopedProjects), [scopedProjects]);
  const budgetStatus = useMemo(() => getQuarterBudgetStatus(scopedProjects), [scopedProjects]);

  const allocatedDisplay =
    timeframe === 'year' && !selectedDeptCode && !searchQuery
      ? totalAllocated
      : budgetStatus.allocated;
  const spentDisplay = budgetStatus.spent;
  const spentPct =
    budgetStatus.allocated > 0 ? (budgetStatus.spent / budgetStatus.allocated) * 100 : 0;

  // Month View Data
  const monthPoint =
    MONTHLY_DISBURSEMENT_TREND.find((m) => m.month === selectedMonth) ||
    MONTHLY_DISBURSEMENT_TREND[8];
  const monthActual = monthPoint.monthlyActual;
  const monthDiff = monthActual !== null ? monthActual - monthPoint.monthlyPlan : null;
  const weeklySnapshot = useMemo(() => {
    const qItems = projects.filter((p) => p.quarter === 'q3');
    return {
      thisWeek: qItems.reduce((s, p) => s + getProjectWeeklySummary(p).thisWeekSpent, 0),
      nextWeek: qItems.reduce((s, p) => s + getProjectWeeklySummary(p).nextWeekPlanned, 0),
    };
  }, [projects]);

  // Strategic Group Rollup (clean horizontal bars for Quarter view)
  const categoryRows = useMemo(() => {
    return categories.map((cat) => {
      const items = scopedProjects.filter((p) => p.category === cat.id);
      const alloc = items.reduce((s, p) => s + p.allocated, 0);
      const spent = items.reduce((s, p) => s + p.spent, 0);
      const pct = alloc > 0 ? (spent / alloc) * 100 : 0;
      return { ...cat, alloc, spent, pct, count: items.length };
    });
  }, [categories, scopedProjects]);

  const insight = TIMEFRAME_INSIGHTS[timeframe];

  // Read-only SLA Aging Alert summary from requests
  const slaAging = useMemo(() => {
    const active = requests.filter((r) => r.currentStage !== 'erp_cleared');
    return {
      totalActive: active.length,
      d14to30: active.filter((r) => r.daysPending >= 14 && r.daysPending <= 30).length,
      over30: active.filter((r) => r.daysPending > 30).length,
    };
  }, [requests]);

  const aiSummaryLine = useMemo(() => {
    const statusText = budgetStatus.isOverBudget
      ? `เกินกรอบ ${formatMoney(Math.abs(budgetStatus.netBalance))}`
      : `งบเหลือสุทธิ ${formatMoney(budgetStatus.netBalance)}`;
    return `เบิกจ่ายแล้ว ${formatPercent(spentPct)} (${formatMoney(spentDisplay)}) · ${statusText} · ขอเหลื่อมปี ${formatCount(health.carryOverCount, 'โครงการ')} (${formatMoney(health.carryOverAmount)})`;
  }, [budgetStatus, spentPct, spentDisplay, health.carryOverCount, health.carryOverAmount]);

  const historyChartData = useMemo(
    () => (historySpan === 3 ? HISTORICAL_YEARS_DATA.slice(-3) : HISTORICAL_YEARS_DATA),
    [historySpan]
  );

  const handleCopySummary = async () => {
    const summary = `สรุปงบประมาณ CAMT (${insight.badge})\n${aiSummaryLine}\nโครงการปกติ: ${formatCount(health.onCostOnTimeCount, 'โครงการ')} | ต้องติดตาม: ${formatCount(health.problemCount, 'โครงการ')}\nคำขอค้างเกิน 14 วัน: ${formatCount(slaAging.d14to30, 'รายการ')} | เกิน 30 วัน: ${formatCount(slaAging.over30, 'รายการ')}`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // ignore clipboard errors in restricted environments
    }
  };

  return (
    <div className="space-y-7 max-w-[1320px] mx-auto">
      {/* Clean Header — No clutter, no approve buttons */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#ebeef3]">
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#79564b]">
            มุมมองคณบดี · ดูภาพรวมอย่างเดียว (Read-Only) · วัตถุประสงค์: ติดตามงาน &amp; วางกรอบงบปีถัดไป
          </p>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-[#181c20] tracking-tight">
            ภาพรวมงบประมาณทั้งคณะ
          </h1>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Purpose Toggle: In-Year Tracking vs Year-End Planning */}
          <div className="inline-flex p-1 bg-white border border-[#e5e8ee] rounded-2xl text-xs font-bold">
            <button
              onClick={() => setReportPurpose('in_year')}
              className={`px-3.5 py-1.5 rounded-xl cursor-pointer transition-all whitespace-nowrap ${
                reportPurpose === 'in_year'
                  ? 'bg-[#e87722] text-white'
                  : 'text-[#564337] hover:text-[#181c20]'
              }`}
            >
              ติดตามระหว่างปี
            </button>
            <button
              onClick={() => setReportPurpose('year_end')}
              className={`px-3.5 py-1.5 rounded-xl cursor-pointer transition-all whitespace-nowrap ${
                reportPurpose === 'year_end'
                  ? 'bg-[#366847] text-white'
                  : 'text-[#564337] hover:text-[#181c20]'
              }`}
            >
              สรุปปลายปี
            </button>
          </div>

          {/* Primary Timeframe Switcher: Month / Quarter / Year */}
          <div className="inline-flex p-1 bg-[#ebeef3] rounded-2xl text-xs font-bold">
            {(
              [
                { id: 'month', label: 'รายเดือน' },
                { id: 'quarter', label: 'รายไตรมาส' },
                { id: 'year', label: 'รายปี' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  setTimeframe(opt.id);
                  if (opt.id === 'year') onChangeQuarter('all');
                  else if (opt.id === 'quarter' && selectedQuarter === 'all') onChangeQuarter('q3');
                }}
                className={`px-4 py-2 rounded-xl cursor-pointer transition-all ${
                  timeframe === opt.id
                    ? 'bg-white text-[#994700] shadow-xs font-extrabold'
                    : 'text-[#564337] hover:text-[#181c20]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            onClick={handleCopySummary}
            className="px-3.5 py-2 rounded-xl bg-white text-[#564337] text-xs font-bold border border-[#e5e8ee] hover:bg-[#f1f4f9] cursor-pointer flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px] text-[#e87722]">
              {copiedSummary ? 'check' : 'content_copy'}
            </span>
            {copiedSummary ? 'คัดลอกแล้ว' : 'คัดลอกสรุป'}
          </button>

          {onExportReport && (
            <button
              onClick={() => onExportReport(scopedProjects)}
              className="px-3.5 py-2 rounded-xl bg-white text-[#181c20] text-xs font-bold border border-[#e5e8ee] hover:bg-[#f1f4f9] cursor-pointer flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px] text-[#e87722]">download</span>
              ส่งออกสรุป
            </button>
          )}
        </div>
      </section>

      {/* AI Executive Summary + Purpose Strip + SLA Aging Read-only Notice */}
      <section className="flex flex-col gap-3 px-5 py-4 rounded-2xl bg-[#FFF7F0]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-[20px] text-[#e87722] mt-0.5 shrink-0">
              auto_awesome
            </span>
            <div className="text-xs sm:text-sm space-y-0.5">
              <div className="font-extrabold text-[#181c20]">
                สรุปอัตโนมัติ ({insight.badge}):{' '}
                <span className="text-[#994700] tabular-nums">{aiSummaryLine}</span>
              </div>
              <p className="text-[#564337]">
                <strong>
                  {reportPurpose === 'in_year' ? 'โหมดติดตามระหว่างปี' : 'โหมดสรุปปลายปี'}:
                </strong>{' '}
                {reportPurpose === 'in_year'
                  ? 'จับโครงการไม่ขยับ (0.00%) / ล่าช้า เพื่อเข้าไปช่วยแก้ไขได้ทันเวลา'
                  : 'สรุป On Cost · On Time เทียบจุดอ่อน เพื่อนำผลไปปรับกรอบจัดสรรงบปีถัดไป'}{' '}
                · {insight.question}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap text-[11px] font-bold">
            {(slaAging.d14to30 > 0 || slaAging.over30 > 0) && (
              <span className="px-2.5 py-1 rounded-full bg-[#ffdad6] text-[#93000a]">
                แจ้งเตือน SLA: ค้าง 14–30 วัน ({formatCount(slaAging.d14to30, 'รายการ')}) · &gt;30 วัน ({formatCount(slaAging.over30, 'รายการ')})
              </span>
            )}
          </div>
        </div>

        {/* Contextual sub-selector */}
        {timeframe === 'month' && (
          <div className="flex justify-end">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="เลือกเดือน"
              className="rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#181c20] border border-[#ddc1b2]/50 outline-none cursor-pointer"
            >
              {MONTHLY_DISBURSEMENT_TREND.map((m) => (
                <option key={m.month} value={m.month}>
                  {m.month} {m.isFuture ? '(แผนล่วงหน้า)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {timeframe === 'quarter' && (
          <div className="flex items-center justify-end gap-2 flex-wrap">
            {(['q1', 'q2', 'q3', 'q4'] as const).map((q) => (
              <button
                key={q}
                onClick={() => onChangeQuarter(q)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  activeQuarterForScope === q
                    ? 'bg-[#e87722] text-white'
                    : 'bg-white text-[#564337] hover:bg-[#ffdbc8]/40'
                }`}
              >
                {q.toUpperCase()}
              </button>
            ))}
            <select
              value={selectedDeptCode}
              onChange={(e) => setSelectedDeptCode(e.target.value)}
              aria-label="เลือกหน่วยงาน"
              className="rounded-xl bg-white px-2.5 py-1.5 text-xs font-bold text-[#181c20] border border-[#ddc1b2]/50 outline-none cursor-pointer max-w-[200px]"
            >
              <option value="">ทุกหน่วยงาน</option>
              {INITIAL_DEPARTMENTS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code} - {d.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {/* ==================== VIEW 1: MONTHLY ==================== */}
      {timeframe === 'month' && (
        <div className="space-y-6">
          {/* 3 Clean Spacious KPIs */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl p-6 shadow-xs">
              <p className="text-xs font-bold text-[#79564b]">แผนเบิกจ่ายเดือน {monthPoint.month}</p>
              <p className="text-3xl font-black text-[#181c20] mt-2 tabular-nums">
                {formatMoney(monthPoint.monthlyPlan)}
              </p>
              <p className="text-xs text-[#79564b] mt-2">
                {monthPoint.isFuture ? 'งวดอนาคต (วางแผนล่วงหน้า)' : 'เป้าหมายการใช้จ่ายประจำเดือน'}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-xs">
              <p className="text-xs font-bold text-[#79564b]">เบิกจ่ายจริงเดือน {monthPoint.month}</p>
              <p className="text-3xl font-black text-[#366847] mt-2 tabular-nums">
                {monthActual !== null ? formatMoney(monthActual) : 'ยังไม่ถึงงวด'}
              </p>
              <p className="text-xs text-[#564337] mt-2 tabular-nums">
                {monthDiff !== null
                  ? monthDiff >= 0
                    ? `สูงกว่าแผน +${formatMoney(monthDiff)}`
                    : `ต่ำกว่าแผน ${formatMoney(Math.abs(monthDiff))}`
                  : `ปีก่อนใช้ไป ${formatMoney(monthPoint.lastYearActual)}`}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-xs">
              <p className="text-xs font-bold text-[#79564b]">ความเคลื่อนไหวรายสัปดาห์ (ปัจจุบัน)</p>
              <p className="text-3xl font-black text-[#e87722] mt-2 tabular-nums">
                {formatMoney(weeklySnapshot.thisWeek)}
              </p>
              <p className="text-xs text-[#564337] mt-2 tabular-nums">
                แผนสัปดาห์หน้า {formatMoney(weeklySnapshot.nextWeek)}
              </p>
            </div>
          </section>

          {/* Single Focused Monthly Chart */}
          <section className="bg-white rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[#181c20]">
                  จังหวะการเบิกจ่ายรายเดือน (ต.ค. 68 – ก.ย. 69)
                </h2>
                <p className="text-xs text-[#79564b]">
                  เทียบแผนกับยอดจ่ายจริงในแต่ละเดือน · เดือน ก.ค.–ก.ย. 69 เป็นแผนล่วงหน้า
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-bold">
                <span className="flex items-center gap-1.5 text-[#994700]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#f3b27a]" /> แผนรายเดือน
                </span>
                <span className="flex items-center gap-1.5 text-[#1d5031]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#366847]" /> จ่ายจริง
                </span>
              </div>
            </div>

            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={MONTHLY_DISBURSEMENT_TREND} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f4f9" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#79564b' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                  tick={{ fontSize: 11, fill: '#79564b' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  formatter={(v: any, name: any) =>
                    v === null || v === undefined ? ['ยังไม่ถึงงวด', name] : [formatMoney(Number(v)), name]
                  }
                />
                <Bar dataKey="monthlyPlan" name="แผนรายเดือน" fill="#f3b27a" radius={[6, 6, 0, 0]} maxBarSize={24} />
                <Bar dataKey="monthlyActual" name="เบิกจ่ายจริง" fill="#366847" radius={[6, 6, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </section>
        </div>
      )}

      {/* ==================== VIEW 2: QUARTERLY ==================== */}
      {timeframe === 'quarter' && (
        <div className="space-y-6">
          {/* 4 Mandatory Executive KPIs (10-second summary for Rector / Faculty Council) */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-[#79564b]">
                <span>1. เบิกจ่ายเทียบแผนรวม</span>
                <span className="text-[#366847] tabular-nums">{formatPercent(spentPct)}</span>
              </div>
              <p className="text-2xl font-black text-[#366847] mt-2 tabular-nums">
                {formatMoney(spentDisplay)}
              </p>
              <p className="text-xs text-[#564337] mt-1.5 tabular-nums">
                คงเหลือสุทธิ{' '}
                <strong className={budgetStatus.isOverBudget ? 'text-[#ba1a1a]' : 'text-[#994700]'}>
                  {budgetStatus.isOverBudget
                    ? `เกิน ${formatMoney(Math.abs(budgetStatus.netBalance))}`
                    : formatMoney(budgetStatus.netBalance)}
                </strong>
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-[#79564b]">
                <span>2. อัตรา On Cost · On Time</span>
                <span className="text-[#1d5031] tabular-nums">{formatPercent(health.onCostOnTimePct)}</span>
              </div>
              <p className="text-2xl font-black text-[#181c20] mt-2 tabular-nums">
                {formatCount(health.onCostOnTimeCount, 'โครงการ')}
              </p>
              <p className="text-xs text-[#564337] mt-1.5 tabular-nums">
                จาก {formatCount(scopedProjects.length, 'โครงการ')} · ควรจับตา {formatCount(health.problemCount, 'โครงการ')}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-[#79564b]">
                <span>3. คืนงบกลาง vs เหลื่อมปี</span>
                <span className="text-[#994700] tabular-nums">{formatCount(health.carryOverCount, 'โครงการ')}</span>
              </div>
              <p className="text-2xl font-black text-[#e87722] mt-2 tabular-nums">
                {formatMoney(CENTRAL_RESERVE_BREAKDOWN.returnedToCentral)}
              </p>
              <p className="text-xs text-[#564337] mt-1.5 tabular-nums">
                ขอเหลื่อมปี {formatMoney(health.carryOverAmount)} (รอตรวจรับ/ต่อเนื่อง)
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-[#79564b]">
                <span>4. สอดคล้องยุทธศาสตร์ / EdPEx</span>
                <span className="text-[#366847] font-bold">ดีเด่น</span>
              </div>
              <p className="text-2xl font-black text-[#181c20] mt-2 tabular-nums">
                4.65 / 5.00
              </p>
              <p className="text-xs text-[#564337] mt-1.5 tabular-nums">
                งบ {activeQuarterForScope.toUpperCase()}: {formatMoney(allocatedDisplay)}
              </p>
            </div>
          </section>

          {/* Clean 2-Column Holistic Overview (NO heavy borders) */}
          <section className="grid grid-cols-1 lg:grid-cols-5 gap-5">
            {/* Strategic Groups Progress */}
            <div className="lg:col-span-3 bg-white rounded-2xl p-6 shadow-xs space-y-4">
              <h2 className="text-base font-extrabold text-[#181c20]">
                ความคืบหน้าตาม 5 กลุ่มยุทธศาสตร์
              </h2>
              <div className="space-y-4">
                {categoryRows.map((cat) => (
                  <div key={cat.id} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs gap-2">
                      <span className="font-bold text-[#181c20]">
                        {cat.title} <span className="text-[#79564b] font-normal">({cat.count})</span>
                      </span>
                      <span className="tabular-nums text-[#564337] shrink-0">
                        <strong className="text-[#366847]">{formatPercent(cat.pct)}</strong> · {formatMoney(cat.spent)} / {formatMoney(cat.alloc)}
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-[#f1f4f9] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#e87722] transition-all duration-300"
                        style={{ width: `${Math.min(100, cat.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Role Models vs Watchlist */}
            <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-xs space-y-5">
              <div>
                <h2 className="text-sm font-extrabold text-[#1d5031] mb-2.5">
                  หน่วยงานเบิกจ่ายโดดเด่น
                </h2>
                <div className="space-y-2 text-xs">
                  {health.roleModelUnits.slice(0, 4).map((u) => (
                    <div key={u.code} className="flex items-center justify-between gap-2">
                      <span className="text-[#181c20] truncate">{u.name}</span>
                      <span className="font-bold text-[#366847] tabular-nums shrink-0">
                        {formatPercent(u.utilizationPct)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-[#f1f4f9]">
                <h2 className="text-sm font-extrabold text-[#93000a] mb-2.5">
                  ภาพรวมรายการที่ควรติดตาม
                </h2>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="py-2.5 rounded-xl bg-[#fff5f5]">
                    <div className="text-lg font-black text-[#ba1a1a] tabular-nums">
                      {health.unstartedCount}
                    </div>
                    <div className="text-[10.5px] text-[#564337]">ยังไม่เริ่มเบิก</div>
                  </div>
                  <div className="py-2.5 rounded-xl bg-[#fff3e6]">
                    <div className="text-lg font-black text-[#994700] tabular-nums">
                      {health.delayedCount}
                    </div>
                    <div className="text-[10.5px] text-[#564337]">ช้ากว่าแผน</div>
                  </div>
                  <div className="py-2.5 rounded-xl bg-[#f1f4f9]">
                    <div className="text-lg font-black text-[#181c20] tabular-nums">
                      {health.carryOverCount}
                    </div>
                    <div className="text-[10.5px] text-[#564337]">ขอเหลื่อมปี</div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ==================== VIEW 3: YEARLY ==================== */}
      {timeframe === 'year' && (
        <div className="space-y-6">
          {/* 3 Clean Spacious KPIs */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl p-6 shadow-xs">
              <p className="text-xs font-bold text-[#79564b]">กรอบงบประมาณทั้งปี 2569</p>
              <p className="text-3xl font-black text-[#181c20] mt-2 tabular-nums">
                {formatMoney(totalAllocated)}
              </p>
              <p className="text-xs text-[#79564b] mt-2">
                ครอบคลุม {formatCount(projects.length, 'โครงการ')} · 37 หน่วยงาน
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-[#79564b]">
                <span>เบิกจ่ายสะสมทั้งปี</span>
                <span className="text-[#366847] tabular-nums">{formatPercent(spentPct)}</span>
              </div>
              <p className="text-3xl font-black text-[#366847] mt-2 tabular-nums">
                {formatMoney(spentDisplay)}
              </p>
              <p className="text-xs text-[#564337] mt-2">
                เทียบเป้าหมายสิ้นปี 88–92%
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-xs">
              <p className="text-xs font-bold text-[#79564b]">งบสำรองกลาง &amp; คืนคลัง</p>
              <p className="text-3xl font-black text-[#e87722] mt-2 tabular-nums">
                {formatMoney(centralReserve)}
              </p>
              <p className="text-xs text-[#564337] mt-2 tabular-nums">
                คืนกลางแล้ว {formatMoney(CENTRAL_RESERVE_BREAKDOWN.returnedToCentral)} • เหลื่อมปี {formatMoney(health.carryOverAmount)}
              </p>
            </div>
          </section>

          {/* Single Focused 3-Year / 5-Year Historical Chart */}
          <section className="bg-white rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#181c20]">
                  แนวโน้มการใช้งบประมาณย้อนหลัง {historySpan} ปี ({historySpan === 3 ? '2567 – 2569' : '2565 – 2569'})
                </h2>
                <p className="text-xs text-[#79564b]">
                  เทียบกรอบอนุมัติ ยอดใช้จริง และยอดกันเงินเหลื่อมปี เพื่อใช้วางแผนงบประมาณปี 2570
                </p>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="inline-flex p-0.5 bg-[#f1f4f9] rounded-xl text-[11px] font-bold">
                  {([3, 5] as const).map((span) => (
                    <button
                      key={span}
                      onClick={() => setHistorySpan(span)}
                      className={`px-3 py-1 rounded-lg cursor-pointer transition-all ${
                        historySpan === span
                          ? 'bg-white text-[#994700] shadow-xs font-extrabold'
                          : 'text-[#564337]'
                      }`}
                    >
                      ย้อนหลัง {span} ปี
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-[#564337]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#cbd5e1]" /> กรอบอนุมัติ
                  </span>
                  <span className="flex items-center gap-1.5 text-[#994700]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#e87722]" /> ใช้จริง
                  </span>
                  <span className="flex items-center gap-1.5 text-[#743400]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#f3b27a]" /> เหลื่อมปี
                  </span>
                </div>
              </div>
            </div>

            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={historyChartData} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f4f9" vertical={false} />
                <XAxis dataKey="fiscalYear" tick={{ fontSize: 12, fill: '#564337', fontWeight: 700 }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => `${(v / 1000000).toFixed(0)}M`}
                  tick={{ fontSize: 11, fill: '#79564b' }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                />
                <Tooltip formatter={(v: any, name: any) => [formatMoney(Number(v)), name]} />
                <Bar dataKey="approvedPlan" name="กรอบอนุมัติ" fill="#cbd5e1" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="actualSpent" name="ใช้จริง" fill="#e87722" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="carryOverAmount" name="กันเหลื่อมปี" fill="#f3b27a" radius={[6, 6, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </section>
        </div>
      )}
    </div>
  );
};
