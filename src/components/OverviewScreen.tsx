import { useState, useMemo } from 'react';
import {
  ProjectItem,
  StrategicCategory,
  QuarterType,
  DepartmentSummary,
  INITIAL_DEPARTMENTS,
} from '../data/mockData';
import { BUDGET_TEAM_CONTACTS, BudgetRequestItem, UserRole } from '../data/roleData';
import {
  CENTRAL_RESERVE_BREAKDOWN,
  computeExecutiveHealth,
  computeUnitStats,
  getCarryOverMeta,
  getProjectHealthDiagnostic,
} from '../data/module4Data';
import { DeptBudgetBarChart, BudgetDonutChart, DisbursementTrendChart } from './BudgetCharts';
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

export const OverviewScreen = ({
  categories,
  departments = INITIAL_DEPARTMENTS,
  projects,
  searchQuery,
  centralReserve,
  totalAllocated,
  selectedQuarter,
  onChangeQuarter,
  onOpenProjectModal,
  onContactBudgetTeam,
  onExportReport,
}: OverviewScreenProps) => {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [selectedDeptCode, setSelectedDeptCode] = useState<string>('');
  const [reportPurpose, setReportPurpose] = useState<'in_year' | 'year_end'>('in_year');
  const [tableFilter, setTableFilter] = useState<'issues' | 'unstarted' | 'delayed' | 'carry_over' | 'all'>('issues');
  const [showAllRows, setShowAllRows] = useState(false);

  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [contactRecipient, setContactRecipient] = useState(BUDGET_TEAM_CONTACTS[0].name);
  const [contactMessage, setContactMessage] = useState('');

  // Layer 1: Filter by Quarter
  const quarterProjects = useMemo(
    () => (selectedQuarter === 'all' ? projects : projects.filter((p) => p.quarter === selectedQuarter)),
    [projects, selectedQuarter]
  );

  // Scoped projects (after Unit + Category + Search)
  const scopedProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quarterProjects.filter((p) => {
      const matchesSearch =
        q === '' ||
        p.title.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.dept.toLowerCase().includes(q);
      const matchesCategory = selectedCategoryId === 'all' || p.category === selectedCategoryId;
      const matchesDept = selectedDeptCode === '' || p.dept.includes(`(${selectedDeptCode})`);
      return matchesSearch && matchesCategory && matchesDept;
    });
  }, [quarterProjects, searchQuery, selectedCategoryId, selectedDeptCode]);

  const health = useMemo(() => computeExecutiveHealth(scopedProjects), [scopedProjects]);
  const unitStats = useMemo(() => computeUnitStats(quarterProjects), [quarterProjects]);
  const activeUnit = selectedDeptCode ? unitStats.find((u) => u.code === selectedDeptCode) || null : null;

  // Financials
  const isAllScope = selectedQuarter === 'all' && selectedCategoryId === 'all' && selectedDeptCode === '';
  const projectsAllocated = scopedProjects.reduce((s, p) => s + p.allocated, 0);
  const activeAllocated = isAllScope ? totalAllocated : projectsAllocated;
  const activeSpent = scopedProjects.reduce((s, p) => s + p.spent, 0);
  const activeSpentPct = projectsAllocated > 0 ? (activeSpent / projectsAllocated) * 100 : 0;

  // Concise Problem / Focus Rows for Table (No heavy boxed cards!)
  const tableRows = useMemo(() => {
    return scopedProjects.filter((p) => {
      const diag = getProjectHealthDiagnostic(p);
      if (tableFilter === 'issues') return !diag.isOnCostOnTime;
      if (tableFilter === 'unstarted') return diag.issueCategory === 'unstarted';
      if (tableFilter === 'delayed') return diag.issueCategory === 'delayed';
      if (tableFilter === 'carry_over') return diag.issueCategory === 'carry_over';
      return true;
    });
  }, [scopedProjects, tableFilter]);

  const visibleRows = showAllRows ? tableRows : tableRows.slice(0, 10);

  const handleSendContact = () => {
    if (!contactMessage.trim()) return;
    onContactBudgetTeam?.(contactRecipient, contactMessage.trim());
    setContactMessage('');
    setIsContactModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Pinned Sticky Executive & Unit Header: Always visible while scrolling */}
      <section className="sticky top-20 z-30 bg-[#f7f9ff]/95 backdrop-blur-md py-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 border-b border-[#ddc1b2]/40 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          <h1 className="text-lg font-extrabold text-[#181c20] tracking-tight whitespace-nowrap">
            {activeUnit ? `หน่วยงาน: ${activeUnit.name}` : 'ภาพรวมงบประมาณวิทยาลัย'}
          </h1>

          {/* Sticky Direct Unit Selector: Never need to scroll back up to know/switch unit */}
          <select
            value={selectedDeptCode}
            onChange={(e) => {
              setSelectedDeptCode(e.target.value);
              setShowAllRows(false);
            }}
            aria-label="เลือกหน่วยงานในภาพรวม"
            className="rounded-xl border border-[#ddc1b2]/70 bg-white px-2.5 py-1.5 text-xs font-bold text-[#181c20] outline-none focus:border-[#e87722] cursor-pointer max-w-[225px]"
          >
            <option value="">ทุกหน่วยงาน (37 ส่วนงาน)</option>
            {INITIAL_DEPARTMENTS.map((d) => (
              <option key={d.code} value={d.code}>
                {d.code}: {d.name}
              </option>
            ))}
          </select>

          {selectedDeptCode && (
            <button
              onClick={() => setSelectedDeptCode('')}
              className="text-xs font-bold text-[#e87722] hover:underline cursor-pointer whitespace-nowrap"
            >
              รีเซ็ต
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          {/* Purpose Toggle: In-Year Tracking vs Year-End Evaluation */}
          <div className="inline-flex p-0.5 bg-white border border-[#ddc1b2]/50 rounded-xl text-[11px] font-bold">
            <button
              onClick={() => setReportPurpose('in_year')}
              className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                reportPurpose === 'in_year' ? 'bg-[#e87722] text-white' : 'text-[#564337]'
              }`}
            >
              ติดตามระหว่างปี
            </button>
            <button
              onClick={() => setReportPurpose('year_end')}
              className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                reportPurpose === 'year_end' ? 'bg-[#366847] text-white' : 'text-[#564337]'
              }`}
            >
              สรุปปลายปี
            </button>
          </div>

          {/* Quarter Pills */}
          <div className="inline-flex p-0.5 bg-[#ebeef3] rounded-xl text-[11px] font-bold">
            {(['all', 'q1', 'q2', 'q3', 'q4'] as const).map((q) => (
              <button
                key={q}
                onClick={() => onChangeQuarter(q)}
                className={`px-2 py-1 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                  selectedQuarter === q ? 'bg-white text-[#994700] font-extrabold shadow-xs' : 'text-[#564337]'
                }`}
              >
                {q === 'all' ? 'ทั้งปี' : q.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            onClick={() => setIsContactModalOpen(true)}
            className="px-2.5 py-1.5 rounded-xl bg-white border border-[#ddc1b2]/60 text-[11px] font-bold text-[#994700] hover:bg-[#fff3e6] cursor-pointer flex items-center gap-1 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[14px]">chat</span>
            <span>สอบถาม</span>
          </button>

          <button
            onClick={() => onExportReport?.(scopedProjects)}
            className="px-2.5 py-1.5 rounded-xl bg-white border border-[#ddc1b2]/60 text-[11px] font-bold text-[#181c20] hover:bg-[#ebeef3] cursor-pointer flex items-center gap-1 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[14px]">download</span>
            <span>ส่งออก</span>
          </button>
        </div>
      </section>

      {/* Row 1: 4 Scannable Primary KPIs (Minimal clutter, max instant clarity) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-[#ddc1b2]/40">
          <div className="text-xs font-bold text-[#79564b]">งบประมาณในขอบเขต</div>
          <div className="text-2xl font-black text-[#181c20] mt-1.5 tabular-nums">
            {formatMoney(activeAllocated)}
          </div>
          <div className="text-xs text-[#564337] mt-1 tabular-nums">
            ครอบคลุม {formatCount(scopedProjects.length, 'โครงการ')}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#ddc1b2]/40">
          <div className="flex items-center justify-between text-xs font-bold text-[#79564b]">
            <span>เบิกจ่ายจริงสะสม</span>
            <span className="text-[#366847] font-extrabold tabular-nums">{formatPercent(activeSpentPct)}</span>
          </div>
          <div className="text-2xl font-black text-[#366847] mt-1.5 tabular-nums">
            {formatMoney(activeSpent)}
          </div>
          <div className="text-xs text-[#564337] mt-1 tabular-nums">
            คงเหลือโครงการ {formatMoney(Math.max(0, projectsAllocated - activeSpent))}
          </div>
        </div>

        <div className="bg-[#FFF7F0] rounded-2xl p-5 border border-[#e87722]/40">
          <div className="flex items-center justify-between text-xs font-bold text-[#994700]">
            <span>งบกลาง &amp; กันเงินเหลื่อมปี</span>
            <span className="font-extrabold tabular-nums">{formatCount(health.carryOverCount, 'โครงการเหลื่อมปี')}</span>
          </div>
          <div className="text-2xl font-black text-[#994700] mt-1.5 tabular-nums">
            {formatMoney(centralReserve)}
          </div>
          <div className="text-xs text-[#564337] mt-1 tabular-nums">
            คืนกลางแล้ว {formatMoney(CENTRAL_RESERVE_BREAKDOWN.returnedToCentral)} • เหลื่อมปี {formatMoney(health.carryOverAmount)}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#ddc1b2]/40">
          <div className="flex items-center justify-between text-xs font-bold text-[#79564b]">
            <span>ตัวชี้วัด On Cost · On Time</span>
            <span className="text-[#1d5031] font-extrabold tabular-nums">{formatPercent(health.onCostOnTimePct)}</span>
          </div>
          <div className="text-2xl font-black text-[#181c20] mt-1.5 tabular-nums">
            {formatCount(health.onCostOnTimeCount, 'โครงการปกติ')}
          </div>
          <div className="text-xs text-[#ba1a1a] font-bold mt-1 tabular-nums">
            พบประเด็นติดตาม {formatCount(health.problemCount, 'โครงการ')} ({formatPercent(health.problemPct)})
          </div>
        </div>
      </section>

      {/* Row 2: 10-Second Executive Triage — What Works (Role Models) vs What Needs Support */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Good Performance / Role Models */}
        <div className="bg-[#f4fbf6] rounded-2xl p-5 border border-[#366847]/25 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[#1d5031] flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[18px]">verified</span>
              {reportPurpose === 'in_year'
                ? 'กลุ่มดำเนินงานปกติ (On Cost · On Time)'
                : 'สรุปจุดแข็ง & หน่วยงานต้นแบบ (Role Model ปีหน้า)'}
            </h2>
            <span className="text-xs font-black text-[#1d5031] tabular-nums">
              {formatPercent(health.onCostOnTimePct)}
            </span>
          </div>

          <div className="space-y-1.5 text-xs text-[#2b4c37]">
            {health.roleModelUnits.map((u) => (
              <div
                key={u.code}
                onClick={() => setSelectedDeptCode(u.code)}
                className="flex items-center justify-between py-1 px-2 -mx-2 rounded-lg hover:bg-white/80 cursor-pointer transition-colors"
              >
                <span className="font-bold truncate pr-2">
                  • {u.name} ({u.code})
                </span>
                <span className="tabular-nums font-extrabold shrink-0">
                  {formatPercent(u.utilizationPct)} ({formatCount(u.projectCount, 'โครงการ')})
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Problem / Stalled Projects & Root Causes */}
        <div className="bg-[#fff8f6] rounded-2xl p-5 border border-[#ba1a1a]/25 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[#93000a] flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[18px]">report_problem</span>
              {reportPurpose === 'in_year'
                ? 'โครงการที่ยังไม่เบิก / ติดปัญหา (คลิกเพื่อกรองตาราง)'
                : 'จุดติดขัดและปัญหาที่พบ (สำหรับปรับกรอบงบปีหน้า)'}
            </h2>
            <span className="text-xs font-black text-[#ba1a1a] tabular-nums">
              {formatCount(health.problemCount, 'โครงการ')} ({formatPercent(health.problemPct)})
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <button
              onClick={() => setTableFilter('unstarted')}
              className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                tableFilter === 'unstarted'
                  ? 'bg-[#ba1a1a] text-white border-[#ba1a1a]'
                  : 'bg-white border-[#ba1a1a]/20 text-[#181c20] hover:border-[#ba1a1a]'
              }`}
            >
              <div className="font-extrabold tabular-nums text-base">{health.unstartedCount}</div>
              <div className="text-[11px] opacity-90">ยังไม่เริ่มเบิก (0.00%)</div>
            </button>

            <button
              onClick={() => setTableFilter('delayed')}
              className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                tableFilter === 'delayed'
                  ? 'bg-[#994700] text-white border-[#994700]'
                  : 'bg-white border-[#e87722]/30 text-[#181c20] hover:border-[#e87722]'
              }`}
            >
              <div className="font-extrabold tabular-nums text-base">{health.delayedCount}</div>
              <div className="text-[11px] opacity-90">เบิกจ่ายล่าช้ากว่าแผน</div>
            </button>

            <button
              onClick={() => setTableFilter('carry_over')}
              className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                tableFilter === 'carry_over'
                  ? 'bg-[#6d28d9] text-white border-[#6d28d9]'
                  : 'bg-white border-[#8b5cf6]/30 text-[#181c20] hover:border-[#6d28d9]'
              }`}
            >
              <div className="font-extrabold tabular-nums text-base">{health.carryOverCount}</div>
              <div className="text-[11px] opacity-90">ขออนุมัติกันเงินเหลื่อมปี</div>
            </button>
          </div>
        </div>
      </section>

      {/* Strategic Group Compact Pill Filter Bar (Replaced 5 heavy boxed cards) */}
      <section className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-[#79564b] mr-1">กลุ่มยุทธศาสตร์:</span>
        <button
          onClick={() => setSelectedCategoryId('all')}
          className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
            selectedCategoryId === 'all'
              ? 'bg-[#181c20] text-white'
              : 'bg-white border border-[#ddc1b2]/50 text-[#564337] hover:bg-[#ebeef3]'
          }`}
        >
          ทั้งหมด
        </button>
        {categories.map((cat) => {
          const catProjects = quarterProjects.filter((p) => p.category === cat.id);
          const alloc = catProjects.reduce((s, p) => s + p.allocated, 0);
          const spent = catProjects.reduce((s, p) => s + p.spent, 0);
          const pct = alloc > 0 ? (spent / alloc) * 100 : 0;
          const active = selectedCategoryId === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategoryId(active ? 'all' : cat.id)}
              className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors tabular-nums ${
                active
                  ? 'bg-[#e87722] text-white'
                  : 'bg-white border border-[#ddc1b2]/50 text-[#564337] hover:border-[#e87722]'
              }`}
            >
              {cat.title} ({formatPercent(pct)})
            </button>
          );
        })}
      </section>

      {/* Row 3: Charts Section (12-Month Bars / YoY / 5-Year Historical + Unit Ranking Drill-Down) */}
      <section className="space-y-4">
        <DisbursementTrendChart
          selectedQuarter={selectedQuarter}
          selectedCategoryId={selectedCategoryId}
        />

        <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 items-stretch">
          <div className="xl:col-span-3 flex flex-col h-full">
            <DeptBudgetBarChart
              departments={departments}
              projects={quarterProjects.filter((p) => selectedCategoryId === 'all' || p.category === selectedCategoryId)}
              selectedQuarter={selectedQuarter}
              selectedCategoryId={selectedCategoryId}
              selectedDeptCode={selectedDeptCode || null}
              onSelectDept={(code) => setSelectedDeptCode(code)}
            />
          </div>
          <div className="xl:col-span-2 flex flex-col h-full">
            <BudgetDonutChart
              categories={categories}
              projects={quarterProjects}
              selectedQuarter={selectedQuarter}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={setSelectedCategoryId}
            />
          </div>
        </div>
      </section>

      {/* Row 4: Clean Compact Focus Table (Status-first, click any row for full detail — NO row buttons!) */}
      <section className="bg-white rounded-2xl border border-[#ddc1b2]/40 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#ebeef3] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-[#181c20]">
              รายการโครงการตามเงื่อนไขที่เลือก ({formatCount(tableRows.length, 'โครงการ')})
            </h3>
            <p className="text-[11px] text-[#79564b]">
              แสดงเฉพาะสถานะและตัวเลขหลักเพื่อให้กวาดสายตาได้รวดเร็ว • เลือกที่แถวเพื่อดูรายละเอียดเอกสารฉบับเต็ม
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
            {[
              { id: 'issues' as const, label: `เฉพาะที่ต้องติดตาม (${health.problemCount})` },
              { id: 'unstarted' as const, label: `ยังไม่เริ่มเบิก (${health.unstartedCount})` },
              { id: 'delayed' as const, label: `ล่าช้ากว่าแผน (${health.delayedCount})` },
              { id: 'carry_over' as const, label: `ขอเหลื่อมปี (${health.carryOverCount})` },
              { id: 'all' as const, label: `ทั้งหมด (${scopedProjects.length})` },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => {
                  setTableFilter(f.id);
                  setShowAllRows(false);
                }}
                className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                  tableFilter === f.id
                    ? 'bg-[#e87722] text-white'
                    : 'bg-[#f1f4f9] text-[#564337] hover:bg-[#ebeef3]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#f8fafc] text-[#79564b] font-bold border-b border-[#ebeef3]">
                <th className="py-2.5 px-4">โครงการ / รหัส</th>
                <th className="py-2.5 px-3">หน่วยงาน</th>
                <th className="py-2.5 px-3">สถานะ / สาเหตุสำคัญ</th>
                <th className="py-2.5 px-3 text-right">งบจัดสรร (บาท)</th>
                <th className="py-2.5 px-4 text-right">เบิกจ่ายจริง (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebeef3]">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#79564b]">
                    ไม่พบโครงการตามเงื่อนไขในงวดที่เลือก
                  </td>
                </tr>
              ) : (
                visibleRows.map((prj) => {
                  const diag = getProjectHealthDiagnostic(prj);
                  const carry = getCarryOverMeta(prj);
                  const pct = prj.allocated > 0 ? (prj.spent / prj.allocated) * 100 : 0;

                  const badgeStyle =
                    diag.issueCategory === 'unstarted'
                      ? 'bg-[#ffdad6] text-[#93000a]'
                      : diag.issueCategory === 'delayed'
                      ? 'bg-[#ffeedb] text-[#994700]'
                      : diag.issueCategory === 'carry_over'
                      ? 'bg-[#ede9fe] text-[#5b21b6]'
                      : 'bg-[#eef6f0] text-[#1d5031]';

                  return (
                    <tr
                      key={prj.id}
                      onClick={() => onOpenProjectModal(prj)}
                      className="hover:bg-[#FFF7F0]/60 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#181c20]">{prj.title}</div>
                        <div className="text-[11px] text-[#79564b] font-mono">
                          {prj.code} • Q{prj.quarter.slice(1)}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#564337] whitespace-nowrap">{prj.dept}</td>
                      <td className="py-3 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeStyle}`}>
                          {diag.shortStatus}
                          {carry ? ` (${formatMoney(carry.carryOverAmount)})` : ''}
                        </span>
                        <div className="text-[11px] text-[#79564b] mt-0.5 line-clamp-1">
                          {diag.reasonDetail}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-semibold text-[#181c20]">
                        {formatMoney(prj.allocated, false)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <div className="font-bold text-[#366847]">{formatPercent(pct)}</div>
                        <div className="text-[11px] text-[#79564b]">{formatMoney(prj.spent, false)}</div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {tableRows.length > 10 && (
          <div className="px-5 py-3 bg-[#f8fafc] border-t border-[#ebeef3] flex justify-between items-center text-xs">
            <span className="text-[#79564b]">
              แสดง {visibleRows.length} จากทั้งหมด {formatCount(tableRows.length, 'โครงการ')}
            </span>
            <button
              onClick={() => setShowAllRows((v) => !v)}
              className="font-bold text-[#e87722] hover:underline cursor-pointer"
            >
              {showAllRows ? 'ย่อเหลือ 10 รายการแรก' : `แสดงทั้งหมด (${tableRows.length} โครงการ)`}
            </button>
          </div>
        )}
      </section>

      {/* Light Ask Modal */}
      {isContactModalOpen && (
        <div className="fixed inset-0 z-[80] bg-[#181c20]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#ddc1b2]/40 overflow-hidden">
            <div className="px-6 py-4 border-b border-[#ebeef3] flex items-center justify-between bg-[#FFF7F0]">
              <div>
                <h3 className="text-base font-extrabold text-[#181c20]">
                  สอบถาม / แจ้งเตือนงานแผนและการเงิน CAMT
                </h3>
                <p className="text-xs text-[#564337]">
                  ส่งข้อสอบถามเรื่องความล่าช้าหรือขอรายงานเพิ่มเติม
                </p>
              </div>
              <button
                onClick={() => setIsContactModalOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-white flex items-center justify-center text-[#564337] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <label className="block text-xs font-bold text-[#564337]">
                ผู้รับข้อความ
                <select
                  value={contactRecipient}
                  onChange={(e) => setContactRecipient(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#ddc1b2]/60 bg-white px-3 py-2 text-xs font-semibold text-[#181c20]"
                >
                  {BUDGET_TEAM_CONTACTS.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-bold text-[#564337]">
                คำถาม / ข้อสังเกตถึงงานแผนและการเงิน
                <textarea
                  rows={3}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="เช่น ขอตรวจสอบสาเหตุโครงการที่ยังไม่เริ่มเบิกจ่ายในไตรมาส 3..."
                  className="mt-1.5 w-full resize-none rounded-xl border border-[#ddc1b2]/60 p-3 text-xs text-[#181c20] focus:outline-none focus:border-[#e87722]"
                />
              </label>
            </div>
            <div className="px-6 py-4 border-t border-[#ebeef3] flex justify-end gap-2 bg-[#f7f9ff]">
              <button
                onClick={() => setIsContactModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#564337] hover:bg-[#ebeef3] cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                disabled={!contactMessage.trim()}
                onClick={handleSendContact}
                className="px-4 py-2 rounded-xl bg-[#e87722] hover:bg-[#994700] text-white text-xs font-bold cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">send</span>
                ส่งข้อความถึงทีมงาน
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
