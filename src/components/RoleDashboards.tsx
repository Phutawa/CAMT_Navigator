import { useState, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  DepartmentSummary,
  INITIAL_DEPARTMENTS,
  ProjectItem,
  QuarterType,
  isProjectOverdue,
  deriveProjectEncumbered,
} from '../data/mockData';
import { MONTHLY_DISBURSEMENT_TREND } from '../data/chartData';
import {
  VICE_DEAN_PORTFOLIOS,
  UNIT_HEAD_PERSONAS,
  IMPREST_ADVANCE_CONTRACTS,
  computeUnitStats,
  getCarryOverMeta,
  getProjectExpenseBreakdown,
  getProjectHealthDiagnostic,
} from '../data/module4Data';
import { formatMoney, formatPercent, formatCount } from '../utils/formatters';

interface LightNotifyModalProps {
  isOpen: boolean;
  targetTitle: string;
  onClose: () => void;
  onSend: (recipient: string, message: string) => void;
}

const LightNotifyModal = ({ isOpen, targetTitle, onClose, onSend }: LightNotifyModalProps) => {
  const [recipient, setRecipient] = useState('เจ้าหน้าที่งานแผนและการเงิน (CAMT)');
  const [message, setMessage] = useState('');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] bg-[#181c20]/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#ddc1b2]/40 overflow-hidden">
        <div className="px-6 py-4 border-b border-[#ebeef3] flex items-center justify-between bg-[#eef6f0]">
          <div>
            <h3 className="text-base font-extrabold text-[#181c20]">
              ส่งข้อสอบถาม / แจ้งติดตามผลการเบิกจ่าย
            </h3>
            <p className="text-xs text-[#1d5031]">
              อ้างอิง: {targetTitle} (สำหรับส่งถึงงานแผนหรือหัวหน้าหน่วย • ไม่แก้ไขตัวเลขงบประมาณ)
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-white flex items-center justify-center text-[#564337] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <label className="block font-bold text-[#181c20]">
            ผู้รับข้อสอบถาม / การแจ้งเตือน
            <select
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#ddc1b2]/60 bg-white px-3 py-2 font-semibold outline-none focus:border-[#366847]"
            >
              <option value="เจ้าหน้าที่งานแผนและการเงิน (CAMT)">เจ้าหน้าที่งานแผนและการเงิน (CAMT)</option>
              <option value="หัวหน้าหน่วยงานที่รับผิดชอบโดยตรง">หัวหน้าหน่วยงานที่รับผิดชอบโดยตรง</option>
              <option value="งานพัสดุและการจัดซื้อจัดจ้าง">งานพัสดุและการจัดซื้อจัดจ้าง</option>
            </select>
          </label>

          <label className="block font-bold text-[#181c20]">
            รายละเอียดคำถาม / ข้อสังเกต
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="เช่น พบว่าอัตราเบิกจ่ายไตรมาส 3 ต่ำกว่า 55.00% รบกวนงานแผนตรวจสอบสาเหตุหรือเร่งรัดเอกสาร..."
              className="mt-1.5 w-full rounded-xl border border-[#ddc1b2]/60 p-3 outline-none resize-none focus:border-[#366847]"
            />
          </label>
        </div>

        <div className="px-5 py-3.5 bg-[#f7f9ff] border-t border-[#ebeef3] flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-[#564337] hover:bg-[#ebeef3] cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            disabled={!message.trim()}
            onClick={() => {
              onSend(recipient, `[${targetTitle}] ${message.trim()}`);
              setMessage('');
              onClose();
            }}
            className="px-4 py-2 rounded-xl bg-[#366847] hover:bg-[#1d5031] text-white text-xs font-bold cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">send</span>
            ส่งข้อสอบถาม
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 1. VICE DEAN DASHBOARD (รองคณบดี: กำกับดูแลเฉพาะสายงานที่รับผิดชอบ + Action เบา)
 * ============================================================================ */
interface ViceDeanDashboardProps {
  projects: ProjectItem[];
  departments?: DepartmentSummary[];
  selectedQuarter: QuarterType;
  onChangeQuarter: (q: QuarterType) => void;
  searchQuery: string;
  onOpenProjectModal: (prj: ProjectItem) => void;
  onSendFollowUpNotice?: (recipient: string, message: string) => void;
  onExportReport?: (projects?: ProjectItem[]) => void;
  viewMode?: 'units' | 'projects';
  portfolioId?: (typeof VICE_DEAN_PORTFOLIOS)[number]['id'];
  onChangePortfolioId?: (id: (typeof VICE_DEAN_PORTFOLIOS)[number]['id']) => void;
  unitFilter?: string;
  onChangeUnitFilter?: (code: string) => void;
  onOpenUnitProjects?: (unitCode: string) => void;
}

export const ViceDeanDashboard = ({
  projects,
  selectedQuarter,
  onChangeQuarter,
  searchQuery,
  onOpenProjectModal,
  onSendFollowUpNotice,
  viewMode = 'units',
  portfolioId,
  onChangePortfolioId,
  unitFilter,
  onChangeUnitFilter,
  onOpenUnitProjects,
}: ViceDeanDashboardProps) => {
  type ViceDeanPortfolioId = (typeof VICE_DEAN_PORTFOLIOS)[number]['id'];
  const [localPortfolioId, setLocalPortfolioId] = useState<ViceDeanPortfolioId>('academic_curriculum');
  const [localUnitFilter, setLocalUnitFilter] = useState<string>('all');
  const [unitMatrixView, setUnitMatrixView] = useState<'by_unit' | 'by_type'>('by_unit');
  const [onlyLagging, setOnlyLagging] = useState(false);
  const [notifyTarget, setNotifyTarget] = useState<string | null>(null);

  const selectedPortfolioId = portfolioId ?? localPortfolioId;
  const setSelectedPortfolioId = onChangePortfolioId ?? setLocalPortfolioId;
  const selectedUnitFilter = unitFilter ?? localUnitFilter;
  const setSelectedUnitFilter = onChangeUnitFilter ?? setLocalUnitFilter;

  const activePortfolio =
    VICE_DEAN_PORTFOLIOS.find((p) => p.id === selectedPortfolioId) || VICE_DEAN_PORTFOLIOS[0];

  const quarterProjects = useMemo(
    () => (selectedQuarter === 'all' ? projects : projects.filter((p) => p.quarter === selectedQuarter)),
    [projects, selectedQuarter]
  );

  const portfolioProjects = useMemo(
    () =>
      quarterProjects.filter((p) =>
        activePortfolio.unitCodes.some((code) => p.dept.includes(`(${code})`))
      ),
    [quarterProjects, activePortfolio]
  );

  const facultyAllocated = quarterProjects.reduce((s, p) => s + p.allocated, 0);
  const facultySpent = quarterProjects.reduce((s, p) => s + p.spent, 0);
  const facultyPct = facultyAllocated > 0 ? (facultySpent / facultyAllocated) * 100 : 0;

  const unitRows = useMemo(() => {
    const allStats = computeUnitStats(portfolioProjects).filter((u) =>
      activePortfolio.unitCodes.includes(u.code)
    );
    return allStats
      .filter((u) => !onlyLagging || u.utilizationPct < 60 || u.overdueCount > 0)
      .sort((a, b) => a.utilizationPct - b.utilizationPct);
  }, [portfolioProjects, activePortfolio, onlyLagging]);

  const portAllocated = portfolioProjects.reduce((s, p) => s + p.allocated, 0);
  const portSpent = portfolioProjects.reduce((s, p) => s + p.spent, 0);
  const portPct = portAllocated > 0 ? (portSpent / portAllocated) * 100 : 0;
  const portOverdue = portfolioProjects.filter((p) => isProjectOverdue(p)).length;
  const portCarryOverProjects = portfolioProjects.filter((p) => getCarryOverMeta(p) !== null);
  const portCarryOverAmount = portCarryOverProjects.reduce(
    (s, p) => s + (getCarryOverMeta(p)?.carryOverAmount || 0),
    0
  );

  const visibleProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return portfolioProjects.filter((p) => {
      const matchUnit = selectedUnitFilter === 'all' || p.dept.includes(`(${selectedUnitFilter})`);
      const matchSearch =
        q === '' ||
        p.title.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.dept.toLowerCase().includes(q);
      const matchLag = !onlyLagging || isProjectOverdue(p) || (p.allocated > 0 && (p.spent / p.allocated) * 100 < 60);
      return matchUnit && matchSearch && matchLag;
    });
  }, [portfolioProjects, selectedUnitFilter, searchQuery, onlyLagging]);

  return (
    <div className="space-y-6">
      {/* Pinned Sticky Top Bar (Keeps active Portfolio & Unit Selection visible while scrolling) */}
      <section className="sticky top-16 z-30 bg-[#f7f9ff]/95 backdrop-blur-md py-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 border-b border-[#ddc1b2]/40 shadow-xs space-y-2.5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-[#eef6f0] border border-[#366847]/40 text-[#1d5031] text-[11px] font-bold">
              รองคณบดี
            </span>
            <h1 className="text-lg lg:text-xl font-extrabold text-[#181c20] tracking-tight">
              {activePortfolio.title}
            </h1>
            <span className="text-xs text-[#79564b] hidden sm:inline">
              • มุมมองสายงานและหน่วยงานในกำกับ
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Pinned Direct Unit Filter inside Sticky Header */}
            <select
              value={selectedUnitFilter}
              onChange={(e) => setSelectedUnitFilter(e.target.value)}
              aria-label="เลือกหน่วยงานในกำกับ"
              className="rounded-xl border border-[#366847]/40 bg-white px-3 py-1.5 text-xs font-bold text-[#1d5031] outline-none cursor-pointer shadow-xs"
            >
              <option value="all">ทุกหน่วยงานในสายงาน ({activePortfolio.unitCodes.length} หน่วย)</option>
              {activePortfolio.unitCodes.map((uCode) => {
                const deptObj = INITIAL_DEPARTMENTS.find((d) => d.code === uCode);
                return (
                  <option key={uCode} value={uCode}>
                    {uCode}: {deptObj?.name || uCode}
                  </option>
                );
              })}
            </select>

            <div className="inline-flex p-1 bg-[#ebeef3] rounded-xl text-xs font-bold">
              {(['all', 'q1', 'q2', 'q3', 'q4'] as const).map((q) => (
                <button
                  key={q}
                  onClick={() => onChangeQuarter(q)}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                    selectedQuarter === q ? 'bg-white text-[#1d5031] shadow-xs font-extrabold' : 'text-[#564337]'
                  }`}
                >
                  {q === 'all' ? 'ทั้งปี' : q.toUpperCase()}
                </button>
              ))}
            </div>

            <button
              onClick={() => setNotifyTarget(activePortfolio.title)}
              className="px-3 py-1.5 rounded-xl bg-[#366847] hover:bg-[#1d5031] text-white text-xs font-bold flex items-center gap-1 cursor-pointer shadow-xs"
            >
              <span className="material-symbols-outlined text-[15px]">forward_to_inbox</span>
              สอบถามงานแผน
            </button>
          </div>
        </div>
      </section>

      {/* Vice Dean Portfolio Switcher */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {VICE_DEAN_PORTFOLIOS.map((pf) => {
          const isSelected = pf.id === selectedPortfolioId;
          return (
            <button
              key={pf.id}
              onClick={() => {
                setSelectedPortfolioId(pf.id);
                setSelectedUnitFilter('all');
              }}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-white border-2 border-[#366847] shadow-md ring-2 ring-[#366847]/15'
                  : 'bg-white border-[#ddc1b2]/40 hover:border-[#366847]/40 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#1d5031] bg-[#eef6f0] px-2 py-0.5 rounded-full">
                  {formatCount(pf.unitCodes.length, 'หน่วยงานในกำกับ')}
                </span>
                {isSelected && (
                  <span className="text-[10px] font-bold bg-[#366847] text-white px-2 py-0.5 rounded-full">
                    กำลังดูสายงานนี้
                  </span>
                )}
              </div>
              <div className="font-extrabold text-sm text-[#181c20] mt-2">{pf.title}</div>
              <div className="text-xs text-[#564337] mt-0.5">{pf.viceDeanName}</div>
              <p className="text-[11px] text-[#79564b] mt-1.5 leading-snug">{pf.description}</p>
            </button>
          );
        })}
      </section>

      {/* Asymmetric Portfolio KPIs: Hero Portfolio Spend >> Allocated >> Subordinate Macro & Overdue */}
      {viewMode === 'units' && (
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-stretch">
        {/* TIER 1 HERO (5 Cols): Actual Spend & % in Supervised Portfolio */}
        <div className="xl:col-span-5 bg-gradient-to-br from-[#f2faf5] via-white to-white rounded-2xl p-4 sm:p-5 border border-[#366847]/60 border-l-4 border-l-[#366847] shadow-xs flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-xs font-extrabold text-[#1d5031]">
            <span>เบิกจ่ายจริงในสายงานที่กำกับ</span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#366847] text-white text-[11px] font-black tabular-nums">
              {formatPercent(portPct)}
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#1d5031] tabular-nums">
            {formatMoney(portSpent)}
          </div>
          <div className="w-full h-2 bg-[#e8f2ec] rounded-full overflow-hidden">
            <div className="h-full rounded-full bg-[#366847]" style={{ width: `${Math.min(100, portPct)}%` }} />
          </div>
          <div className="text-xs font-bold text-[#366847] tabular-nums">
            คงเหลือในสายงาน {formatMoney(Math.max(0, portAllocated - portSpent))}
          </div>
        </div>

        {/* TIER 2 (3 Cols): Supervised Portfolio Allocated */}
        <div className="xl:col-span-3 bg-white rounded-2xl p-4 border border-[#ddc1b2]/50 shadow-xs flex flex-col justify-between space-y-2">
          <span className="text-xs font-bold text-[#1d5031]">
            กรอบงบสายงาน ({formatCount(activePortfolio.unitCodes.length, 'หน่วย')})
          </span>
          <div className="text-xl font-black text-[#181c20] tabular-nums">
            {formatMoney(portAllocated)}
          </div>
          <div className="w-full h-1.5 bg-[#f1f4f9] rounded-full overflow-hidden">
            <div className="h-full rounded-full bg-[#366847]" style={{ width: `${Math.min(100, facultyAllocated > 0 ? (portAllocated / facultyAllocated) * 100 : 0)}%` }} />
          </div>
          <div className="text-xs text-[#564337] tabular-nums">
            ครอบคลุม {formatCount(portfolioProjects.length, 'โครงการ')}
          </div>
        </div>

        {/* TIER 3 (4 Cols Split): Muted Macro Benchmark + Overdue Signal */}
        <div className="xl:col-span-4 grid grid-cols-2 gap-3">
          <div className="bg-[#f8fafc] rounded-2xl p-3.5 border border-slate-200 flex flex-col justify-between space-y-1.5">
            <span className="text-[11px] font-bold text-[#79564b]">อ้างอิงทั้งคณะ (Macro)</span>
            <div className="text-base font-black text-[#181c20] tabular-nums">
              {formatPercent(facultyPct)}
            </div>
            <div className="w-full h-1 bg-slate-200 rounded-full overflow-hidden">
              <div className="h-full rounded-full bg-[#366847]" style={{ width: `${Math.min(100, facultyPct)}%` }} />
            </div>
            <div className="text-[10.5px] text-[#564337] tabular-nums">
              {formatMoney(facultySpent, false)} / {formatMoney(facultyAllocated, false)}
            </div>
          </div>

          <div className="bg-[#fff5f5] rounded-2xl p-3.5 border border-[#ba1a1a]/30 flex flex-col justify-between space-y-1.5">
            <span className="text-[11px] font-bold text-[#ba1a1a]">จุดต้องเร่งติดตาม</span>
            <div className="text-base font-black text-[#ba1a1a] tabular-nums">
              {formatCount(portOverdue, 'โครงการเลยกำหนด')}
            </div>
            <div className="w-full h-1 bg-[#ffdad6] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-[#ba1a1a]"
                style={{ width: `${Math.min(100, portfolioProjects.length > 0 ? (portOverdue / portfolioProjects.length) * 100 : 0)}%` }}
              />
            </div>
            <div className="text-[10.5px] text-[#994700] font-bold tabular-nums">
              เหลื่อมปี {portCarryOverProjects.length} งาน ({formatMoney(portCarryOverAmount, false)})
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Unit Matrix inside Vice Dean Portfolio (WF-23 / WF-24 Segmented Header + Inline Progress Bars) */}
      {viewMode === 'units' && (
      <section className="bg-white rounded-xl border border-[#ddc1b2]/40 shadow-xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#ebeef3]">
          <div>
            <h2 className="text-base font-bold text-[#181c20] flex items-center gap-2">
              <span className="material-symbols-outlined text-[#366847]">fact_check</span>
              ตารางเปรียบเทียบหน่วยงานภายใต้การกำกับ (เรียงจากเบิกจ่ายน้อยไปมาก)
            </h2>
            <p className="text-xs text-[#79564b] mt-0.5">
              คลิกที่แถวหน่วยงานเพื่อดูเฉพาะโครงการของหน่วยนั้น หรือสลับดูแยกตามประเภทส่วนงาน
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* WF-23/24 Right-Top Segmented Tabs */}
            <div className="inline-flex p-0.5 bg-[#f1f4f9] rounded-lg border border-slate-200 text-xs font-bold">
              <button
                onClick={() => setUnitMatrixView('by_unit')}
                className={`px-3 py-1 rounded-md cursor-pointer transition-colors ${
                  unitMatrixView === 'by_unit' ? 'bg-[#181c20] text-white' : 'text-[#564337]'
                }`}
              >
                รายหน่วยงาน
              </button>
              <button
                onClick={() => setUnitMatrixView('by_type')}
                className={`px-3 py-1 rounded-md cursor-pointer transition-colors ${
                  unitMatrixView === 'by_type' ? 'bg-[#181c20] text-white' : 'text-[#564337]'
                }`}
              >
                ตามประเภทหน่วยงาน
              </button>
            </div>
            <button
              onClick={() => setOnlyLagging(!onlyLagging)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors border ${
                onlyLagging
                  ? 'bg-[#ba1a1a] text-white border-[#ba1a1a]'
                  : 'bg-[#f1f4f9] text-[#564337] border-slate-200 hover:bg-[#ebeef3]'
              }`}
            >
              {onlyLagging ? 'เฉพาะหน่วยเบิกช้า ✓' : 'กรองเบิกช้า (< 60%)'}
            </button>
            {selectedUnitFilter !== 'all' && (
              <button
                onClick={() => setSelectedUnitFilter('all')}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-[#366847] bg-[#eef6f0] cursor-pointer"
              >
                แสดงทุกหน่วย
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          {unitMatrixView === 'by_type' ? (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#f8fafc] text-[#79564b] font-bold border-b border-[#e5e8ee]">
                  <th className="py-2.5 px-3">ประเภทหน่วยงานในสายงาน</th>
                  <th className="py-2.5 px-3 text-right">งบที่ได้รับจัดสรร (บาท)</th>
                  <th className="py-2.5 px-3 text-right">เบิกจ่าย / ความคืบหน้า</th>
                  <th className="py-2.5 px-3 text-right">คงเหลือ (บาท)</th>
                  <th className="py-2.5 px-3 text-center">รายการติดปัญหา</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebeef3]">
                {[
                  {
                    label: 'หน่วยงานสนับสนุน / สำนักวิชา',
                    units: unitRows.filter((u) => /^(EDU|ADM|FIN|PLN|CEN|STR|ACA|DITC)/.test(u.code)),
                  },
                  {
                    label: 'หลักสูตรระดับปริญญาตรี / บัณฑิตศึกษา',
                    units: unitRows.filter((u) => /^(BSC|MST|PHD)/.test(u.code)),
                  },
                  {
                    label: 'หน่วยงานวิจัยและวิเทศสัมพันธ์',
                    units: unitRows.filter((u) => /^RES/.test(u.code)),
                  },
                ]
                  .filter((grp) => grp.units.length > 0)
                  .map((grp) => {
                    const alloc = grp.units.reduce((s, x) => s + x.allocated, 0);
                    const spent = grp.units.reduce((s, x) => s + x.spent, 0);
                    const rem = Math.max(0, alloc - spent);
                    const grpPct = alloc > 0 ? (spent / alloc) * 100 : 0;
                    const issues = grp.units.reduce((s, x) => s + x.overdueCount + x.carryOverCount, 0);
                    return (
                      <tr key={grp.label} className="hover:bg-[#f8fafc]">
                        <td className="py-3 px-3">
                          <div className="font-bold text-[#181c20]">{grp.label}</div>
                          <div className="text-[10.5px] text-[#79564b]">{formatCount(grp.units.length, 'ส่วนงาน')}</div>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums font-semibold">{formatMoney(alloc, false)}</td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <div className="flex items-center justify-end gap-2">
                            <span className="font-bold text-[#366847]">{formatMoney(spent, false)}</span>
                            <div className="w-20 h-1.5 bg-[#f1f4f9] rounded-full overflow-hidden">
                              <div className="h-full rounded-full bg-[#366847]" style={{ width: `${Math.min(100, grpPct)}%` }} />
                            </div>
                            <span className="font-extrabold text-[#181c20] w-14 text-right">{formatPercent(grpPct)}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums font-bold text-[#994700]">{formatMoney(rem, false)}</td>
                        <td className="py-3 px-3 text-center">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#fff3e6] text-[#994700] font-extrabold text-[11px]">
                            {issues}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#f8fafc] text-[#79564b] font-bold border-b border-[#e5e8ee]">
                <th className="py-2.5 px-3">หน่วยงาน / หลักสูตร</th>
                <th className="py-2.5 px-2 text-center">จำนวนโครงการ</th>
                <th className="py-2.5 px-3 text-right">งบได้รับ (บาท)</th>
                <th className="py-2.5 px-3 text-right">เบิกจ่าย / ความคืบหน้า</th>
                <th className="py-2.5 px-3 text-right">คงเหลือ (บาท)</th>
                <th className="py-2.5 px-3 text-center">ติดตาม</th>
                <th className="py-2.5 px-3 text-right">สอบถาม/ติดตาม</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebeef3]">
              {unitRows.map((u) => {
                const isSel = selectedUnitFilter === u.code;
                const issueCount = u.overdueCount + u.carryOverCount;
                return (
                  <tr
                    key={u.code}
                    onClick={() => {
                      if (onOpenUnitProjects) {
                        onOpenUnitProjects(u.code);
                      } else {
                        setSelectedUnitFilter(isSel ? 'all' : u.code);
                      }
                    }}
                    className={`cursor-pointer transition-colors ${
                      isSel ? 'bg-[#eef6f0]/80' : 'hover:bg-[#f8fafc]'
                    }`}
                  >
                    <td className="py-3 px-3">
                      <div className="font-bold text-[#181c20]">{u.name}</div>
                      <div className="text-[10.5px] text-[#79564b]">{u.code} • {u.en}</div>
                    </td>
                    <td className="py-3 px-2 text-center font-semibold">{formatCount(u.projectCount, 'โครงการ')}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatMoney(u.allocated, false)}</td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      <div className="flex items-center justify-end gap-2">
                        <span className="font-bold text-[#366847]">{formatMoney(u.spent, false)}</span>
                        <div className="w-20 h-1.5 bg-[#f1f4f9] rounded-full overflow-hidden hidden sm:block">
                          <div
                            className={`h-full rounded-full ${
                              u.utilizationPct >= 75
                                ? 'bg-[#366847]'
                                : u.utilizationPct >= 50
                                ? 'bg-[#e87722]'
                                : 'bg-[#ba1a1a]'
                            }`}
                            style={{ width: `${Math.min(100, u.utilizationPct)}%` }}
                          />
                        </div>
                        <span className="font-extrabold text-[#181c20] w-14 text-right">{formatPercent(u.utilizationPct)}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-bold text-[#994700]">
                      {formatMoney(u.remaining, false)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-extrabold ${
                          issueCount > 0 ? 'bg-[#ffdad6] text-[#ba1a1a]' : 'bg-[#eef6f0] text-[#1d5031]'
                        }`}
                        title={`ล่าช้า ${u.overdueCount} • เหลื่อมปี ${u.carryOverCount}`}
                      >
                        {issueCount}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => setNotifyTarget(`${u.name} (${u.code})`)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#eef6f0] text-[#1d5031] hover:bg-[#d4f0dc] text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[14px]">outgoing_mail</span>
                        สอบถาม
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          )}
        </div>
      </section>
      )}

      {/* Clean Scannable Table for Supervised Projects (Click row to inspect modal — zero card/button clutter) */}
      {viewMode === 'projects' && (
      <section className="bg-white rounded-2xl border border-[#ddc1b2]/40 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#ebeef3] flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#181c20]">
              โครงการในสายงานที่กรอง ({formatCount(visibleProjects.length, 'โครงการ')})
            </h3>
            <p className="text-[11px] text-[#79564b]">
              คลิกแถวโครงการเพื่อตรวจสอบรายละเอียดรายจ่ายและเอกสาร • แสดงสูงสุด 15 รายการเพื่อความกระชับ
            </p>
          </div>
          <button
            onClick={() => setOnlyLagging((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer border transition-all ${
              onlyLagging
                ? 'bg-[#ffdad6] border-[#ba1a1a]/40 text-[#ba1a1a]'
                : 'bg-[#f8fafc] border-[#ddc1b2]/40 text-[#564337] hover:bg-[#ebeef3]'
            }`}
          >
            {onlyLagging ? 'กำลังแสดงเฉพาะติดปัญหา / เบิกน้อย' : 'กรองเฉพาะติดปัญหา / เบิกน้อย'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#f8fafc] text-[#79564b] font-bold border-b border-[#e5e8ee]">
                <th className="py-2.5 px-4">โครงการ / หน่วยงาน</th>
                <th className="py-2.5 px-2 text-center">งวด</th>
                <th className="py-2.5 px-3 text-right">งบได้รับ (บาท)</th>
                <th className="py-2.5 px-3 text-right">เบิกจ่ายจริง</th>
                <th className="py-2.5 px-4 text-right">สถานะ / การติดตาม</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebeef3]">
              {visibleProjects.slice(0, 15).map((p) => {
                const pct = p.allocated > 0 ? (p.spent / p.allocated) * 100 : 0;
                const diag = getProjectHealthDiagnostic(p);
                const statusBadge =
                  diag.issueCategory === 'unstarted'
                    ? 'bg-[#ffdad6] text-[#ba1a1a]'
                    : diag.issueCategory === 'delayed'
                    ? 'bg-[#fff3cd] text-[#994700]'
                    : diag.issueCategory === 'carry_over'
                    ? 'bg-[#ffdbc8] text-[#994700]'
                    : 'bg-[#b8f0c5] text-[#1d5031]';
                return (
                  <tr
                    key={p.id}
                    onClick={() => onOpenProjectModal(p)}
                    className="hover:bg-[#f7f9ff] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#181c20]">{p.title}</div>
                      <div className="text-[11px] text-[#79564b] mt-0.5">
                        {p.code} • {p.dept}
                      </div>
                      {!diag.isOnCostOnTime && (
                        <div className="text-[10.5px] text-[#ba1a1a] mt-0.5">{diag.reasonDetail}</div>
                      )}
                    </td>
                    <td className="py-3 px-2 text-center font-bold text-[#564337]">Q{p.quarter.slice(1)}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatMoney(p.allocated, false)}</td>
                    <td className="py-3 px-3 text-right tabular-nums font-bold text-[#366847]">
                      {formatMoney(p.spent, false)} ({formatPercent(pct)})
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${statusBadge}`}>
                          {diag.shortStatus}
                        </span>
                        {!diag.isOnCostOnTime && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setNotifyTarget(`${p.code} • ${p.dept}`);
                            }}
                            title="สอบถามงานแผน / ติดตาม"
                            className="px-2 py-0.5 rounded border border-[#366847]/40 text-[#1d5031] hover:bg-[#eef6f0] text-[10px] font-bold cursor-pointer"
                          >
                            สอบถาม
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      )}

      <LightNotifyModal
        isOpen={Boolean(notifyTarget)}
        targetTitle={notifyTarget || ''}
        onClose={() => setNotifyTarget(null)}
        onSend={(recipient, msg) => onSendFollowUpNotice?.(recipient, msg)}
      />
    </div>
  );
};

/* ============================================================================
 * 2. UNIT HEAD DASHBOARD (หัวหน้าหน่วยงาน — Dashboard หน่วยงานภายในโมดูล 4)
 * Supports both single-unit leads (HR / SE / PR) & multi-unit supervisors (คลัง + พัสดุ)
 * ============================================================================ */
interface UnitHeadDashboardProps {
  projects: ProjectItem[];
  selectedQuarter: QuarterType;
  onChangeQuarter: (q: QuarterType) => void;
  searchQuery: string;
  onOpenProjectModal: (prj: ProjectItem) => void;
  onSendFollowUpNotice?: (recipient: string, message: string) => void;
  onExportReport?: (projects?: ProjectItem[]) => void;
}

export const UnitHeadDashboard = ({
  projects,
  selectedQuarter,
  onChangeQuarter,
  searchQuery,
  onOpenProjectModal,
  onSendFollowUpNotice,
}: UnitHeadDashboardProps) => {
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>(UNIT_HEAD_PERSONAS[0].id);
  const [activeSubUnitCode, setActiveSubUnitCode] = useState<string>('ALL_SUPERVISED');
  const [notifyTarget, setNotifyTarget] = useState<string | null>(null);

  const activePersona =
    UNIT_HEAD_PERSONAS.find((p) => p.id === selectedPersonaId) || UNIT_HEAD_PERSONAS[0];

  const effectiveUnitCodes = useMemo(() => {
    if (selectedPersonaId === 'CUSTOM_UNIT' && activeSubUnitCode !== 'ALL_SUPERVISED') {
      return [activeSubUnitCode];
    }
    if (activeSubUnitCode !== 'ALL_SUPERVISED' && activePersona.unitCodes.includes(activeSubUnitCode)) {
      return [activeSubUnitCode];
    }
    return activePersona.unitCodes;
  }, [selectedPersonaId, activeSubUnitCode, activePersona]);

  const quarterProjects = useMemo(
    () => (selectedQuarter === 'all' ? projects : projects.filter((p) => p.quarter === selectedQuarter)),
    [projects, selectedQuarter]
  );

  const unitProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quarterProjects.filter((p) => {
      const matchesUnit = effectiveUnitCodes.some((c) => p.dept.includes(`(${c})`));
      const matchesQuery =
        q === '' || p.title.toLowerCase().includes(q) || p.code.toLowerCase().includes(q);
      return matchesUnit && matchesQuery;
    });
  }, [quarterProjects, effectiveUnitCodes, searchQuery]);

  const allocated = unitProjects.reduce((s, p) => s + p.allocated, 0);
  const spent = unitProjects.reduce((s, p) => s + p.spent, 0);
  const encumbered = unitProjects.reduce((s, p) => s + deriveProjectEncumbered(p), 0);
  const remaining = Math.max(0, allocated - spent);
  const pct = allocated > 0 ? (spent / allocated) * 100 : 0;

  const carryOverCount = unitProjects.filter((p) => getCarryOverMeta(p) !== null).length;
  const overdueCount = unitProjects.filter((p) => isProjectOverdue(p)).length;

  // Monthly 12-bar plan vs actual scaled to supervised unit(s) (Future months Q4 stay null)
  const unitMonthlyData = useMemo(() => {
    const scale = allocated > 0 ? allocated / 8550000 : 0.03;
    return MONTHLY_DISBURSEMENT_TREND.map((m) => ({
      month: m.month,
      monthlyPlan: Math.round(m.monthlyPlan * scale),
      monthlyActual: m.monthlyActual !== null ? Math.round(m.monthlyActual * scale) : null,
      isFuture: m.isFuture,
    }));
  }, [allocated]);

  // Unit-linked Imprest Advance Contracts (`งยย.`)
  const unitImprestContracts = useMemo(
    () => IMPREST_ADVANCE_CONTRACTS.filter((c) => effectiveUnitCodes.includes(c.deptCode)),
    [effectiveUnitCodes]
  );

  // Aggregated standardized expense items across this unit's projects
  const unitExpenseTotals = useMemo(() => {
    const map = new Map<string, { subCategory: string; expenseGroup: string; alloc: number; spent: number }>();
    unitProjects.forEach((p) => {
      getProjectExpenseBreakdown(p).forEach((item) => {
        const cur = map.get(item.subCategory) || {
          subCategory: item.subCategory,
          expenseGroup: item.expenseGroup,
          alloc: 0,
          spent: 0,
        };
        cur.alloc += item.allocatedAmount;
        cur.spent += item.spentAmount;
        map.set(item.subCategory, cur);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.alloc - a.alloc);
  }, [unitProjects]);

  return (
    <div className="space-y-6">
      {/* Pinned Sticky Unit Header + Direct Unit Switcher */}
      <section className="sticky top-16 z-30 bg-[#f7f9ff]/95 backdrop-blur-md py-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 border-b border-[#ddc1b2]/40 shadow-xs space-y-2.5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-[#fff3e6] border border-[#e87722]/40 text-[#994700] text-[11px] font-bold">
              หัวหน้าหน่วยงาน
            </span>
            <h1 className="text-lg lg:text-xl font-extrabold text-[#181c20] tracking-tight">
              {selectedPersonaId === 'CUSTOM_UNIT'
                ? INITIAL_DEPARTMENTS.find((d) => d.code === activeSubUnitCode)?.name || 'เลือกส่วนงาน'
                : activePersona.label}
            </h1>
            <span className="text-xs text-[#79564b] hidden sm:inline">
              • งบประมาณ 12 เดือน และสถานะโครงการในความรับผิดชอบ
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={selectedPersonaId}
              aria-label="เลือกบทบาทหัวหน้าหน่วยงาน"
              onChange={(e) => {
                setSelectedPersonaId(e.target.value);
                setActiveSubUnitCode('ALL_SUPERVISED');
              }}
              className="rounded-xl border border-[#e87722]/40 bg-white px-3 py-1.5 text-xs font-bold text-[#994700] outline-none cursor-pointer shadow-xs"
            >
              {UNIT_HEAD_PERSONAS.map((ps) => (
                <option key={ps.id} value={ps.id}>
                  {ps.label}
                </option>
              ))}
              <option value="CUSTOM_UNIT">-- เลือกรายส่วนงาน (37 หน่วย) --</option>
            </select>

            {selectedPersonaId === 'CUSTOM_UNIT' && (
              <select
                value={activeSubUnitCode === 'ALL_SUPERVISED' ? INITIAL_DEPARTMENTS[0].code : activeSubUnitCode}
                aria-label="เลือกส่วนงาน"
                onChange={(e) => setActiveSubUnitCode(e.target.value)}
                className="rounded-xl border border-[#e87722]/50 bg-white px-3 py-1.5 text-xs font-bold text-[#994700] outline-none cursor-pointer shadow-xs"
              >
                {INITIAL_DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code}: {d.name}
                  </option>
                ))}
              </select>
            )}

            <div className="inline-flex p-1 bg-[#ebeef3] rounded-xl text-xs font-bold">
              {(['all', 'q1', 'q2', 'q3', 'q4'] as const).map((q) => (
                <button
                  key={q}
                  onClick={() => onChangeQuarter(q)}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                    selectedQuarter === q ? 'bg-white text-[#994700] shadow-xs font-extrabold' : 'text-[#564337]'
                  }`}
                >
                  {q === 'all' ? 'ทั้งปี' : q.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Sub-unit quick switcher kept pinned cleanly when persona supervises >1 units */}
        {activePersona.unitCodes.length > 1 && selectedPersonaId !== 'CUSTOM_UNIT' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[#ddc1b2]/30">
            <span className="text-[11px] font-bold text-[#79564b] mr-1">{activePersona.note} • สลับหน่วย:</span>
            <button
              onClick={() => setActiveSubUnitCode('ALL_SUPERVISED')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                activeSubUnitCode === 'ALL_SUPERVISED'
                  ? 'bg-[#e87722] text-white shadow-xs'
                  : 'bg-white text-[#564337] border border-[#ddc1b2]/40 hover:bg-[#ebeef3]'
              }`}
            >
              รวมทุกหน่วย ({activePersona.unitCodes.join(' + ')})
            </button>
            {activePersona.unitCodes.map((uCode) => {
              const deptObj = INITIAL_DEPARTMENTS.find((d) => d.code === uCode);
              return (
                <button
                  key={uCode}
                  onClick={() => setActiveSubUnitCode(uCode)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                    activeSubUnitCode === uCode
                      ? 'bg-[#e87722] text-white shadow-xs'
                      : 'bg-white text-[#564337] border border-[#ddc1b2]/40 hover:bg-[#ebeef3]'
                  }`}
                >
                  {deptObj?.name || uCode} ({uCode})
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Own Unit Asymmetric KPIs: Hero Available Balance >> Spent Pace >> Subordinate Allocated & Status */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-stretch">
        {/* TIER 1 HERO (5 Cols): Available Balance of Unit */}
        <div className="xl:col-span-5 bg-gradient-to-br from-[#fff5eb] via-white to-white rounded-2xl p-4 sm:p-5 border border-[#e87722]/60 border-l-4 border-l-[#e87722] shadow-xs flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-xs font-extrabold text-[#994700]">
            <span>คงเหลือใช้ได้ของหน่วยงาน (ยอดพร้อมใช้จริง)</span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#e87722] text-white text-[11px] font-black tabular-nums">
              {formatPercent(allocated > 0 ? (remaining / allocated) * 100 : 0)}
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#994700] tabular-nums">
            {formatMoney(remaining)}
          </div>
          <div className="w-full h-2 bg-[#ffdbc8] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#e87722] to-[#994700]"
              style={{ width: `${Math.min(100, allocated > 0 ? (remaining / allocated) * 100 : 0)}%` }}
            />
          </div>
          <div className="text-xs text-[#564337] tabular-nums">
            หักจ่ายจริงและผูกพัน PO ({formatMoney(encumbered)}) เรียบร้อยแล้ว
          </div>
        </div>

        {/* TIER 2 (3 Cols): Unit Actual Spent */}
        <div className="xl:col-span-3 bg-white rounded-2xl p-4 border border-[#366847]/45 shadow-xs flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-[#366847]">
            <span>เบิกจ่ายจริงสะสม</span>
            <span className="tabular-nums font-black">{formatPercent(pct)}</span>
          </div>
          <div className="text-xl font-black text-[#366847] tabular-nums">
            {formatMoney(spent)}
          </div>
          <div className="w-full h-1.5 bg-[#f1f4f9] rounded-full overflow-hidden">
            <div className="h-full rounded-full bg-[#366847]" style={{ width: `${Math.min(100, pct)}%` }} />
          </div>
          <div className="text-xs text-[#564337] tabular-nums">
            ผูกพัน PO: {formatMoney(encumbered)}
          </div>
        </div>

        {/* TIER 3 (4 Cols Split): Unit Total Allocated & Project Status */}
        <div className="xl:col-span-4 grid grid-cols-2 gap-3">
          <div className="bg-[#f8fafc] rounded-2xl p-3.5 border border-slate-200 flex flex-col justify-between space-y-1.5">
            <span className="text-[11px] font-bold text-[#79564b]">งบที่หน่วยได้รับ</span>
            <div className="text-base font-black text-[#181c20] tabular-nums">
              {formatMoney(allocated)}
            </div>
            <div className="w-full h-1 bg-slate-200 rounded-full overflow-hidden">
              <div className="h-full rounded-full bg-[#79564b]" style={{ width: '100%' }} />
            </div>
            <div className="text-[10.5px] text-[#564337]">
              {formatCount(unitProjects.length, 'โครงการ')} ในขอบเขต
            </div>
          </div>

          <div className="bg-[#fff5f5] rounded-2xl p-3.5 border border-[#ba1a1a]/25 flex flex-col justify-between space-y-1.5">
            <span className="text-[11px] font-bold text-[#994700]">สถานะค้าง / เหลื่อมปี</span>
            <div className="text-base font-black text-[#ba1a1a] tabular-nums">
              {formatCount(overdueCount, 'เลยกำหนด')}
            </div>
            <div className="w-full h-1 bg-[#ffdad6] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-[#ba1a1a]"
                style={{ width: `${Math.min(100, unitProjects.length > 0 ? ((overdueCount + carryOverCount) / unitProjects.length) * 100 : 0)}%` }}
              />
            </div>
            <div className="text-[10.5px] text-[#564337]">
              เหลื่อมปี {carryOverCount} • งยย. {unitImprestContracts.length} สัญญา
            </div>
          </div>
        </div>
      </section>

      {/* Monthly Bar Chart (12 months Plan vs Actual for Unit Head) + Expense Sub-category Breakdown (WF-13 / WF-23 12-Col Split) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white rounded-xl p-4 border border-[#ddc1b2]/40 shadow-xs space-y-3">
          <div>
            <h3 className="text-sm font-bold text-[#181c20] flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-[#e87722]">bar_chart</span>
              การใช้จ่ายรายเดือนเทียบแผนของหน่วยงาน (ต.ค. 68 – ก.ย. 69)
            </h3>
            <p className="text-[11px] text-[#79564b]">
              งวด ก.ค. – ก.ย. 69 เป็นงวดอนาคต (แสดงเฉพาะยอดแผนเบิกจ่าย ยังไม่มีรายการเบิกจ่ายจริง)
            </p>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={unitMonthlyData} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ebeef3" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#79564b' }} axisLine={{ stroke: '#ddc1b2' }} tickLine={false} />
              <YAxis
                tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`}
                tick={{ fontSize: 10, fill: '#79564b' }}
                axisLine={false}
                tickLine={false}
                width={48}
              />
              <Tooltip
                formatter={(value: any, name: any) =>
                  value === null || value === undefined ? ['งวดอนาคต (ยังไม่มีเบิกจ่ายจริง)', name] : [formatMoney(Number(value)), name]
                }
              />
              <Bar dataKey="monthlyPlan" name="แผนเบิกจ่ายรายเดือน" fill="#f3b27a" radius={[6, 6, 0, 0]} maxBarSize={22} />
              <Bar dataKey="monthlyActual" name="เบิกจ่ายจริงรายเดือน" fill="#366847" radius={[6, 6, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl p-4 border border-[#ddc1b2]/40 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-[#181c20] flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-[#e87722]">category</span>
            สรุปการใช้จ่ายตามหมวดรายจ่ายมาตรฐาน
          </h3>
          <div className="divide-y divide-[#ebeef3] max-h-[260px] overflow-y-auto pr-1 text-xs">
            {unitExpenseTotals.map((ex) => {
              const exPct = ex.alloc > 0 ? (ex.spent / ex.alloc) * 100 : 0;
              return (
                <div key={ex.subCategory} className="py-2.5 space-y-1">
                  <div className="flex justify-between gap-2 font-bold text-[#181c20]">
                    <span className="truncate">{ex.subCategory}</span>
                    <span className="shrink-0 tabular-nums text-[#366847]">{formatPercent(exPct)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-[#79564b] tabular-nums">
                    <span>{ex.expenseGroup}</span>
                    <span>{formatMoney(ex.spent)} / {formatMoney(ex.alloc)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Unit Projects Ledger */}
      <section className="bg-white rounded-2xl p-5 border border-[#ddc1b2]/40 shadow-xs space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-[#ebeef3]">
          <h3 className="text-sm font-bold text-[#181c20]">
            รายชื่อโครงการในความดูแลของหน่วยงาน ({formatCount(unitProjects.length, 'โครงการ')})
          </h3>
          <button
            onClick={() => setNotifyTarget(`กลุ่มหน่วยงาน ${effectiveUnitCodes.join(', ')}`)}
            className="px-3 py-1.5 rounded-lg bg-[#fff3e6] text-[#994700] text-xs font-bold hover:bg-[#ffdbc8] cursor-pointer"
          >
            สอบถามงานแผน/การเงินเพิ่มเติม
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#f8fafc] text-[#79564b] font-bold border-b border-[#e5e8ee]">
                <th className="py-2.5 px-3">รหัส / ชื่อโครงการ (คลิกแถวเพื่อดูรายละเอียด)</th>
                <th className="py-2.5 px-2">ไตรมาส</th>
                <th className="py-2.5 px-3 text-right">งบได้รับ (บาท)</th>
                <th className="py-2.5 px-3 text-right">ใช้จริง (บาท)</th>
                <th className="py-2.5 px-3 text-right">คงเหลือ (บาท)</th>
                <th className="py-2.5 px-3 text-center">สถานะ (On Cost · On Time)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebeef3]">
              {unitProjects.map((p) => {
                const diag = getProjectHealthDiagnostic(p);
                const pctVal = p.allocated > 0 ? (p.spent / p.allocated) * 100 : 0;
                const badgeCls =
                  diag.issueCategory === 'unstarted'
                    ? 'bg-[#ffdad6] text-[#ba1a1a]'
                    : diag.issueCategory === 'delayed'
                    ? 'bg-[#fff3cd] text-[#994700]'
                    : diag.issueCategory === 'carry_over'
                    ? 'bg-[#ffdbc8] text-[#994700]'
                    : 'bg-[#b8f0c5] text-[#1d5031]';
                return (
                  <tr
                    key={p.id}
                    onClick={() => onOpenProjectModal(p)}
                    className="hover:bg-[#f7f9ff] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-3">
                      <div className="font-bold text-[#181c20]">{p.title}</div>
                      <div className="text-[10.5px] text-[#79564b]">{p.code} • หัวหน้า: {p.head}</div>
                      {!diag.isOnCostOnTime && (
                        <div className="text-[10.5px] text-[#ba1a1a] mt-0.5">{diag.reasonDetail}</div>
                      )}
                    </td>
                    <td className="py-3 px-2 font-bold">Q{p.quarter.slice(1)}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatMoney(p.allocated, false)}</td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      <div className="flex items-center justify-end gap-2">
                        <span className="font-bold text-[#366847]">{formatMoney(p.spent, false)}</span>
                        <div className="w-16 h-1.5 bg-[#f1f4f9] rounded-full overflow-hidden hidden sm:block">
                          <div
                            className={`h-full rounded-full ${pctVal >= 75 ? 'bg-[#366847]' : pctVal >= 50 ? 'bg-[#e87722]' : 'bg-[#ba1a1a]'}`}
                            style={{ width: `${Math.min(100, pctVal)}%` }}
                          />
                        </div>
                        <span className="font-bold text-[#181c20] w-14 text-right">{formatPercent(pctVal)}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-bold text-[#994700]">
                      {formatMoney(Math.max(0, p.allocated - p.spent), false)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeCls}`}>
                        {diag.shortStatus}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Unit Imprest Advance Contracts (งยย.) */}
      {unitImprestContracts.length > 0 && (
        <section className="bg-white rounded-2xl p-5 border border-[#ddc1b2]/40 shadow-xs space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-[#ebeef3]">
            <h3 className="text-sm font-bold text-[#181c20] flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[18px] text-[#e87722]">receipt_long</span>
              สัญญาเงินยืมทดรองจ่าย (งยย.) ของหน่วยงาน ({formatCount(unitImprestContracts.length, 'สัญญา')})
            </h3>
            <span className="text-xs font-bold text-[#994700] tabular-nums">
              ค้างชดใช้รวม{' '}
              {formatMoney(unitImprestContracts.reduce((s, c) => s + c.outstandingAmount, 0))}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#f8fafc] text-[#79564b] font-bold border-b border-[#e5e8ee]">
                  <th className="py-2.5 px-3">เลขที่สัญญา / SMOF</th>
                  <th className="py-2.5 px-3">รายการ / ผู้ยืม</th>
                  <th className="py-2.5 px-3 text-right">วงเงินยืม (บาท)</th>
                  <th className="py-2.5 px-3 text-right">คงค้าง (บาท)</th>
                  <th className="py-2.5 px-3 text-center">ครบกำหนด / สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebeef3]">
                {unitImprestContracts.map((c) => (
                  <tr key={c.contractNo}>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-[#994700]">{c.contractNo}</div>
                      <div className="text-[10.5px] font-mono text-[#79564b]">{c.smofNo}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-[#181c20]">{c.loanType}</div>
                      <div className="text-[10.5px] text-[#564337]">ผู้ยืม: {c.borrowerName}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{formatMoney(c.loanAmount, false)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[#ba1a1a]">
                      {formatMoney(c.outstandingAmount, false)}
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      {c.overdueDays > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#ffdad6] text-[#ba1a1a] text-[10.5px] font-bold">
                          เกินกำหนด {c.overdueDays} วัน ({c.dueDateLabel})
                        </span>
                      ) : c.outstandingAmount === 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#eef6f0] text-[#1d5031] text-[10.5px] font-bold">
                          ชดใช้ครบแล้ว
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-[#fff3e6] text-[#994700] text-[10.5px] font-bold">
                          ครบกำหนด {c.dueDateLabel}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <LightNotifyModal
        isOpen={Boolean(notifyTarget)}
        targetTitle={notifyTarget || ''}
        onClose={() => setNotifyTarget(null)}
        onSend={(recipient, msg) => onSendFollowUpNotice?.(recipient, msg)}
      />
    </div>
  );
};
