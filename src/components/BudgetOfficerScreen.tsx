import { useMemo, useState } from 'react';
import {
  CommitmentItem,
  DepartmentSummary,
  INITIAL_CATEGORIES,
  ProjectItem,
  QuarterType,
} from '../data/mockData';
import {
  BUDGET_TEAM_CONTACTS,
  BudgetRequestItem,
  getCoordinatorForDept,
  WORKFLOW_STAGES,
} from '../data/roleData';
import { WorkflowPipeline } from './WorkflowPipeline';

interface BudgetOfficerScreenProps {
  projects: ProjectItem[];
  departments: DepartmentSummary[];
  commitments: CommitmentItem[];
  requests: BudgetRequestItem[];
  centralReserve: number;
  selectedQuarter: QuarterType;
  onChangeQuarter: (q: QuarterType) => void;
  searchQuery: string;
  syncTime: string;
  onOpenProjectModal: (prj: ProjectItem) => void;
  onOpenReduceModal: (prj: ProjectItem) => void;
  onOpenCloseModal: (prj: ProjectItem) => void;
  onApprovePO: (poNo: string) => void;
  onUpdateRequest: (
    requestId: string,
    updates: Partial<BudgetRequestItem>,
    toastTitle: string,
    toastDesc: string
  ) => void;
  onSendFollowUp: (deptName: string, coordinator: string, message: string) => void;
  onExportReport?: (customProjects?: ProjectItem[]) => void;
}

type OfficerSubTab = 'control' | 'requests' | 'contacts' | 'po';
type BudgetHealthFilter = 'all' | 'overdue' | 'high_remaining' | 'near_limit' | 'closed';

const REQUEST_STATUS_STYLES: Record<BudgetRequestItem['statusBadge'], string> = {
  'รอตรวจงบประมาณ': 'bg-[#fff3e6] text-[#994700] border-[#e87722]/40',
  'รอพัสดุ/บัญชีตรวจ': 'bg-sky-50 text-sky-800 border-sky-200',
  'ขอเอกสารเพิ่มเติม': 'bg-amber-50 text-amber-800 border-amber-300',
  'ส่งต่อผู้บริหารอนุมัติ': 'bg-violet-50 text-violet-800 border-violet-200',
  'บันทึก CMU ERP สำเร็จ': 'bg-[#eef6f0] text-[#1d5031] border-[#366847]/30',
};

const QUARTER_TARGET_PCT: Record<QuarterType, number> = {
  all: 72,
  q1: 100,
  q2: 95,
  q3: 70,
  q4: 0,
};

const QUARTER_LABELS: Record<QuarterType, string> = {
  all: 'ทุกไตรมาส (ปี 2569)',
  q1: 'ไตรมาส 1 (ต.ค. - ธ.ค. 68)',
  q2: 'ไตรมาส 2 (ม.ค. - มี.ค. 69)',
  q3: 'ไตรมาส 3 (เม.ย. - มิ.ย. 69)',
  q4: 'ไตรมาส 4 (ก.ค. - ก.ย. 69)',
};

const deriveEncumbered = (prj: ProjectItem): number => {
  if (prj.status === 'approved' && prj.allocated === prj.spent) return 0;
  if (prj.quarter === 'q4' || prj.quarter === 'q1') return 0;
  const remaining = Math.max(0, prj.allocated - prj.spent);
  return Math.round(remaining * 0.35);
};

const isProjectOverdue = (prj: ProjectItem, index: number): boolean => {
  if (prj.status === 'approved' && prj.allocated === prj.spent) return false;
  if (prj.quarter === 'q1' || prj.quarter === 'q4') return false;
  return prj.completionPct < 55 || index % 17 === 1;
};

export const BudgetOfficerScreen = ({
  projects,
  departments,
  commitments,
  requests,
  centralReserve,
  selectedQuarter,
  onChangeQuarter,
  searchQuery,
  syncTime,
  onOpenProjectModal,
  onOpenReduceModal,
  onOpenCloseModal,
  onApprovePO,
  onUpdateRequest,
  onSendFollowUp,
  onExportReport,
}: BudgetOfficerScreenProps) => {
  const [activeSubTab, setActiveSubTab] = useState<OfficerSubTab>('control');

  // Filters for Budget Control tab
  const [localSearch, setLocalSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [healthFilter, setHealthFilter] = useState<BudgetHealthFilter>('all');
  const [currentPage, setCurrentPage] = useState(1);

  // Filters & inline note state for Requests tab
  const [requestStatusFilter, setRequestStatusFilter] = useState<string>('all');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Contacts & Follow-up modal state
  const [contactSearch, setContactSearch] = useState('');
  const [followUpTarget, setFollowUpTarget] = useState<{
    deptName: string;
    coordinatorName: string;
    email: string;
    projectTitle?: string;
  } | null>(null);
  const [followUpMessage, setFollowUpMessage] = useState('');
  const [followUpHistory, setFollowUpHistory] = useState<
    { id: string; dept: string; target: string; message: string; time: string }[]
  >([
    {
      id: 'log-1',
      dept: 'EDU-02 หน่วยกิจการนักศึกษา',
      target: 'ดร. นันทกร พรพิมล',
      message: 'ขอใบเสนอราคาสถานที่เพิ่มเติมสำหรับคำขอ REQ-2569-011',
      time: '26 พ.ย. 2569 · 15:45 น.',
    },
  ]);

  const effectiveSearch = (localSearch || searchQuery).trim().toLowerCase();

  // Compute global totals and queue counts
  const quarterProjects = useMemo(
    () => (selectedQuarter === 'all' ? projects : projects.filter((p) => p.quarter === selectedQuarter)),
    [projects, selectedQuarter]
  );

  const enrichedProjects = useMemo(() => {
    return quarterProjects.map((prj, idx) => {
      const encumbered = deriveEncumbered(prj);
      const available = Math.max(0, prj.allocated - prj.spent - encumbered);
      const isClosed = prj.status === 'approved' && prj.allocated === prj.spent;
      const overdue = isProjectOverdue(prj, idx);

      // 7 Executive-presentation ledger metrics for P' Nammon
      const approvedAmount =
        prj.quarter === 'q4'
          ? prj.allocated
          : Math.round((prj.allocated * 1.05) / 100) * 100;
      const allocatedAmount = prj.allocated;
      const financePaid = prj.spent;
      const userActual =
        prj.quarter === 'q4'
          ? 0
          : isClosed
            ? prj.spent
            : Math.min(
                allocatedAmount,
                Math.round(financePaid + (allocatedAmount - financePaid) * 0.18)
              );
      const requestedAmount =
        prj.quarter === 'q4'
          ? 0
          : isClosed
            ? prj.spent
            : Math.min(
                allocatedAmount,
                Math.round(userActual + (allocatedAmount - userActual) * 0.35)
              );
      const refundAmount = isClosed
        ? Math.round(allocatedAmount * 0.04)
        : idx % 5 === 0 && prj.quarter !== 'q4'
          ? Math.round((allocatedAmount - financePaid) * 0.08)
          : 0;
      const remainingByRequest = allocatedAmount - requestedAmount + refundAmount;
      const remainingByUser = allocatedAmount - userActual;

      return {
        prj,
        encumbered,
        available,
        isClosed,
        overdue,
        approvedAmount,
        allocatedAmount,
        requestedAmount,
        refundAmount,
        remainingByRequest,
        userActual,
        financePaid,
        remainingByUser,
      };
    });
  }, [quarterProjects]);

  const filteredProjects = useMemo(() => {
    return enrichedProjects.filter(({ prj, available, isClosed, overdue }) => {
      if (categoryFilter !== 'all' && prj.category !== categoryFilter) return false;
      if (deptFilter !== 'all' && !prj.dept.includes(`(${deptFilter})`)) return false;

      if (healthFilter === 'overdue' && !overdue) return false;
      if (healthFilter === 'high_remaining' && (isClosed || available < 80000)) return false;
      if (healthFilter === 'near_limit' && (isClosed || prj.completionPct < 85)) return false;
      if (healthFilter === 'closed' && !isClosed) return false;

      if (effectiveSearch) {
        const hay = `${prj.code} ${prj.title} ${prj.dept} ${prj.head} ${prj.fund3D || ''} ${prj.id3D || ''}`.toLowerCase();
        if (!hay.includes(effectiveSearch)) return false;
      }
      return true;
    });
  }, [enrichedProjects, categoryFilter, deptFilter, healthFilter, effectiveSearch]);

  const ITEMS_PER_PAGE = 10;
  const totalPages = Math.max(1, Math.ceil(filteredProjects.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProjects = filteredProjects.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  // KPI metrics for selected scope
  const totals = useMemo(() => {
    const approved = filteredProjects.reduce((s, x) => s + x.approvedAmount, 0);
    const allocated = filteredProjects.reduce((s, x) => s + x.allocatedAmount, 0);
    const requested = filteredProjects.reduce((s, x) => s + x.requestedAmount, 0);
    const refund = filteredProjects.reduce((s, x) => s + x.refundAmount, 0);
    const remainingByRequest = allocated - requested + refund;
    const userActual = filteredProjects.reduce((s, x) => s + x.userActual, 0);
    const spent = filteredProjects.reduce((s, x) => s + x.financePaid, 0);
    const remainingByUser = allocated - userActual;
    const encumbered = filteredProjects.reduce((s, x) => s + x.encumbered, 0);
    const available = Math.max(0, allocated - spent - encumbered);
    const overdueCount = filteredProjects.filter((x) => x.overdue).length;
    const spentPct = allocated > 0 ? (spent / allocated) * 100 : 0;
    const committedPct = allocated > 0 ? ((spent + encumbered) / allocated) * 100 : 0;
    return {
      approved,
      allocated,
      requested,
      refund,
      remainingByRequest,
      userActual,
      spent,
      remainingByUser,
      encumbered,
      available,
      overdueCount,
      spentPct,
      committedPct,
    };
  }, [filteredProjects]);

  // Comparison across 5 Strategic Categories
  const categoryComparison = useMemo(() => {
    return INITIAL_CATEGORIES.map((cat) => {
      const items = enrichedProjects.filter((x) => x.prj.category === cat.id);
      const allocated = items.reduce((s, x) => s + x.prj.allocated, 0);
      const spent = items.reduce((s, x) => s + x.prj.spent, 0);
      const encumbered = items.reduce((s, x) => s + x.encumbered, 0);
      const available = Math.max(0, allocated - spent - encumbered);
      const spentPct = allocated > 0 ? (spent / allocated) * 100 : 0;
      const encPct = allocated > 0 ? (encumbered / allocated) * 100 : 0;
      return {
        ...cat,
        count: items.length,
        allocated,
        spent,
        encumbered,
        available,
        spentPct,
        encPct,
      };
    });
  }, [enrichedProjects]);

  const officerActionRequestsCount = requests.filter(
    (r) => r.needsActionFrom === 'budget_officer' && r.currentStage !== 'erp_cleared'
  ).length;
  const pendingPOCount = commitments.filter((c) => !c.status.includes('อนุมัติ')).length;

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      if (requestStatusFilter === 'officer' && req.needsActionFrom !== 'budget_officer') return false;
      if (requestStatusFilter === 'waiting_docs' && req.statusBadge !== 'ขอเอกสารเพิ่มเติม') return false;
      if (requestStatusFilter === 'exec' && req.currentStage !== 'exec_approval') return false;
      if (requestStatusFilter === 'done' && req.currentStage !== 'erp_cleared') return false;
      if (effectiveSearch) {
        const hay = `${req.id} ${req.projectCode} ${req.projectTitle} ${req.requesterName} ${req.deptName}`.toLowerCase();
        if (!hay.includes(effectiveSearch)) return false;
      }
      return true;
    });
  }, [requests, requestStatusFilter, effectiveSearch]);

  const deptDirectory = useMemo(() => {
    return departments
      .map((dept) => {
        const deptPrjs = projects.filter((p) => p.dept.includes(`(${dept.code})`));
        const overdue = deptPrjs.filter((p, idx) => isProjectOverdue(p, idx)).length;
        const allocated = deptPrjs.reduce((s, p) => s + p.allocated, 0);
        const spent = deptPrjs.reduce((s, p) => s + p.spent, 0);
        const coord = getCoordinatorForDept(dept.code, dept.name);
        return {
          dept,
          coord,
          prjCount: deptPrjs.length,
          overdue,
          allocated,
          spent,
          remaining: Math.max(0, allocated - spent),
        };
      })
      .filter((entry) => {
        if (!contactSearch.trim()) return true;
        const q = contactSearch.toLowerCase();
        return (
          entry.dept.code.toLowerCase().includes(q) ||
          entry.dept.name.toLowerCase().includes(q) ||
          entry.coord.coordinatorName.toLowerCase().includes(q)
        );
      });
  }, [departments, projects, contactSearch]);

  const targetPace = QUARTER_TARGET_PCT[selectedQuarter];
  const paceDiff = totals.spentPct - targetPace;

  const hasActiveFilter =
    categoryFilter !== 'all' ||
    deptFilter !== 'all' ||
    healthFilter !== 'all' ||
    localSearch.trim() !== '';

  const resetFilters = () => {
    setCategoryFilter('all');
    setDeptFilter('all');
    setHealthFilter('all');
    setLocalSearch('');
    setCurrentPage(1);
  };

  const handleOpenFollowUp = (
    deptName: string,
    coordinatorName: string,
    email: string,
    projectTitle?: string
  ) => {
    setFollowUpTarget({ deptName, coordinatorName, email, projectTitle });
    setFollowUpMessage(
      projectTitle
        ? `เรียน ${coordinatorName} งานงบประมาณขอติดตามความคืบหน้าและเอกสารเบิกจ่ายโครงการ "${projectTitle}" เพื่อบันทึกเข้าระบบ CMU ERP ค่ะ`
        : `เรียน ${coordinatorName} งานงบประมาณขอติดตามสถานะการเบิกจ่ายงบประมาณของ ${deptName} ประจำ ${QUARTER_LABELS[selectedQuarter]} ค่ะ`
    );
  };

  const handleSubmitFollowUp = () => {
    if (!followUpTarget || !followUpMessage.trim()) return;
    onSendFollowUp(followUpTarget.deptName, followUpTarget.coordinatorName, followUpMessage.trim());
    setFollowUpHistory((prev) => [
      {
        id: `log-${Date.now()}`,
        dept: followUpTarget.deptName,
        target: followUpTarget.coordinatorName,
        message: followUpMessage.trim(),
        time: 'เมื่อสักครู่',
      },
      ...prev,
    ]);
    setFollowUpTarget(null);
    setFollowUpMessage('');
  };

  return (
    <div className="space-y-6">
      {/* Sticky Top Header & Navigation Strip */}
      <section className="sticky top-20 z-30 bg-[#f7f9ff]/95 backdrop-blur-md py-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 border-b border-[#ddc1b2]/40 shadow-xs space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <h1 className="text-2xl lg:text-3xl font-extrabold text-[#181c20] tracking-tight">
              ศูนย์ปฏิบัติการเจ้าหน้าที่งบประมาณ
            </h1>
            <p className="text-xs sm:text-sm text-[#564337]">
              คุมยอดคงเหลือ-ผูกพัน (PO) เปรียบเทียบแผน/จริง ตรวจคำขอรายขั้นตอน และประสานงาน 37 หน่วยงาน CAMT
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Quarter Selector */}
            <div className="inline-flex p-1 bg-[#ebeef3] rounded-xl shadow-xs text-xs font-bold overflow-x-auto max-w-full">
              {(['all', 'q1', 'q2', 'q3', 'q4'] as const).map((q) => {
                const label = q === 'all' ? 'ทุกไตรมาส' : q.toUpperCase();
                const isActive = selectedQuarter === q;
                return (
                  <button
                    key={q}
                    onClick={() => {
                      onChangeQuarter(q);
                      setCurrentPage(1);
                    }}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center whitespace-nowrap gap-1 ${
                      isActive
                        ? 'bg-white text-[#994700] font-extrabold shadow-xs'
                        : 'text-[#564337] hover:text-[#181c20]'
                    }`}
                  >
                    <span>{label}</span>
                    {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#e87722]"></span>}
                  </button>
                );
              })}
            </div>

            {onExportReport && (
              <button
                onClick={() => onExportReport(filteredProjects.map((x) => x.prj))}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#181c20] text-xs font-bold shadow-xs hover:bg-[#ebeef3] transition-colors border border-[#ddc1b2]/50 cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[17px] text-[#e87722]">download</span>
                ส่งออกรายงานคุมงบ
              </button>
            )}
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {[
            {
              id: 'control' as const,
              label: '1. คุมยอดงบ & เปรียบเทียบแผน/จริง',
              icon: 'account_balance_wallet',
              badge: `${filteredProjects.length} โครงการ`,
            },
            {
              id: 'requests' as const,
              label: '2. คิวตรวจคำขอ & ขั้นตอนติดตาม',
              icon: 'fact_check',
              badge: `${officerActionRequestsCount + pendingPOCount} รอดำเนินการ`,
              highlight: officerActionRequestsCount + pendingPOCount > 0,
            },
            {
              id: 'contacts' as const,
              label: '3. ติดต่อเจ้าหน้าที่ & ผู้ประสานงานหน่วยงาน',
              icon: 'support_agent',
              badge: `${departments.length} ส่วนงาน`,
            },
            {
              id: 'po' as const,
              label: '4. ยืนยัน PO & ตัดจ่าย ERP',
              icon: 'receipt_long',
              badge: `${commitments.filter((c) => !c.status.includes('อนุมัติ')).length} รอยืนยัน`,
              highlight: commitments.filter((c) => !c.status.includes('อนุมัติ')).length > 0,
              isNew: true,
            },
          ].map((tab) => {
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-[#e87722] text-white shadow-sm'
                    : 'bg-white text-[#564337] border border-[#ddc1b2]/40 hover:bg-[#ebeef3]'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]">{tab.icon}</span>
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    active
                      ? 'bg-white/25 text-white'
                      : tab.highlight
                        ? 'bg-[#e87722]/15 text-[#994700]'
                        : 'bg-[#ebeef3] text-[#564337]'
                  }`}
                >
                  {tab.badge}
                </span>
                {'isNew' in tab && tab.isNew && (
                  <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold ${active ? 'bg-white/30 text-white' : 'bg-amber-100 text-amber-700'}`}>
                    NEW
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== TAB 1: BUDGET CONTROL & COMPARISON ==================== */}
      {activeSubTab === 'control' && (
        <div className="space-y-6">
          {/* 4 KPI Cards with Clear Comparisons & Explicit Data Sources */}
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Card 1: Allocated vs Last Year & Central Reserve */}
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-[#ddc1b2]/40 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#79564b]">กรอบงบประมาณในมุมมองนี้</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#eef6f0] text-[#1d5031] text-[10px] font-extrabold">
                    +4.2% เทียบปี 2568
                  </span>
                </div>
                <div className="text-2xl lg:text-3xl font-black text-[#181c20] mt-2.5 tabular-nums">
                  ฿{totals.allocated.toLocaleString()}
                </div>
                <p className="text-xs text-[#564337] mt-1">
                  ครอบคลุม <strong>{filteredProjects.length}</strong> โครงการ · งบสำรองกลางคณะ{' '}
                  <strong className="text-[#994700]">฿{centralReserve.toLocaleString()}</strong>
                </p>
              </div>
              <div className="mt-4 pt-2.5 border-t border-[#ebeef3] flex items-center justify-between text-[10px] text-[#79564b]">
                <span className="flex items-center gap-1 font-semibold">
                  <span className="material-symbols-outlined text-[13px] text-[#366847]">database</span>
                  ที่มา: CMU ERP (FM Master)
                </span>
                <span>ปีงบ 2569</span>
              </div>
            </div>

            {/* Card 2: Spent + Encumbered vs Available Balance */}
            <div className="bg-[#FFF7F0] rounded-2xl p-5 shadow-xs border-2 border-[#e87722]/70 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#994700] flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px]">account_balance_wallet</span>
                    คงเหลือใช้ได้จริง (หัก PO แล้ว)
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#e87722] text-white text-[10px] font-bold">
                    Available
                  </span>
                </div>
                <div className="text-2xl lg:text-3xl font-black text-[#994700] mt-2.5 tabular-nums">
                  ฿{totals.available.toLocaleString()}
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-2 text-[11px] text-[#564337]">
                  <span>
                    จ่ายจริง: <strong className="text-[#1d5031] tabular-nums">฿{totals.spent.toLocaleString()}</strong>
                  </span>
                  <span>
                    ผูกพัน PO: <strong className="text-[#994700] tabular-nums">฿{totals.encumbered.toLocaleString()}</strong>
                  </span>
                </div>
              </div>
              <div className="mt-4 pt-2.5 border-t border-[#e87722]/25 flex items-center justify-between text-[10px] text-[#994700]">
                <span className="flex items-center gap-1 font-semibold">
                  <span className="material-symbols-outlined text-[13px]">sync_alt</span>
                  ที่มา: CMU ERP + e-Procurement
                </span>
                <span>ใช้+ผูกพัน {totals.committedPct.toFixed(1)}%</span>
              </div>
            </div>

            {/* Card 3: Pace Comparison Actual vs Quarter Target */}
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-[#ddc1b2]/40 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#79564b]">เบิกจ่ายจริง เทียบเป้าหมายงวด</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      paceDiff >= 0
                        ? 'bg-[#eef6f0] text-[#1d5031]'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {paceDiff >= 0 ? `+${paceDiff.toFixed(1)}% เกินเป้า` : `${paceDiff.toFixed(1)}% ต่ำกว่าเป้า`}
                  </span>
                </div>
                <div className="flex items-baseline gap-2 mt-2.5">
                  <span className="text-2xl lg:text-3xl font-black text-[#366847] tabular-nums">
                    {totals.spentPct.toFixed(1)}%
                  </span>
                  <span className="text-xs font-bold text-[#79564b]">/ เป้า {targetPace}%</span>
                </div>
                <div className="w-full bg-[#ebeef3] rounded-full h-2.5 overflow-hidden mt-2.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#1d5031] to-[#3fa64d] transition-all duration-300"
                    style={{ width: `${Math.min(100, totals.spentPct)}%` }}
                  />
                </div>
              </div>
              <div className="mt-4 pt-2.5 border-t border-[#ebeef3] flex items-center justify-between text-[10px] text-[#79564b]">
                <span className="flex items-center gap-1 font-semibold">
                  <span className="material-symbols-outlined text-[13px] text-[#366847]">monitoring</span>
                  ที่มา: CMU ERP Real-time
                </span>
                <span>เกณฑ์ {QUARTER_LABELS[selectedQuarter]}</span>
              </div>
            </div>

            {/* Card 4: Officer Action Queue Summary */}
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-[#ddc1b2]/40 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#79564b]">งานเร่งด่วนรอเจ้าหน้าที่งบ</span>
                  <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[10px] font-extrabold border border-red-200">
                    ต้องติดตาม
                  </span>
                </div>
                <div className="text-2xl lg:text-3xl font-black text-[#181c20] mt-2.5 tabular-nums">
                  {officerActionRequestsCount + pendingPOCount}{' '}
                  <span className="text-sm font-bold text-[#564337]">รายการ</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-2 text-[11px]">
                  <button
                    onClick={() => setActiveSubTab('requests')}
                    className="text-[#994700] font-bold hover:underline cursor-pointer"
                  >
                    คำขอ {officerActionRequestsCount} · PO {pendingPOCount} →
                  </button>
                  <span className="text-[#79564b]">• โครงการช้า {totals.overdueCount}</span>
                </div>
              </div>
              <div className="mt-4 pt-2.5 border-t border-[#ebeef3] flex items-center justify-between text-[10px] text-[#79564b]">
                <span className="flex items-center gap-1 font-semibold">
                  <span className="material-symbols-outlined text-[13px] text-[#e87722]">assignment</span>
                  ที่มา: ระบบติดตาม CAMT Navigator
                </span>
                <button
                  onClick={() => setActiveSubTab('requests')}
                  className="text-[#e87722] font-bold hover:underline cursor-pointer"
                >
                  เปิดคิวงาน
                </button>
              </div>
            </div>
          </section>

          {/* Visual Comparison: Allocated vs Spent vs PO Encumbered vs Available by Strategic Group */}
          <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-[#ddc1b2]/40 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#ebeef3]">
              <div>
                <h2 className="text-base font-extrabold text-[#181c20] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#e87722]">compare_arrows</span>
                  เปรียบเทียบกรอบงบ vs เบิกจ่ายจริง vs กันผูกพัน (PO) แยกตามกลุ่มยุทธศาสตร์
                </h2>
                <p className="text-xs text-[#564337] mt-0.5">
                  คลิกที่กลุ่มเพื่อกรองโครงการด้านล่าง · แหล่งข้อมูล: CMU ERP + CMU e-Procurement ({QUARTER_LABELS[selectedQuarter]})
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-bold flex-wrap">
                <span className="flex items-center gap-1.5 text-[#1d5031]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#366847]"></span> เบิกจ่ายจริง
                </span>
                <span className="flex items-center gap-1.5 text-[#994700]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#e87722]"></span> ผูกพันสัญญา (PO)
                </span>
                <span className="flex items-center gap-1.5 text-[#564337]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#e5e8ee]"></span> คงเหลือใช้ได้
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {categoryComparison.map((cat) => {
                const isSelected = categoryFilter === cat.id;
                return (
                  <div
                    key={cat.id}
                    onClick={() => {
                      setCategoryFilter(isSelected ? 'all' : cat.id);
                      setCurrentPage(1);
                    }}
                    className={`p-3 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#e87722] bg-[#FFF7F0]/60 ring-1 ring-[#e87722]/30'
                        : 'border-[#ebeef3] hover:border-[#ddc1b2] bg-[#f7f9ff]/60'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#ffdbc8] text-[#743400] text-[10px] font-extrabold">
                          {cat.code}
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-[#181c20]">{cat.title}</span>
                        <span className="text-[11px] text-[#79564b]">({cat.count} โครงการ)</span>
                      </div>
                      <div className="flex items-center gap-4 text-[11px] tabular-nums flex-wrap">
                        <span className="text-[#564337]">
                          กรอบ: <strong className="text-[#181c20]">฿{cat.allocated.toLocaleString()}</strong>
                        </span>
                        <span className="text-[#1d5031]">
                          จ่ายจริง: <strong>฿{cat.spent.toLocaleString()}</strong> ({cat.spentPct.toFixed(0)}%)
                        </span>
                        <span className="text-[#994700]">
                          PO: <strong>฿{cat.encumbered.toLocaleString()}</strong>
                        </span>
                        <span className="text-[#181c20] font-extrabold">
                          เหลือสุทธิ: ฿{cat.available.toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-3 rounded-full bg-[#e5e8ee] overflow-hidden flex">
                      <div
                        className="h-full bg-[#366847] transition-all duration-300"
                        style={{ width: `${Math.min(100, cat.spentPct)}%` }}
                      />
                      <div
                        className="h-full bg-[#e87722] transition-all duration-300"
                        style={{ width: `${Math.min(100 - cat.spentPct, cat.encPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Smart Filter Bar + Project Budget Control Table */}
          <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-[#ddc1b2]/40 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[#ebeef3]">
              <div>
                <h2 className="text-base font-extrabold text-[#181c20] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#e87722]">table_view</span>
                  บัญชีคุมงบประมาณรายโครงการ ({filteredProjects.length} โครงการ)
                </h2>
                <p className="text-xs text-[#564337] mt-0.5">
                  กรองตามหน่วยงาน รหัส 3D สถานะการเบิกจ่าย และสั่งดำเนินการได้ทันที
                </p>
              </div>
              {hasActiveFilter && (
                <button
                  onClick={resetFilters}
                  className="self-start lg:self-auto px-3 py-1.5 rounded-lg bg-[#fff3e6] text-[#994700] text-xs font-bold hover:bg-[#ffdbc8] transition-colors cursor-pointer flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[15px]">filter_alt_off</span>
                  ล้างตัวกรองทั้งหมด
                </button>
              )}
            </div>

            {/* Filter Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#f7f9ff] p-3.5 rounded-xl border border-[#ddc1b2]/30">
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#79564b] text-[18px]">
                  search
                </span>
                <input
                  type="text"
                  value={localSearch}
                  onChange={(e) => {
                    setLocalSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="รหัสโครงการ, ชื่อ, รหัส 3D..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-white border border-[#ddc1b2]/50 text-xs text-[#181c20] focus:outline-none focus:border-[#e87722]"
                />
              </div>

              <select
                value={deptFilter}
                onChange={(e) => {
                  setDeptFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-lg bg-white border border-[#ddc1b2]/50 text-xs font-semibold text-[#181c20] focus:outline-none focus:border-[#e87722]"
              >
                <option value="all">ทุกหน่วยงาน / หลักสูตร ({departments.length})</option>
                {departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code} - {d.name}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-lg bg-white border border-[#ddc1b2]/50 text-xs font-semibold text-[#181c20] focus:outline-none focus:border-[#e87722]"
              >
                <option value="all">ทุกกลุ่มยุทธศาสตร์ (SO-1 ถึง SO-5)</option>
                {INITIAL_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}: {c.title}
                  </option>
                ))}
              </select>

              <select
                value={healthFilter}
                onChange={(e) => {
                  setHealthFilter(e.target.value as BudgetHealthFilter);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-lg bg-white border border-[#ddc1b2]/50 text-xs font-semibold text-[#181c20] focus:outline-none focus:border-[#e87722]"
              >
                <option value="all">สถานะคุมงบ: ทั้งหมด</option>
                <option value="overdue">เบิกจ่ายล่าช้า / ต้องทักติดตาม</option>
                <option value="high_remaining">มีเงินคงเหลือสูง (&ge; 80,000 บ.)</option>
                <option value="near_limit">ใกล้เต็มวงเงิน (&ge; 85%)</option>
                <option value="closed">ปิดโครงการแล้ว</option>
              </select>
            </div>

            {/* 7-Column Executive Presentation Summary Strip for P' Nammon */}
            <div className="bg-[#FFF7F0]/70 rounded-xl p-4 border border-[#e87722]/30 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#e87722] text-[18px]">summarize</span>
                  <span className="text-xs sm:text-sm font-extrabold text-[#181c20]">
                    สรุปยอดรวม 7 ช่องสำหรับพี่น้ำมนต์เสนอฝ่ายบริหาร ({filteredProjects.length} โครงการ)
                  </span>
                </div>
                <span className="text-[10px] font-bold text-[#994700] bg-white px-2.5 py-0.5 rounded-full border border-[#e87722]/30">
                  รวมเงินคืน (Refund) ฿{totals.refund.toLocaleString()} • ที่มา: CMU ERP (การเงิน) + ข้อมูล User
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5 text-xs">
                {[
                  {
                    title: '1. เงินที่ได้รับอนุมัติ',
                    sub: 'กรอบอนุมัติตามแผน',
                    value: totals.approved,
                    color: 'text-[#564337]',
                    bg: 'bg-white border-[#ddc1b2]/40',
                    keyBadge: null,
                  },
                  {
                    title: '2. เงินที่ได้จัดสรร',
                    sub: 'ยอดจัดสรรเข้าโครงการ',
                    value: totals.allocated,
                    color: 'text-[#181c20]',
                    bg: 'bg-white border-[#ddc1b2]/40',
                    keyBadge: null,
                  },
                  {
                    title: '3. จำนวนที่ขอ',
                    sub: 'ยอดขออนุมัติใช้/เบิก',
                    value: totals.requested,
                    color: 'text-[#564337]',
                    bg: 'bg-white border-[#ddc1b2]/40',
                    keyBadge: null,
                  },
                  {
                    title: '4. คงเหลือ',
                    sub: '(จัดสรร - ที่ขอ + เงินคืน)',
                    value: totals.remainingByRequest,
                    color: 'text-[#994700]',
                    bg: 'bg-[#FFF7F0] border-2 border-[#e87722]/70 shadow-2xs',
                    keyBadge: 'ยอดเสนอ',
                  },
                  {
                    title: '5. ใช้จริง (จาก User)',
                    sub: 'รายงานโดยเจ้าของโครงการ',
                    value: totals.userActual,
                    color: 'text-[#564337]',
                    bg: 'bg-white border-[#ddc1b2]/40',
                    keyBadge: null,
                  },
                  {
                    title: '6. จ่ายจริง (จากการเงิน)',
                    sub: 'โอนจ่ายใน CMU ERP',
                    value: totals.spent,
                    color: 'text-[#1d5031]',
                    bg: 'bg-[#eef6f0]/60 border border-[#366847]/40',
                    keyBadge: 'ERP จริง',
                  },
                  {
                    title: '7. คงเหลือ',
                    sub: '(จัดสรร - ใช้จริง User)',
                    value: totals.remainingByUser,
                    color: 'text-[#994700]',
                    bg: 'bg-[#FFF7F0] border-2 border-[#e87722]/70 shadow-2xs',
                    keyBadge: 'คงเหลือจริง',
                  },
                ].map((col) => (
                  <div
                    key={col.title}
                    className={`rounded-xl p-2.5 border ${col.bg} flex flex-col justify-between`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1">
                        <div className="text-[11px] font-extrabold text-[#181c20] leading-tight">
                          {col.title}
                        </div>
                        {col.keyBadge && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold shrink-0 ${
                              col.keyBadge === 'ERP จริง'
                                ? 'bg-[#366847] text-white'
                                : 'bg-[#e87722] text-white'
                            }`}
                          >
                            {col.keyBadge}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#79564b] mt-0.5 leading-tight">{col.sub}</div>
                    </div>
                    <div className={`text-sm sm:text-base font-black tabular-nums mt-2 ${col.color}`}>
                      ฿{col.value.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1220px]">
                <thead>
                  <tr className="border-b border-[#e5e8ee] text-[11px] font-extrabold text-[#564337] bg-[#f7f9ff]">
                    <th className="py-3 px-2.5">รหัส / โครงการ / หน่วยงาน</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">เงินที่ได้รับอนุมัติ</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">เงินที่ได้จัดสรร</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">จำนวนที่ขอ</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap text-[#994700] bg-[#FFF7F0]">
                      คงเหลือ
                      <div className="text-[9px] font-semibold text-[#994700]/80">(จัดสรร-ที่ขอ+เงินคืน)</div>
                    </th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">
                      ใช้จริง
                      <div className="text-[9px] font-semibold text-[#79564b]">(จาก User)</div>
                    </th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap text-[#1d5031] bg-[#eef6f0]/50">
                      จ่ายจริง
                      <div className="text-[9px] font-semibold text-[#1d5031]/80">(จากการเงิน)</div>
                    </th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap text-[#994700] bg-[#FFF7F0]">
                      คงเหลือ
                      <div className="text-[9px] font-semibold text-[#994700]/80">(จัดสรร - ใช้จริง User)</div>
                    </th>
                    <th className="py-3 px-2.5">สถานะ</th>
                    <th className="py-3 px-2.5 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebeef3] text-xs">
                  {paginatedProjects.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-10 text-center text-[#79564b]">
                        ไม่พบโครงการที่ตรงกับเงื่อนไขการกรอง
                      </td>
                    </tr>
                  ) : (
                    paginatedProjects.map(
                      ({
                        prj,
                        isClosed,
                        overdue,
                        approvedAmount,
                        allocatedAmount,
                        requestedAmount,
                        refundAmount,
                        remainingByRequest,
                        userActual,
                        financePaid,
                        remainingByUser,
                      }) => {
                        const deptCodeMatch = prj.dept.match(/\(([^)]+)\)/);
                        const deptCode = deptCodeMatch ? deptCodeMatch[1] : 'CAMT';
                        const coord = getCoordinatorForDept(deptCode, prj.dept);
                        return (
                          <tr key={prj.id} className="hover:bg-[#FFF7F0]/30 transition-colors">
                            <td className="py-3.5 px-2.5 max-w-[270px]">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#ffdbc8] text-[#743400]">
                                  {prj.code}
                                </span>
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#ebeef3] text-[#564337] uppercase">
                                  {prj.quarter}
                                </span>
                              </div>
                              <p className="font-bold text-[#181c20] mt-1 line-clamp-1" title={prj.title}>
                                {prj.title}
                              </p>
                              <p className="text-[10px] text-[#79564b] mt-0.5 line-clamp-1">
                                {prj.dept} · {prj.head}
                              </p>
                            </td>
                            <td className="py-3.5 px-2.5 text-right font-medium tabular-nums text-[#564337]">
                              ฿{approvedAmount.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-2.5 text-right font-semibold tabular-nums text-[#181c20]">
                              ฿{allocatedAmount.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-2.5 text-right font-medium tabular-nums text-[#564337]">
                              ฿{requestedAmount.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-2.5 text-right font-black tabular-nums text-[#994700] bg-[#FFF7F0]/50">
                              ฿{remainingByRequest.toLocaleString()}
                              {refundAmount > 0 && (
                                <div className="text-[9px] font-semibold text-[#366847]">
                                  +คืน ฿{refundAmount.toLocaleString()}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-2.5 text-right font-medium tabular-nums text-[#564337]">
                              ฿{userActual.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-2.5 text-right font-extrabold tabular-nums text-[#1d5031] bg-[#eef6f0]/30">
                              ฿{financePaid.toLocaleString()}
                              <div className="text-[10px] font-normal text-[#79564b]">
                                {prj.completionPct}%
                              </div>
                            </td>
                            <td className="py-3.5 px-2.5 text-right font-black tabular-nums text-[#994700] bg-[#FFF7F0]/50">
                              ฿{remainingByUser.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-2.5">
                              {isClosed ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#eef6f0] text-[#1d5031] text-[10px] font-bold border border-[#366847]/30 whitespace-nowrap">
                                  ปิดแล้ว
                                </span>
                              ) : overdue ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[10px] font-bold border border-red-200 whitespace-nowrap">
                                  ช้ากว่าแผน
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 text-[10px] font-bold border border-sky-200 whitespace-nowrap">
                                  ตามแผน
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-2.5 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  onClick={() => onOpenProjectModal(prj)}
                                  className="px-2 py-1 rounded-lg bg-[#ebeef3] hover:bg-[#e0e3e8] text-[#181c20] text-[10px] font-bold cursor-pointer"
                                >
                                  ดู
                                </button>
                                <button
                                  onClick={() =>
                                    handleOpenFollowUp(prj.dept, coord.coordinatorName, coord.email, prj.title)
                                  }
                                  className="px-2 py-1 rounded-lg bg-[#fff3e6] hover:bg-[#ffdbc8] text-[#994700] text-[10px] font-bold cursor-pointer"
                                  data-tooltip="ส่งบันทึกติดตามไปยังผู้รับผิดชอบ"
                                >
                                  ติดตาม
                                </button>
                                <button
                                  onClick={() => onOpenReduceModal(prj)}
                                  disabled={isClosed || prj.allocated <= prj.spent}
                                  className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                                    isClosed || prj.allocated <= prj.spent
                                      ? 'opacity-40 border-slate-300 text-slate-400 cursor-not-allowed'
                                      : 'border-[#e87722] text-[#e87722] hover:bg-[#ffdbc8]/30'
                                  }`}
                                >
                                  ลดงบ
                                </button>
                                {!isClosed && (
                                  <button
                                    onClick={() => onOpenCloseModal(prj)}
                                    className="px-2 py-1 rounded-lg bg-[#366847] hover:bg-[#1d5031] text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    ปิดงบ
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      }
                    )
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-3 border-t border-[#ebeef3] text-xs text-[#564337]">
                <span>
                  แสดง {(safePage - 1) * ITEMS_PER_PAGE + 1} -{' '}
                  {Math.min(safePage * ITEMS_PER_PAGE, filteredProjects.length)} จาก {filteredProjects.length} โครงการ
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-[#ddc1b2]/50 bg-white disabled:opacity-40 cursor-pointer font-bold"
                  >
                    ก่อนหน้า
                  </button>
                  <span className="px-2 font-bold text-[#181c20]">
                    หน้า {safePage} / {totalPages}
                  </span>
                  <button
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg border border-[#ddc1b2]/50 bg-white disabled:opacity-40 cursor-pointer font-bold"
                  >
                    ถัดไป
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 2: REQUEST QUEUE & STAGE TRACKER ==================== */}
      {activeSubTab === 'requests' && (
        <div className="space-y-6">
          {/* Request Queue Card */}
          <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-[#ddc1b2]/40 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[#ebeef3]">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#181c20] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#e87722]">fact_check</span>
                  คิวตรวจสอบคำขอจากเจ้าของโครงการ ({filteredRequests.length} รายการ)
                </h2>
                <p className="text-xs text-[#564337] mt-0.5">
                  ติดตาม 5 ขั้นตอนตั้งแต่ส่งเรื่อง → ทีมพี่น้ำมนตรวจงบ → พัสดุ/บัญชี → ผู้บริหารอนุมัติ → บันทึก CMU ERP
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: `ทั้งหมด (${requests.length})` },
                  { id: 'officer', label: `รอเจ้าหน้าที่งบตรวจ (${officerActionRequestsCount})` },
                  {
                    id: 'waiting_docs',
                    label: `ขอเอกสารเพิ่ม (${requests.filter((r) => r.statusBadge === 'ขอเอกสารเพิ่มเติม').length})`,
                  },
                  {
                    id: 'exec',
                    label: `รอผู้บริหาร (${requests.filter((r) => r.currentStage === 'exec_approval').length})`,
                  },
                  {
                    id: 'done',
                    label: `เข้า ERP แล้ว (${requests.filter((r) => r.currentStage === 'erp_cleared').length})`,
                  },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    onClick={() => setRequestStatusFilter(chip.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      requestStatusFilter === chip.id
                        ? 'bg-[#e87722] text-white'
                        : 'bg-[#f1f4f9] text-[#564337] hover:bg-[#ebeef3]'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {filteredRequests.map((req) => {
                const currentStageMeta = WORKFLOW_STAGES.find((s) => s.id === req.currentStage);
                const canOfficerApprove =
                  req.currentStage === 'budget_review' || req.currentStage === 'procurement_check';
                const canFinalizeERP = req.currentStage === 'exec_approval';

                return (
                  <div
                    key={req.id}
                    className="rounded-2xl border border-[#ddc1b2]/50 bg-[#f7f9ff]/60 p-4 sm:p-5 space-y-4"
                  >
                    {/* Header row */}
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-extrabold text-[#181c20] bg-white px-2.5 py-0.5 rounded-lg border border-[#ddc1b2]/40">
                            {req.id}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${REQUEST_STATUS_STYLES[req.statusBadge]}`}
                          >
                            {req.statusBadge}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#ffdbc8] text-[#743400] text-[11px] font-bold">
                            {req.projectCode}
                          </span>
                          {req.daysPending > 0 && req.currentStage !== 'erp_cleared' && (
                            <span className="text-[11px] font-bold text-[#994700] flex items-center gap-1">
                              <span className="material-symbols-outlined text-[14px]">timer</span>
                              รอขั้นนี้ {req.daysPending} วัน
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm sm:text-base font-extrabold text-[#181c20]">
                          {req.requestType} — {req.projectTitle}
                        </h3>
                        <p className="text-xs text-[#564337]">{req.reason}</p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#79564b] pt-0.5">
                          <span>
                            เจ้าของเรื่อง: <strong className="text-[#181c20]">{req.requesterName}</strong> ({req.requesterContact})
                          </span>
                          <span>
                            ที่มา: <strong className="text-[#366847]">{req.sourceSystem}</strong>
                          </span>
                          {req.fund3D && <span>รหัส 3D: {req.fund3D}</span>}
                        </div>
                      </div>

                      <div className="text-left lg:text-right shrink-0">
                        <div className="text-xs text-[#79564b]">วงเงินคำขอ</div>
                        <div className="text-xl font-black text-[#181c20] tabular-nums">
                          {req.amount > 0 ? `฿${req.amount.toLocaleString()}` : 'ไม่เพิ่มวงเงิน'}
                        </div>
                        <div className="text-[11px] text-[#564337] mt-1">
                          อยู่กับ:{' '}
                          <strong className="text-[#994700]">{currentStageMeta?.ownerLabel}</strong>
                        </div>
                      </div>
                    </div>

                    {/* 5-Stage Visual Pipeline */}
                    <div className="bg-white rounded-xl p-3.5 border border-[#ddc1b2]/30">
                      <WorkflowPipeline
                        currentStage={req.currentStage}
                        statusBadge={req.statusBadge}
                      />
                    </div>

                    {/* Officer Note + Action Buttons */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <div className="text-xs text-[#564337] flex items-start gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-[#e87722] mt-0.5">
                          sticky_note_2
                        </span>
                        <span>
                          <strong>บันทึกงานงบฯ:</strong> {req.officerNote || 'ยังไม่มีบันทึกเพิ่มเติม'} ·{' '}
                          <span className="text-[#79564b]">อัปเดต {req.updatedAt}</span>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {canOfficerApprove && (
                          <>
                            <button
                              onClick={() => {
                                setEditingNoteId(req.id);
                                setNoteDraft(req.officerNote || '');
                              }}
                              className="px-3 py-1.5 rounded-xl border border-amber-400 bg-amber-50 text-amber-900 text-xs font-bold hover:bg-amber-100 cursor-pointer flex items-center gap-1"
                            >
                              <span className="material-symbols-outlined text-[15px]">edit_note</span>
                              ขอเอกสารเพิ่ม
                            </button>
                            <button
                              onClick={() =>
                                onUpdateRequest(
                                  req.id,
                                  {
                                    currentStage: 'exec_approval',
                                    statusBadge: 'ส่งต่อผู้บริหารอนุมัติ',
                                    needsActionFrom: 'executive',
                                    daysPending: 0,
                                    updatedAt: 'เมื่อสักครู่',
                                    officerNote: 'เจ้าหน้าที่งบ (ทีมพี่น้ำมน) ตรวจเช็กยอดและรหัส 3D เรียบร้อย ส่งต่อคณบดีลงนาม',
                                  },
                                  'ส่งต่อผู้บริหารอนุมัติแล้ว',
                                  `${req.id} ผ่านการตรวจสอบงบประมาณและส่งต่อไปยังบทบาทผู้บริหารแล้ว`
                                )
                              }
                              className="px-3.5 py-1.5 rounded-xl bg-[#366847] hover:bg-[#1d5031] text-white text-xs font-bold cursor-pointer flex items-center gap-1 shadow-xs"
                            >
                              <span className="material-symbols-outlined text-[15px]">send</span>
                              ตรวจผ่าน → ส่งผู้บริหาร
                            </button>
                          </>
                        )}

                        {canFinalizeERP && (
                          <button
                            onClick={() =>
                              onUpdateRequest(
                                req.id,
                                {
                                  currentStage: 'erp_cleared',
                                  statusBadge: 'บันทึก CMU ERP สำเร็จ',
                                  needsActionFrom: 'project_owner',
                                  daysPending: 0,
                                  updatedAt: 'เมื่อสักครู่',
                                  officerNote: 'ผู้บริหารอนุมัติแล้ว และบันทึกตัดยอดเข้าระบบ CMU ERP เรียบร้อย',
                                },
                                'บันทึกเข้า CMU ERP สำเร็จ',
                                `${req.id} ปิดขั้นตอนเรียบร้อย และอัปเดตสถานะไปยังเจ้าของโครงการแล้ว`
                              )
                            }
                            className="px-3.5 py-1.5 rounded-xl bg-[#e87722] hover:bg-[#994700] text-white text-xs font-bold cursor-pointer flex items-center gap-1 shadow-xs"
                          >
                            <span className="material-symbols-outlined text-[15px]">verified</span>
                            บันทึกเข้า CMU ERP
                          </button>
                        )}

                        <button
                          onClick={() =>
                            handleOpenFollowUp(
                              req.deptName,
                              req.requesterName,
                              req.requesterContact,
                              req.projectTitle
                            )
                          }
                          className="px-3 py-1.5 rounded-xl bg-white border border-[#ddc1b2]/60 text-[#564337] hover:bg-[#ebeef3] text-xs font-bold cursor-pointer flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-[15px] text-[#e87722]">mail</span>
                          ทักเจ้าของโครงการ
                        </button>
                      </div>
                    </div>

                    {/* Inline Request More Docs Form */}
                    {editingNoteId === req.id && (
                      <div className="bg-white rounded-xl p-3.5 border border-amber-300 space-y-2.5">
                        <label className="block text-xs font-bold text-amber-900">
                          ระบุเอกสารหรือข้อมูลที่ขอเพิ่มเติมจาก {req.requesterName}:
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            placeholder="เช่น ขอแนบใบเสนอราคา 3 ราย และรายละเอียดประมาณการรายหัว..."
                            className="flex-1 px-3 py-2 rounded-lg border border-amber-200 text-xs focus:outline-none focus:border-[#e87722]"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => setEditingNoteId(null)}
                              className="px-3 py-2 rounded-lg text-xs font-bold text-[#564337] hover:bg-[#ebeef3] cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                            <button
                              onClick={() => {
                                onUpdateRequest(
                                  req.id,
                                  {
                                    statusBadge: 'ขอเอกสารเพิ่มเติม',
                                    needsActionFrom: 'project_owner',
                                    updatedAt: 'เมื่อสักครู่',
                                    officerNote:
                                      noteDraft.trim() || 'กรุณาแนบเอกสารประกอบการพิจารณาเพิ่มเติม',
                                  },
                                  'แจ้งขอเอกสารเพิ่มเติมแล้ว',
                                  `ส่งคำขอเอกสารเพิ่มเติมสำหรับ ${req.id} ไปยัง ${req.requesterName}`
                                );
                                setEditingNoteId(null);
                              }}
                              className="px-3.5 py-2 rounded-lg bg-[#e87722] text-white text-xs font-bold cursor-pointer"
                            >
                              ส่งกลับเจ้าของโครงการ
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* PO / Commitment Clearance Queue synced with Disbursement */}
          <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-[#ddc1b2]/40 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#ebeef3]">
              <div>
                <h2 className="text-base font-extrabold text-[#181c20] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#e87722]">receipt_long</span>
                  รายการใบสั่งซื้อ (PO) รอตรวจรับและเคลียร์ยอดเบิกจ่าย
                </h2>
                <p className="text-xs text-[#564337] mt-0.5">
                  แหล่งข้อมูล: CMU e-Procurement · ซิงก์สถานะร่วมกับหน้าติดตามการเบิกจ่าย
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#fff3e6] text-[#994700] text-xs font-extrabold">
                ค้างเคลียร์ {pendingPOCount} รายการ
              </span>
            </div>

            <div className="divide-y divide-[#ebeef3]">
              {commitments.map((po) => {
                const cleared = po.status.includes('อนุมัติ');
                return (
                  <div
                    key={po.no}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-[#181c20] bg-[#ebeef3] px-2 py-0.5 rounded">
                          {po.no}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            cleared
                              ? 'bg-[#eef6f0] text-[#1d5031]'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {po.status}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#181c20] mt-1">{po.title}</p>
                      <p className="text-xs text-[#79564b]">ผู้ขาย/คู่สัญญา: {po.vendor}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-base font-black text-[#181c20] tabular-nums">{po.amt}</span>
                      <button
                        disabled={cleared}
                        onClick={() => onApprovePO(po.no)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                          cleared
                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            : 'bg-[#366847] hover:bg-[#1d5031] text-white cursor-pointer'
                        }`}
                      >
                        {cleared ? 'เคลียร์ ERP แล้ว' : 'ตรวจรับ & เคลียร์ PO'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 3: CONTACTS (TEAM NAMMON & DEPARTMENTS) ==================== */}
      {activeSubTab === 'contacts' && (
        <div className="space-y-6">
          {/* Team P' Nammon Support Cards */}
          <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-[#ddc1b2]/40 space-y-4">
            <div className="pb-3 border-b border-[#ebeef3]">
              <h2 className="text-base sm:text-lg font-extrabold text-[#181c20] flex items-center gap-2">
                <span className="material-symbols-outlined text-[#e87722]">support_agent</span>
                ช่องทางติดต่อเจ้าหน้าที่ · งานการเงิน พัสดุ และงบประมาณ CAMT
              </h2>
              <p className="text-xs text-[#564337] mt-0.5">
                ศูนย์ประสานงานกลางสำหรับผู้บริหาร เจ้าหน้าที่งบ และเจ้าของโครงการทุกหลักสูตร/หน่วยงาน
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {BUDGET_TEAM_CONTACTS.map((member) => (
                <div
                  key={member.id}
                  className={`rounded-2xl p-4 border flex flex-col justify-between space-y-3 ${
                    member.isLead
                      ? 'bg-[#FFF7F0] border-2 border-[#e87722]/70'
                      : 'bg-[#f7f9ff] border-[#ddc1b2]/40'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#994700] bg-white px-2.5 py-0.5 rounded-full border border-[#e87722]/30">
                        {member.role}
                      </span>
                      <span className="text-[10px] font-bold text-[#1d5031] bg-[#eef6f0] px-2 py-0.5 rounded-full">
                        {member.sla}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-[#181c20]">{member.name}</h3>
                    <p className="text-xs text-[#564337] leading-relaxed">{member.scope}</p>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[#ddc1b2]/30 text-xs text-[#181c20]">
                    <p className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[15px] text-[#e87722]">call</span>
                      <strong>{member.phone}</strong>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[15px] text-[#e87722]">mail</span>
                      <a href={`mailto:${member.email}`} className="hover:underline font-semibold">
                        {member.email}
                      </a>
                    </p>
                    <p className="flex items-center gap-1.5 text-[11px] text-[#564337]">
                      <span className="material-symbols-outlined text-[15px] text-[#366847]">forum</span>
                      {member.channel}
                    </p>
                    <p className="flex items-center gap-1.5 text-[11px] text-[#79564b]">
                      <span className="material-symbols-outlined text-[15px]">location_on</span>
                      {member.office}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Department Coordinator Directory + Follow-up Log */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <section className="xl:col-span-2 bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-[#ddc1b2]/40 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#ebeef3]">
                <div>
                  <h2 className="text-base font-extrabold text-[#181c20] flex items-center gap-2">
                    <span className="material-symbols-outlined text-[#e87722]">groups</span>
                    ทำเนียบผู้ประสานงาน 37 หน่วยงาน CAMT
                  </h2>
                  <p className="text-xs text-[#564337] mt-0.5">
                    ติดต่อสอบถามหรือส่งบันทึกเร่งรัดเบิกจ่ายถึงผู้ประสานงานแต่ละส่วนงานได้โดยตรง
                  </p>
                </div>
                <input
                  type="text"
                  value={contactSearch}
                  onChange={(e) => setContactSearch(e.target.value)}
                  placeholder="ค้นหาชื่อหน่วยงาน หรือผู้ประสานงาน..."
                  className="px-3 py-2 rounded-xl border border-[#ddc1b2]/50 text-xs w-full sm:w-64 focus:outline-none focus:border-[#e87722]"
                />
              </div>

              <div className="divide-y divide-[#ebeef3] max-h-[520px] overflow-y-auto pr-1">
                {deptDirectory.map(({ dept, coord, prjCount, overdue, remaining }) => (
                  <div
                    key={dept.code}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#ffdbc8] text-[#743400]">
                          {dept.code}
                        </span>
                        <span className="text-sm font-bold text-[#181c20]">{dept.name}</span>
                        {overdue > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[10px] font-bold border border-red-200">
                            ค้างติดตาม {overdue} โครงการ
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#564337]">
                        ผู้ประสานงาน: <strong>{coord.coordinatorName}</strong> · {coord.email} · ภายใน {coord.ext}
                      </p>
                      <p className="text-[11px] text-[#79564b]">
                        {prjCount} โครงการ · คงเหลือรวม ฿{remaining.toLocaleString()} · ติดต่อล่าสุด {coord.lastContacted}
                      </p>
                    </div>

                    <button
                      onClick={() => handleOpenFollowUp(dept.name, coord.coordinatorName, coord.email)}
                      className="self-start sm:self-center px-3 py-1.5 rounded-xl bg-[#fff3e6] hover:bg-[#ffdbc8] text-[#994700] text-xs font-bold cursor-pointer flex items-center gap-1 shrink-0"
                    >
                      <span className="material-symbols-outlined text-[15px]">send</span>
                      ส่งบันทึกติดตาม
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Follow-up Activity Log */}
            <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-[#ddc1b2]/40 space-y-4">
              <div className="pb-3 border-b border-[#ebeef3]">
                <h2 className="text-base font-extrabold text-[#181c20] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#366847]">history</span>
                  ประวัติการติดตามประสานงานล่าสุด
                </h2>
                <p className="text-xs text-[#564337] mt-0.5">บันทึกข้อความที่ส่งถึงหน่วยงานและเจ้าของโครงการ</p>
              </div>
              <div className="space-y-3">
                {followUpHistory.map((item) => (
                  <div key={item.id} className="p-3 rounded-xl bg-[#f7f9ff] border border-[#ddc1b2]/30 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <strong className="text-[#994700]">{item.target}</strong>
                      <span className="text-[#79564b]">{item.time}</span>
                    </div>
                    <p className="text-[11px] font-semibold text-[#564337]">{item.dept}</p>
                    <p className="text-xs text-[#181c20] leading-relaxed">{item.message}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Quick Follow-Up Modal */}
      {followUpTarget && (
        <div className="fixed inset-0 z-[80] bg-[#181c20]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#ddc1b2]/40 overflow-hidden">
            <div className="px-6 py-4 border-b border-[#ebeef3] flex items-center justify-between bg-[#FFF7F0]">
              <div>
                <h3 className="text-base font-extrabold text-[#181c20]">ส่งบันทึกติดตามงานงบประมาณ</h3>
                <p className="text-xs text-[#564337]">
                  ถึง: <strong>{followUpTarget.coordinatorName}</strong> ({followUpTarget.email})
                </p>
              </div>
              <button
                onClick={() => setFollowUpTarget(null)}
                className="w-8 h-8 rounded-lg hover:bg-white flex items-center justify-center text-[#564337] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-6 space-y-3">
              <p className="text-xs font-bold text-[#79564b]">หน่วยงาน: {followUpTarget.deptName}</p>
              <textarea
                rows={4}
                value={followUpMessage}
                onChange={(e) => setFollowUpMessage(e.target.value)}
                className="w-full rounded-xl border border-[#ddc1b2]/60 p-3 text-xs text-[#181c20] focus:outline-none focus:border-[#e87722]"
              />
            </div>
            <div className="px-6 py-4 border-t border-[#ebeef3] flex justify-end gap-2 bg-[#f7f9ff]">
              <button
                onClick={() => setFollowUpTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#564337] hover:bg-[#ebeef3] cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                disabled={!followUpMessage.trim()}
                onClick={handleSubmitFollowUp}
                className="px-4 py-2 rounded-xl bg-[#e87722] hover:bg-[#994700] text-white text-xs font-bold cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">send</span>
                ส่งบันทึกติดตาม
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: PO CONFIRMATION & ERP POSTING ==================== */}
      {activeSubTab === 'po' && (
        <div className="space-y-6">
          {/* Notice Banner */}
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200">
            <span className="material-symbols-outlined text-amber-500 mt-0.5">construction</span>
            <div>
              <p className="text-sm font-bold text-amber-800">ฟีเจอร์อยู่ระหว่างพัฒนา (Sprint 1)</p>
              <p className="text-xs text-amber-700 mt-0.5">
                ในระบบจริงจะผูกกับ CMU ERP โดยตรง — ปัจจุบันการตัดจ่าย PO ต้องทำในระบบพัสดุแยกต่างหาก
              </p>
            </div>
          </div>

          {/* Summary KPIs */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { label: 'รายการ PO รอยืนยันตัดจ่าย', value: commitments.filter((c) => !c.status.includes('อนุมัติ')).length.toString(), icon: 'pending_actions', color: 'text-[#994700]', bg: 'bg-[#FFF7F0] border-[#e87722]' },
              { label: 'รายการ PO ตัดจ่ายแล้ว (ERP)', value: commitments.filter((c) => c.status.includes('อนุมัติ')).length.toString(), icon: 'check_circle', color: 'text-[#366847]', bg: 'bg-[#eef6f0] border-[#366847]/30' },
              { label: 'มูลค่า PO คงค้างรวม', value: `฿${commitments.filter((c) => !c.status.includes('อนุมัติ')).reduce((s, c) => s + c.amount, 0).toLocaleString()}`, icon: 'account_balance', color: 'text-[#181c20]', bg: 'bg-white border-[#ddc1b2]/40' },
            ].map((kpi) => (
              <div key={kpi.label} className={`rounded-2xl p-5 shadow-xs border-2 flex items-center gap-4 ${kpi.bg}`}>
                <span className={`material-symbols-outlined text-[32px] ${kpi.color}`}>{kpi.icon}</span>
                <div>
                  <div className={`text-2xl font-black ${kpi.color}`}>{kpi.value}</div>
                  <div className="text-xs font-semibold text-[#564337] mt-0.5">{kpi.label}</div>
                </div>
              </div>
            ))}
          </section>

          {/* PO List */}
          <section className="bg-white rounded-2xl shadow-xs border border-[#ddc1b2]/30 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#181c20] flex items-center gap-2">
                <span className="material-symbols-outlined text-[#e87722]">receipt_long</span>
                รายการผูกพัน PO รอพัสดุตรวจรับและยืนยันตัดจ่าย
              </h3>
              <span className="text-xs text-[#79564b]">แหล่งข้อมูล: CMU e-Procurement (Mock)</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#f7f9ff] rounded-xl">
                    <th className="text-left p-3 font-bold text-[#564337] rounded-l-xl">เลข PO</th>
                    <th className="text-left p-3 font-bold text-[#564337]">โครงการ</th>
                    <th className="text-left p-3 font-bold text-[#564337]">ผู้ขาย</th>
                    <th className="text-right p-3 font-bold text-[#564337]">มูลค่า (บาท)</th>
                    <th className="text-center p-3 font-bold text-[#564337]">สถานะ</th>
                    <th className="text-center p-3 font-bold text-[#564337] rounded-r-xl">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebeef3]">
                  {commitments.map((c) => {
                    const isApproved = c.status.includes('อนุมัติ');
                    return (
                      <tr key={c.id} className={`hover:bg-[#f7f9ff] ${isApproved ? 'opacity-60' : ''}`}>
                        <td className="p-3 font-mono font-bold text-[#e87722]">{c.poNumber}</td>
                        <td className="p-3">
                          <div className="font-semibold text-[#181c20] max-w-[200px] truncate">{c.projectTitle}</div>
                          <div className="text-[10px] text-[#79564b]">{c.projectCode}</div>
                        </td>
                        <td className="p-3 text-[#564337]">{c.vendor}</td>
                        <td className="p-3 text-right font-bold tabular-nums text-[#181c20]">
                          {c.amount.toLocaleString()}
                        </td>
                        <td className="p-3 text-center">
                          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold ${isApproved ? 'bg-[#eef6f0] text-[#1d5031]' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                            <span className="material-symbols-outlined text-[11px]">{isApproved ? 'check_circle' : 'pending'}</span>
                            {c.status}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          {!isApproved ? (
                            <button
                              onClick={() => onApprovePO(c.poNumber)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#366847] text-white text-[11px] font-bold hover:bg-[#1d5031] cursor-pointer transition-colors"
                            >
                              <span className="material-symbols-outlined text-[13px]">verified</span>
                              ยืนยันตัดจ่าย ERP
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#366847] font-bold flex items-center justify-center gap-1">
                              <span className="material-symbols-outlined text-[13px]">task_alt</span>
                              บันทึก ERP แล้ว
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {commitments.length === 0 && (
                <div className="text-center py-10 text-[#79564b] text-sm">
                  ไม่มีรายการ PO ในขณะนี้
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#ebeef3] flex items-center justify-between text-xs text-[#79564b]">
              <span>หลังกดยืนยัน ระบบจริงจะ POST รายการเข้า CMU ERP FM Module และอัปเดตยอดเบิกจ่ายจริงในทุก Dashboard</span>
              <span className="font-bold text-amber-600 flex items-center gap-1">
                <span className="material-symbols-outlined text-[13px]">construction</span>
                Integration ระยะ Sprint 1
              </span>
            </div>
          </section>
        </div>
      )}

    </div>
  );
};
