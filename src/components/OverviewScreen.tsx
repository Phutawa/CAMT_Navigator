import { useState } from 'react';
import { ProjectItem, StrategicCategory, QuarterType, INITIAL_DEPARTMENTS } from '../data/mockData';
import { BUDGET_TEAM_CONTACTS, BudgetRequestItem, WORKFLOW_STAGES } from '../data/roleData';
import { DeptBudgetBarChart, BudgetDonutChart, DisbursementTrendChart } from './BudgetCharts';
import { WorkflowPipeline } from './WorkflowPipeline';

interface OverviewScreenProps {
  categories: StrategicCategory[];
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
  onOpenReduceModal: (prj: ProjectItem) => void;
  onOpenCloseModal: (prj: ProjectItem) => void;
  onApproveRequest?: (requestId: string) => void;
  onReturnRequestToOfficer?: (requestId: string) => void;
  onContactBudgetTeam?: (recipientName: string, message: string) => void;
  pendingApproved: boolean;
  pendingCount?: number;
  onToggleApprovePending: () => void;
  onExportReport?: (projects?: ProjectItem[]) => void;
}

const QUARTER_TARGET_PCT: Record<QuarterType, number> = {
  all: 72,
  q1: 100,
  q2: 95,
  q3: 70,
  q4: 0,
};

export const OverviewScreen = ({
  categories,
  projects,
  requests = [],
  searchQuery,
  syncTime = '5 นาทีที่แล้ว',
  centralReserve,
  totalAllocated,
  selectedQuarter,
  onChangeQuarter,
  onOpenProjectModal,
  onOpenReduceModal,
  onOpenCloseModal,
  onApproveRequest,
  onReturnRequestToOfficer,
  onContactBudgetTeam,
  onExportReport,
}: OverviewScreenProps) => {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'overdue' | 'on_track' | 'closed'>('all');
  const [showAllRequests, setShowAllRequests] = useState(false);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [contactRecipient, setContactRecipient] = useState(BUDGET_TEAM_CONTACTS[0].name);
  const [contactMessage, setContactMessage] = useState('');

  // Filter projects by search, category, status, and selected quarter
  const quarterProjects =
    selectedQuarter === 'all' ? projects : projects.filter((p) => p.quarter === selectedQuarter);

  const filteredProjects = quarterProjects.filter((p) => {
    const matchesSearch =
      searchQuery.trim() === '' ||
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.dept.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = selectedCategoryId === 'all' || p.category === selectedCategoryId;

    const isClosed = p.status === 'approved' && p.allocated === p.spent;
    const isOverdue = !isClosed && p.quarter !== 'q1' && p.quarter !== 'q4' && p.completionPct < 55;
    let matchesStatus = true;
    if (statusFilter === 'closed') matchesStatus = isClosed;
    if (statusFilter === 'overdue') matchesStatus = isOverdue;
    if (statusFilter === 'on_track') matchesStatus = !isClosed && !isOverdue;

    return matchesSearch && matchesCategory && matchesStatus;
  });

  // Calculate active totals directly from projects
  const isAllFilter =
    selectedQuarter === 'all' && selectedCategoryId === 'all' && statusFilter === 'all';
  const projectsAllocated = filteredProjects.reduce((s, p) => s + p.allocated, 0);
  const activeAllocated = isAllFilter ? totalAllocated : projectsAllocated;
  const activeSpent = filteredProjects.reduce((s, p) => s + p.spent, 0);
  const activeEncumbered = filteredProjects.reduce((s, p) => {
    if ((p.status === 'approved' && p.allocated === p.spent) || p.quarter === 'q1' || p.quarter === 'q4') {
      return s;
    }
    return s + Math.round(Math.max(0, p.allocated - p.spent) * 0.35);
  }, 0);
  const activeAvailable = Math.max(0, activeAllocated - activeSpent - activeEncumbered);
  const activeSpentPct =
    projectsAllocated > 0 ? Number(((activeSpent / projectsAllocated) * 100).toFixed(1)) : 0;

  const targetPace = QUARTER_TARGET_PCT[selectedQuarter];
  const paceDiff = activeSpentPct - targetPace;

  const execPendingRequests = requests.filter(
    (r) => r.needsActionFrom === 'executive' && r.currentStage !== 'erp_cleared'
  );
  const visibleRequests = showAllRequests ? requests : execPendingRequests;

  const quarterLabels: Record<QuarterType, string> = {
    all: 'ทุกไตรมาส (ทั้งปีงบประมาณ 2569)',
    q1: 'ไตรมาส 1 (ต.ค. - ธ.ค. 2568)',
    q2: 'ไตรมาส 2 (ม.ค. - มี.ค. 2569)',
    q3: 'ไตรมาส 3 (เม.ย. - มิ.ย. 2569 • ปัจจุบัน)',
    q4: 'ไตรมาส 4 (ก.ค. - ก.ย. 2569)',
  };

  const handleSendContact = () => {
    if (!contactMessage.trim()) return;
    onContactBudgetTeam?.(contactRecipient, contactMessage.trim());
    setContactMessage('');
    setIsContactModalOpen(false);
  };

  return (
    <div className="space-y-8">
      {/* Title & Quick Actions Row */}
      <section className="sticky top-20 z-30 bg-[#f7f9ff]/95 backdrop-blur-md py-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 border-b border-[#ddc1b2]/40 shadow-xs flex flex-col xl:flex-row xl:items-end justify-between gap-4 transition-all">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#eef6f0] border border-[#366847]/30 text-[#1d5031] text-xs font-extrabold whitespace-nowrap">
              <span className="material-symbols-outlined text-[15px]">account_balance</span>
              ROLE: ผู้บริหาร (คณบดี CAMT)
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#ddc1b2]/50 text-[#564337] text-[11px] font-bold whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-[#366847]"></span>
              แหล่งข้อมูล: CMU ERP (FM/GL) · CMU e-Procurement · EdPEx
            </span>
            <span className="text-[11px] text-[#79564b] flex items-center gap-1 whitespace-nowrap">
              <span className="material-symbols-outlined text-[15px]">schedule</span>
              ซิงก์: {syncTime}
            </span>
          </div>

          <h1 className="text-2xl lg:text-3xl font-extrabold text-[#181c20] tracking-tight">
            ภาพรวมงบประมาณผู้บริหาร
          </h1>
          <p className="text-xs sm:text-sm text-[#564337]">
            วิทยาลัยศิลปะ สื่อ และเทคโนโลยี มหาวิทยาลัยเชียงใหม่ • {quarterLabels[selectedQuarter]}
          </p>
        </div>

        {/* Quarter Filter & Action Buttons */}
        <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0 flex-wrap">
          <div className="inline-flex p-1 bg-[#ebeef3] rounded-xl shadow-xs text-xs font-bold overflow-x-auto max-w-full">
            {(['all', 'q1', 'q2', 'q3', 'q4'] as const).map((q) => {
              const label =
                q === 'all'
                  ? 'ทุกไตรมาส'
                  : q === 'q1'
                    ? 'ไตรมาส 1'
                    : q === 'q2'
                      ? 'ไตรมาส 2'
                      : q === 'q3'
                        ? 'ไตรมาส 3'
                        : 'ไตรมาส 4';
              const isActive = selectedQuarter === q;
              return (
                <button
                  key={q}
                  onClick={() => onChangeQuarter(q)}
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

          <button
            onClick={() => setIsContactModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#fff3e6] text-[#994700] text-xs font-bold border border-[#e87722]/40 hover:bg-[#ffdbc8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[17px]">support_agent</span>
            <span>ติดต่อทีมพี่น้ำมน</span>
          </button>

          <button
            onClick={() => onExportReport && onExportReport()}
            className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-white text-[#181c20] text-xs font-bold shadow-xs hover:bg-[#ebeef3] transition-colors border border-[#ddc1b2]/40 cursor-pointer whitespace-nowrap"
            data-tooltip="ดูข้อมูลก่อนส่งออกและพิมพ์รายงาน PDF"
          >
            <span className="material-symbols-outlined text-[18px] text-[#79564b]">download</span>
            <span>ส่งออกรายงาน</span>
          </button>
        </div>
      </section>

      {/* Row 1: KPI Cards (With Explicit Data Sources & Comparisons) */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {/* KPI 1 */}
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-[#ddc1b2]/30 flex flex-col justify-between hover:border-[#e87722] transition-colors">
          <div>
            <div className="flex justify-between items-center text-xs text-[#79564b] font-bold">
              <span>
                {isAllFilter
                  ? 'งบอนุมัติรวมทั้งคณะ'
                  : selectedQuarter === 'all'
                    ? 'งบจัดสรรตามกลุ่มที่เลือก'
                    : `งบจัดสรรเฉพาะ ${selectedQuarter.toUpperCase()}`}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#eef6f0] text-[#1d5031] text-[10px] font-extrabold">
                +4.2% เทียบปี 2568
              </span>
            </div>
            <div className="text-3xl font-black text-[#181c20] mt-3 tabular-nums">
              {activeAllocated.toLocaleString()}{' '}
              <span className="text-sm font-semibold text-[#564337]">บาท</span>
            </div>
            <div className="text-xs text-[#564337] mt-1.5">
              {isAllFilter
                ? '100% กรอบงบประมาณปี 2569 (รวมสำรองกลาง ฿3.45M)'
                : `ครอบคลุม ${filteredProjects.length} โครงการในมุมมองนี้`}
            </div>
          </div>
          <div className="mt-5 pt-3 border-t border-[#ebeef3] text-[11px] flex justify-between text-[#79564b]">
            <span className="flex items-center gap-1 font-semibold">
              <span className="material-symbols-outlined text-[13px] text-[#366847]">database</span>
              ที่มา: CMU ERP (FM Master)
            </span>
            <span className="text-[#366847] font-bold">
              ฿{projectsAllocated.toLocaleString()}
            </span>
          </div>
        </div>

        {/* KPI 2 (Highlighted Central Reserve) */}
        <div className="bg-[#FFF7F0] rounded-2xl p-6 shadow-sm border-2 border-[#e87722] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center text-xs text-[#994700] font-bold">
              <span className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px] text-[#e87722]">savings</span>
                งบกลางคงเหลือ
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#e87722] text-white text-[11px] font-bold">
                {((centralReserve / totalAllocated) * 100).toFixed(1)}% ของคณะ
              </span>
            </div>
            <div className="text-3xl font-black text-[#994700] mt-3 tabular-nums">
              {centralReserve.toLocaleString()}{' '}
              <span className="text-sm font-semibold text-[#994700]">บาท</span>
            </div>
            <div className="text-xs text-[#564337] mt-1.5">วงเงินสำรองส่วนกลาง (Reserve Fund)</div>
          </div>
          <div className="mt-5 pt-3 border-t border-[#e87722]/30 text-[11px] flex justify-between text-[#994700] font-bold">
            <span>ที่มา: CMU ERP (Reserve)</span>
            <span className="flex items-center gap-1 text-[#366847]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#366847]"></span>
              พร้อมอนุมัติทันที
            </span>
          </div>
        </div>

        {/* KPI 3: Actual Spent + PO Encumbrance vs Available */}
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-[#ddc1b2]/30 flex flex-col justify-between hover:border-[#e87722] transition-colors">
          <div>
            <div className="flex justify-between items-center text-xs text-[#79564b] font-bold">
              <span>ยอดเบิกจ่ายจริงสะสม</span>
              <span className="text-[#564337] font-bold">{filteredProjects.length} โครงการ</span>
            </div>
            <div className="text-3xl font-black text-[#181c20] mt-3 tabular-nums">
              {activeSpent.toLocaleString()}{' '}
              <span className="text-sm font-semibold text-[#564337]">บาท</span>
            </div>
            <div className="text-xs text-[#564337] mt-1.5 flex flex-wrap gap-x-3">
              <span>
                ผูกพัน PO: <strong className="text-[#994700]">฿{activeEncumbered.toLocaleString()}</strong>
              </span>
              <span>
                เหลือสุทธิ: <strong className="text-[#181c20]">฿{activeAvailable.toLocaleString()}</strong>
              </span>
            </div>
          </div>
          <div className="mt-5 pt-3 border-t border-[#ebeef3] text-[11px] flex justify-between text-[#79564b]">
            <span className="flex items-center gap-1 font-semibold">
              <span className="material-symbols-outlined text-[13px] text-[#e87722]">sync_alt</span>
              ที่มา: CMU ERP + e-Procurement
            </span>
            <span className="text-[#181c20] font-bold">GL + PO</span>
          </div>
        </div>

        {/* KPI 4: Pace Comparison */}
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-[#ddc1b2]/30 flex flex-col justify-between hover:border-[#e87722] transition-colors">
          <div>
            <div className="flex justify-between items-center text-xs text-[#79564b] font-bold">
              <span>เบิกจ่ายจริง เทียบเป้าหมาย</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  selectedQuarter === 'q4'
                    ? 'bg-slate-100 text-slate-600'
                    : paceDiff >= 0
                      ? 'bg-[#eef6f0] text-[#1d5031]'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {selectedQuarter === 'q4'
                  ? 'รอเปิดรอบ Q4'
                  : paceDiff >= 0
                    ? `+${paceDiff.toFixed(1)}% เกินเป้า`
                    : `${paceDiff.toFixed(1)}% ต่ำกว่าเป้า`}
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-3">
              <span className="text-3xl font-black text-[#366847] tabular-nums">
                {selectedQuarter === 'q4' ? '0.0%' : `${activeSpentPct}%`}
              </span>
              <span className="text-xs font-bold text-[#79564b]">/ เป้า {targetPace}%</span>
            </div>
            <div className="w-full bg-[#ebeef3] rounded-full h-3 overflow-hidden mt-3 shadow-inner">
              <div
                className="h-full rounded-full transition-all duration-500 shadow-xs"
                style={{
                  width: `${Math.min(100, selectedQuarter === 'q4' ? 0 : activeSpentPct)}%`,
                  background:
                    'linear-gradient(90deg, #164e22 0%, #246d33 35%, #2e7d32 75%, #3fa64d 100%)',
                }}
              />
            </div>
          </div>
          <div className="mt-5 pt-3 border-t border-[#ebeef3] text-[11px] flex justify-between text-[#79564b]">
            <span className="flex items-center gap-1 font-semibold">
              <span className="material-symbols-outlined text-[13px] text-[#366847]">monitoring</span>
              ที่มา: CMU ERP Real-time
            </span>
            <span className="text-[#366847] font-bold">เป้า {targetPace}%</span>
          </div>
        </div>
      </section>

      {/* Row 2: Executive Approval & Workflow Tracking Queue */}
      {requests.length > 0 && (
        <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-[#ddc1b2]/40 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#ebeef3]">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold text-[#181c20] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#e87722]">verified</span>
                  รายการรอผู้บริหารพิจารณาอนุมัติ & ติดตามขั้นตอน
                </h2>
                {execPendingRequests.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#e87722] text-white text-xs font-extrabold">
                    รออนุมัติ {execPendingRequests.length} รายการ
                  </span>
                )}
              </div>
              <p className="text-xs text-[#564337] mt-0.5">
                รายการที่ผ่านการตรวจสอบจากทีมพี่น้ำมน (งานงบประมาณ) แล้ว พร้อมลงนามอนุมัติเพื่อส่งเข้า CMU ERP
              </p>
            </div>
            <button
              onClick={() => setShowAllRequests((v) => !v)}
              className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-[#f1f4f9] hover:bg-[#ebeef3] text-xs font-bold text-[#564337] cursor-pointer"
            >
              {showAllRequests
                ? `แสดงเฉพาะรออนุมัติ (${execPendingRequests.length})`
                : `ดูสถานะคำขอทั้งหมด (${requests.length})`}
            </button>
          </div>

          {visibleRequests.length === 0 ? (
            <div className="py-6 text-center rounded-xl bg-[#f7f9ff] text-xs text-[#564337]">
              ไม่มีรายการค้างรอผู้บริหารลงนามในขณะนี้ · กดปุ่ม &ldquo;ดูสถานะคำขอทั้งหมด&rdquo; เพื่อติดตามความคืบหน้าทุกหน่วยงานได้
            </div>
          ) : (
            <div className="space-y-3">
              {visibleRequests.map((req) => {
                const stageMeta = WORKFLOW_STAGES.find((s) => s.id === req.currentStage);
                const isWaitingExec =
                  req.needsActionFrom === 'executive' && req.currentStage !== 'erp_cleared';

                return (
                  <div
                    key={req.id}
                    className={`rounded-2xl p-4 border space-y-3 ${
                      isWaitingExec
                        ? 'bg-[#FFF7F0]/70 border-[#e87722]/50'
                        : 'bg-[#f7f9ff]/60 border-[#ddc1b2]/40'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-extrabold bg-white px-2 py-0.5 rounded border border-[#ddc1b2]/50">
                            {req.id}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#ffdbc8] text-[#743400] text-[11px] font-bold">
                            {req.projectCode}
                          </span>
                          <span className="text-xs font-bold text-[#994700]">{req.statusBadge}</span>
                        </div>
                        <p className="text-sm font-extrabold text-[#181c20]">
                          {req.requestType} — {req.projectTitle}
                        </p>
                        <p className="text-xs text-[#564337]">
                          ผู้ขอ: <strong>{req.requesterName}</strong> ({req.deptName}) ·{' '}
                          <span className="text-[#366847] font-semibold">ที่มา: {req.sourceSystem}</span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <div className="text-right mr-2">
                          <span className="text-[11px] text-[#79564b] block">
                            อยู่ขั้น: <strong className="text-[#181c20]">{stageMeta?.shortLabel}</strong>
                          </span>
                          <span className="text-sm font-black text-[#181c20] tabular-nums">
                            {req.amount > 0 ? `฿${req.amount.toLocaleString()}` : 'ขยายระยะเวลา'}
                          </span>
                        </div>

                        {isWaitingExec && (
                          <>
                            {onReturnRequestToOfficer && (
                              <button
                                onClick={() => onReturnRequestToOfficer(req.id)}
                                className="px-3 py-1.5 rounded-xl border border-[#ddc1b2] bg-white hover:bg-[#ebeef3] text-xs font-bold text-[#564337] cursor-pointer"
                              >
                                ส่งกลับพี่น้ำมนทบทวน
                              </button>
                            )}
                            {onApproveRequest && (
                              <button
                                onClick={() => onApproveRequest(req.id)}
                                className="px-3.5 py-1.5 rounded-xl bg-[#366847] hover:bg-[#1d5031] text-white text-xs font-bold cursor-pointer flex items-center gap-1 shadow-xs"
                              >
                                <span className="material-symbols-outlined text-[15px]">verified</span>
                                ลงนามอนุมัติ → CMU ERP
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <div className="bg-white rounded-xl p-3 border border-[#ddc1b2]/30">
                      <WorkflowPipeline
                        currentStage={req.currentStage}
                        statusBadge={req.statusBadge}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Strategic Categories Drilldown Cards */}
      <section className="space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-bold text-[#181c20] flex items-center gap-2">
            <span className="material-symbols-outlined text-[#e87722]">account_tree</span>
            5 กลุ่มงบประมาณ (Strategic Budget Categories)
          </h2>
          <div className="flex items-center gap-2">
            {selectedCategoryId !== 'all' && (
              <button
                onClick={() => setSelectedCategoryId('all')}
                className="text-xs text-[#e87722] font-bold hover:underline cursor-pointer"
              >
                แสดงทุกกลุ่ม
              </button>
            )}
            <span className="text-xs text-[#79564b]">คลิกเลือกหมวดเพื่อกรองโครงการด้านล่าง</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {categories.map((cat) => {
            const isSelected = selectedCategoryId === cat.id;

            const catProjects = quarterProjects.filter((p) => p.category === cat.id);
            const dynamicAllocated = catProjects.reduce((s, p) => s + p.allocated, 0);
            const dynamicSpent = catProjects.reduce((s, p) => s + p.spent, 0);
            const dynamicPct =
              dynamicAllocated > 0
                ? ((dynamicSpent / dynamicAllocated) * 100).toFixed(1) + '%'
                : '0.0%';

            return (
              <div
                key={cat.id}
                onClick={() => setSelectedCategoryId(isSelected ? 'all' : cat.id)}
                className={`p-4 rounded-2xl cursor-pointer transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'bg-white border-2 border-[#e87722] shadow-md ring-2 ring-[#e87722]/20'
                    : 'bg-white border border-[#ddc1b2]/30 hover:border-[#e87722]/40 shadow-xs'
                }`}
              >
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#366847] bg-[#b8f0c5]/50 px-2 py-0.5 rounded-full">
                        {dynamicPct}
                      </span>
                      <span className="text-[10px] font-bold text-[#79564b] bg-[#ebeef3] px-1.5 py-0.5 rounded-full">
                        {catProjects.length} โครงการ
                      </span>
                    </div>
                    {isSelected && (
                      <span className="text-[10px] bg-[#e87722] text-white px-2 py-0.5 rounded font-bold">
                        เลือกอยู่
                      </span>
                    )}
                  </div>
                  <div
                    className="font-bold text-xs sm:text-sm text-[#181c20] line-clamp-2 min-h-[38px] flex items-center leading-snug"
                    title={cat.title}
                  >
                    {cat.title}
                  </div>
                  <div className="text-[11px] text-[#79564b] mb-3 truncate">{cat.en}</div>
                  <div className="text-xs space-y-1.5 pt-1 border-t border-[#ebeef3]">
                    <div className="flex justify-between text-[#564337]">
                      <span>อนุมัติ:</span>
                      <strong className="tabular-nums">{dynamicAllocated.toLocaleString()} บ.</strong>
                    </div>
                    <div className="flex justify-between text-[#366847]">
                      <span>ใช้จริง:</span>
                      <strong className="tabular-nums">{dynamicSpent.toLocaleString()} บ.</strong>
                    </div>
                  </div>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedCategoryId(isSelected ? 'all' : cat.id);
                  }}
                  className={`mt-3.5 w-full py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#e87722] text-white'
                      : 'bg-[#ebeef3] text-[#181c20] hover:bg-[#e0e3e8]'
                  }`}
                >
                  {isSelected ? 'กำลังกรองรายการ' : 'กรองโครงการกลุ่มนี้'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Row 2: Visual Charts Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-lg font-bold text-[#181c20] flex items-center gap-2">
            <span className="material-symbols-outlined text-[#e87722]">insights</span>
            กราฟวิเคราะห์ภาพรวมงบประมาณ
          </h2>
          <span className="text-xs text-[#79564b]">
            แหล่งข้อมูล: CMU ERP (GL/FM) • เปรียบเทียบแผนจัดสรรและเบิกจ่ายจริง
          </span>
        </div>

        <DisbursementTrendChart
          selectedQuarter={selectedQuarter}
          selectedCategoryId={selectedCategoryId}
        />

        <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 items-stretch">
          <div className="xl:col-span-3 flex flex-col h-full">
            <DeptBudgetBarChart
              departments={INITIAL_DEPARTMENTS}
              projects={filteredProjects}
              selectedQuarter={selectedQuarter}
              selectedCategoryId={selectedCategoryId}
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

      {/* Sub-projects Ledger Table */}
      <section className="bg-white rounded-2xl shadow-xs border border-[#ddc1b2]/30 p-6 space-y-4">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 pb-3 border-b border-[#ebeef3]">
          <div>
            <h3 className="text-base font-bold text-[#181c20] flex items-center gap-2">
              <span className="material-symbols-outlined text-[#e87722]">folder_open</span>
              โครงการย่อยในงบประมาณ ({filteredProjects.length} โครงการ • {quarterLabels[selectedQuarter]})
            </h3>
            <p className="text-xs text-[#564337] mt-0.5">
              แหล่งข้อมูล: CMU ERP พร้อมหลักฐานเบิกจ่ายและเครื่องมือจัดการงบสำหรับผู้บริหาร
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all' as const, label: 'ทั้งหมด' },
              { id: 'overdue' as const, label: 'ต้องเร่งรัด' },
              { id: 'on_track' as const, label: 'ตามแผน' },
              { id: 'closed' as const, label: 'ปิดแล้ว' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  statusFilter === f.id
                    ? 'bg-[#e87722] text-white'
                    : 'bg-[#f1f4f9] text-[#564337] hover:bg-[#ebeef3]'
                }`}
              >
                {f.label}
              </button>
            ))}
            <button
              onClick={() => onExportReport && onExportReport(filteredProjects)}
              className="px-3.5 py-1.5 rounded-xl bg-[#e87722] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs hover:bg-[#994700] transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">summarize</span>
              สรุปภาพรวมกลุ่มนี้
            </button>
          </div>
        </div>

        {/* Project Card Items */}
        <div className="space-y-3">
          {filteredProjects.length === 0 ? (
            <div className="text-center py-10 bg-[#f8fafc] rounded-xl text-xs text-[#79564b]">
              ไม่พบโครงการตามเงื่อนไขที่เลือกในไตรมาสนี้
            </div>
          ) : (
            filteredProjects.map((prj) => {
              const isClosed = prj.status === 'approved' && prj.allocated === prj.spent;
              return (
                <div
                  key={prj.id}
                  className={`p-4 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all ${
                    isClosed
                      ? 'border-emerald-200 bg-emerald-50/30'
                      : 'border-[#ddc1b2]/30 hover:border-[#e87722]/50 bg-white hover:bg-[#FFF7F0]/30'
                  }`}
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#181c20]">{prj.title}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#ffdbc8] text-[#743400] text-[11px] font-bold">
                        {prj.code}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-bold uppercase">
                        {prj.quarter} ({prj.periodLabel})
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#b8f0c5]/80 text-[#1d5031] text-[11px] font-bold">
                        {isClosed ? 'ปิดโครงการแล้ว' : 'CMU ERP Synced'}
                      </span>
                    </div>
                    <div className="text-xs text-[#564337] flex flex-wrap gap-x-4 gap-y-1">
                      <span>{prj.dept}</span>
                      <span>
                        หัวหน้า: <strong>{prj.head}</strong>
                      </span>
                      <span>
                        งบอนุมัติ: <strong className="tabular-nums">฿{prj.allocated.toLocaleString()}</strong>
                      </span>
                      <span>
                        เบิกจ่ายแล้ว:{' '}
                        <strong className="tabular-nums text-[#366847]">
                          ฿{prj.spent.toLocaleString()}
                        </strong>
                      </span>
                      <span>
                        คงเหลือ:{' '}
                        <strong className="tabular-nums text-[#e87722]">
                          ฿{(prj.allocated - prj.spent).toLocaleString()}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-3 pt-1 max-w-sm">
                      <span className="text-[11px] text-[#79564b] whitespace-nowrap">ความคืบหน้า:</span>
                      <div className="w-full bg-[#ebeef3] rounded-full h-2.5 overflow-hidden shadow-inner">
                        <div
                          className="h-full rounded-full transition-all duration-300 shadow-2xs"
                          style={{
                            width: `${prj.completionPct}%`,
                            background: 'linear-gradient(90deg, #164e22 0%, #2e7d32 75%, #3fa64d 100%)',
                          }}
                        />
                      </div>
                      <span className="text-[11px] font-bold text-[#366847] tabular-nums">
                        {prj.completionPct}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end lg:self-center">
                    <button
                      onClick={() => onOpenProjectModal(prj)}
                      className="px-3 py-1.5 rounded-xl bg-[#ebeef3] text-xs font-bold text-[#181c20] hover:bg-[#e0e3e8] flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px] text-[#e87722]">visibility</span>
                      ดูข้อมูล
                    </button>

                    <button
                      onClick={() => onOpenReduceModal(prj)}
                      disabled={isClosed || prj.allocated <= prj.spent}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                        isClosed || prj.allocated <= prj.spent
                          ? 'opacity-40 border-slate-300 text-slate-400 cursor-not-allowed'
                          : 'border-[#e87722] text-[#e87722] hover:bg-[#ffdbc8]/30'
                      }`}
                    >
                      ปรับลดงบ
                    </button>

                    <button
                      onClick={() => onOpenCloseModal(prj)}
                      disabled={isClosed}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        isClosed
                          ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                          : 'bg-[#366847] text-white hover:bg-[#1d5031]'
                      }`}
                    >
                      {isClosed ? 'ปิดแล้ว' : 'ปิดโครงการ'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Contact Team Nammon Modal for Executive */}
      {isContactModalOpen && (
        <div className="fixed inset-0 z-[80] bg-[#181c20]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#ddc1b2]/40 overflow-hidden">
            <div className="px-6 py-4 border-b border-[#ebeef3] flex items-center justify-between bg-[#FFF7F0]">
              <div>
                <h3 className="text-base font-extrabold text-[#181c20]">
                  ติดต่อทีมพี่น้ำมน & งานการเงิน CAMT
                </h3>
                <p className="text-xs text-[#564337]">
                  สั่งการหรือสอบถามรายละเอียดงบประมาณและเอกสารประกอบการอนุมัติ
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
              <div className="p-3.5 rounded-xl bg-[#f7f9ff] border border-[#ddc1b2]/40 text-xs space-y-1">
                <p className="font-extrabold text-[#181c20]">{BUDGET_TEAM_CONTACTS[0].name}</p>
                <p className="text-[#564337]">
                  โทร. {BUDGET_TEAM_CONTACTS[0].phone} · {BUDGET_TEAM_CONTACTS[0].email}
                </p>
                <p className="text-[#366847] font-semibold">{BUDGET_TEAM_CONTACTS[0].channel}</p>
              </div>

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
                ข้อสั่งการ / คำถามถึงทีมงาน
                <textarea
                  rows={3}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="เช่น ขอสรุปรายการเบิกจ่ายล่าช้าใน Q3 ก่อนประชุมผู้บริหารวันศุกร์..."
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
