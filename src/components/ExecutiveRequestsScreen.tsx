import { useState, useMemo } from 'react';
import { BudgetRequestItem, WORKFLOW_STAGES } from '../data/roleData';
import { WorkflowPipeline } from './WorkflowPipeline';

interface ExecutiveRequestsScreenProps {
  requests: BudgetRequestItem[];
  searchQuery?: string;
}

export const ExecutiveRequestsScreen = ({
  requests,
  searchQuery = '',
}: ExecutiveRequestsScreenProps) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'completed'>('all');

  const completedCount = useMemo(
    () => requests.filter((r) => r.currentStage === 'erp_cleared').length,
    [requests]
  );
  const inProgressCount = requests.length - completedCount;

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      if (statusFilter === 'in_progress' && req.currentStage === 'erp_cleared') return false;
      if (statusFilter === 'completed' && req.currentStage !== 'erp_cleared') return false;
      if (!q) return true;
      return (
        req.id.toLowerCase().includes(q) ||
        req.projectCode.toLowerCase().includes(q) ||
        req.projectTitle.toLowerCase().includes(q) ||
        req.deptName.toLowerCase().includes(q) ||
        req.requesterName.toLowerCase().includes(q) ||
        req.requestType.toLowerCase().includes(q)
      );
    });
  }, [requests, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Sticky Header */}
      <section className="sticky top-20 z-30 bg-[#f7f9ff]/95 backdrop-blur-md py-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 border-b border-[#ddc1b2]/40 shadow-xs flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h1 className="text-2xl lg:text-3xl font-extrabold text-[#181c20] tracking-tight flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[#e87722] text-[30px]">fact_check</span>
            <span>ติดตามสถานะคำขอ & ขั้นตอนการดำเนินงาน</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#564337]">
            ติดตามความคืบหน้าคำขอโอนงบและเบิกจ่ายจากทุกหน่วยงาน (เจ้าหน้าที่งบประมาณเป็นผู้ตรวจสอบและอนุมัติ)
          </p>
        </div>

        {/* Status Filter Pills */}
        <div className="inline-flex p-1 bg-[#ebeef3] rounded-xl shadow-xs text-xs font-bold self-start lg:self-auto">
          {[
            { id: 'all' as const, label: `ทั้งหมด (${requests.length})` },
            { id: 'in_progress' as const, label: `กำลังดำเนินการ (${inProgressCount})` },
            { id: 'completed' as const, label: `เสร็จสิ้น (${completedCount})` },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#994700] font-extrabold shadow-xs'
                    : 'text-[#564337] hover:text-[#181c20]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-[#ddc1b2]/30 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#79564b]">คำขอทั้งหมดในระบบ</p>
            <p className="text-2xl font-black text-[#181c20] mt-1 tabular-nums">{requests.length} รายการ</p>
          </div>
          <span className="w-11 h-11 rounded-xl bg-[#f1f4f9] text-[#564337] flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]">assignment</span>
          </span>
        </div>

        <div className="bg-[#FFF7F0] rounded-2xl p-5 border border-[#e87722]/40 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#994700]">กำลังดำเนินการตรวจสอบ</p>
            <p className="text-2xl font-black text-[#994700] mt-1 tabular-nums">{inProgressCount} รายการ</p>
          </div>
          <span className="w-11 h-11 rounded-xl bg-[#ffdbc8] text-[#994700] flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]">pending_actions</span>
          </span>
        </div>

        <div className="bg-[#eef6f0] rounded-2xl p-5 border border-[#366847]/30 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#1d5031]">บันทึก CMU ERP สำเร็จ</p>
            <p className="text-2xl font-black text-[#1d5031] mt-1 tabular-nums">{completedCount} รายการ</p>
          </div>
          <span className="w-11 h-11 rounded-xl bg-[#b8f0c5] text-[#1d5031] flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]">verified</span>
          </span>
        </div>
      </section>

      {/* Requests List */}
      <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-[#ddc1b2]/40 space-y-4">
        {filteredRequests.length === 0 ? (
          <div className="py-10 text-center rounded-xl bg-[#f7f9ff] text-xs text-[#564337]">
            ไม่พบรายการคำขอที่ตรงกับเงื่อนไขการค้นหา
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRequests.map((req) => {
              const stageMeta = WORKFLOW_STAGES.find((s) => s.id === req.currentStage);

              return (
                <div
                  key={req.id}
                  className="rounded-2xl p-4 border space-y-3 bg-[#f7f9ff]/60 border-[#ddc1b2]/40"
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
                      <div className="text-right">
                        <span className="text-[11px] text-[#79564b] block">
                          อยู่ขั้น: <strong className="text-[#181c20]">{stageMeta?.shortLabel}</strong>
                        </span>
                        <span className="text-sm font-black text-[#181c20] tabular-nums">
                          {req.amount > 0 ? `฿${req.amount.toLocaleString()}` : 'ขยายระยะเวลา'}
                        </span>
                      </div>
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
    </div>
  );
};
