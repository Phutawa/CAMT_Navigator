import { useMemo, useState } from 'react';
import { ProjectItem } from '../data/mockData';
import { BUDGET_TEAM_CONTACTS, BudgetRequestItem, WORKFLOW_STAGES } from '../data/roleData';
import { WorkflowPipeline } from './WorkflowPipeline';

interface ProjectOwnerScreenProps {
  projects: ProjectItem[];
  requests: BudgetRequestItem[];
  syncTime: string;
  onCreateRequest: (newReq: BudgetRequestItem) => void;
  onReplyToRequest: (requestId: string, note: string) => void;
  onOpenProjectModal: (prj: ProjectItem) => void;
}

const REQUEST_STATUS_STYLES: Record<BudgetRequestItem['statusBadge'], string> = {
  'รอตรวจงบประมาณ': 'bg-[#fff3e6] text-[#994700] border-[#e87722]/40',
  'รอพัสดุ/บัญชีตรวจ': 'bg-sky-50 text-sky-800 border-sky-200',
  'ขอเอกสารเพิ่มเติม': 'bg-amber-50 text-amber-800 border-amber-300',
  'ส่งต่อผู้บริหารอนุมัติ': 'bg-violet-50 text-violet-800 border-violet-200',
  'บันทึก CMU ERP สำเร็จ': 'bg-[#eef6f0] text-[#1d5031] border-[#366847]/30',
};

export function ProjectOwnerScreen({
  projects,
  requests,
  syncTime,
  onCreateRequest,
  onReplyToRequest,
  onOpenProjectModal,
}: ProjectOwnerScreenProps) {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [requestType, setRequestType] = useState<BudgetRequestItem['requestType']>('ขอโอนเปลี่ยนแปลงงบประมาณ');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  // Show the owner's assigned projects (flagship SE / DG / DII / STU projects)
  const myProjects = useMemo(() => projects.slice(0, 4), [projects]);

  const budget = useMemo(() => {
    const allocated = myProjects.reduce((sum, p) => sum + p.allocated, 0);
    const spent = myProjects.reduce((sum, p) => sum + p.spent, 0);
    const encumbered = myProjects.reduce((sum, p) => {
      if (p.status === 'approved' && p.allocated === p.spent) return sum;
      return sum + Math.round(Math.max(0, p.allocated - p.spent) * 0.35);
    }, 0);
    const available = Math.max(0, allocated - spent - encumbered);
    return { allocated, spent, encumbered, available };
  }, [myProjects]);

  const actionNeededRequests = requests.filter((r) => r.statusBadge === 'ขอเอกสารเพิ่มเติม');

  const handleSubmitCreate = () => {
    if (!reason.trim()) return;
    const chosenProject = myProjects.find((p) => p.id === selectedProjectId) || myProjects[0];
    const newReq: BudgetRequestItem = {
      id: `REQ-2569-${String(requests.length + 15).padStart(3, '0')}`,
      projectCode: chosenProject?.code || 'PRJ-2569-SE01',
      projectTitle: chosenProject?.title || 'โครงการปรับปรุงห้องปฏิบัติการ AI & Software Architecture',
      deptCode: 'BSC-SE',
      deptName: chosenProject?.dept || 'ป.ตรี หลักสูตรวิศวกรรมซอฟต์แวร์ (นานาชาติ)',
      requesterName: 'รศ.ดร. อนันต์ วรคุณากร',
      requesterContact: 'anan.w@cmu.ac.th · ภายใน 2612',
      requestType,
      amount: Number(amount.replace(/,/g, '')) || 0,
      reason: reason.trim(),
      currentStage: 'budget_review',
      statusBadge: 'รอตรวจงบประมาณ',
      needsActionFrom: 'budget_officer',
      daysPending: 0,
      updatedAt: 'เพิ่งส่งคำขอเมื่อสักครู่',
      sourceSystem: 'ระบบคำขอ CAMT Navigator · ส่งถึงทีมพี่น้ำมน',
      fund3D: chosenProject?.fund3D || '0201001',
      officerNote: 'ส่งคำขอเข้าคิวตรวจสอบของเจ้าหน้าที่งบประมาณแล้ว',
    };
    onCreateRequest(newReq);
    setIsCreateOpen(false);
    setReason('');
    setAmount('');
  };

  return (
    <div className="space-y-6">
      {/* Header + Summary KPIs */}
      <section className="bg-white rounded-2xl border border-[#ddc1b2]/40 p-6 shadow-xs space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#eef4ff] border border-[#3b82f6]/30 text-[#1e40af] text-xs font-extrabold">
                <span className="material-symbols-outlined text-[15px]">assignment_ind</span>
                ROLE: เจ้าของโครงการ
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#ddc1b2]/50 text-[#564337] text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-[#366847]"></span>
                แหล่งข้อมูล: CMU ERP · ระบบติดตามคำขอ CAMT Navigator (ซิงก์: {syncTime})
              </span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold text-[#181c20] tracking-tight">
              โครงการและคำขอของฉัน
            </h1>
            <p className="text-xs sm:text-sm text-[#564337]">
              ติดตามยอดงบคงเหลือ ดูว่าคำขออยู่ขั้นตอนไหนกับใคร และติดต่อทีมพี่น้ำมนได้โดยตรง
            </p>
          </div>

          <button
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#e87722] hover:bg-[#994700] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition-colors cursor-pointer self-start"
          >
            <span className="material-symbols-outlined text-[18px]">post_add</span>
            ส่งคำขอใหม่ถึงงานงบฯ
          </button>
        </div>

        {/* 4 Budget KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'งบที่ได้รับจัดสรร',
              value: budget.allocated,
              icon: 'account_balance_wallet',
              color: 'text-[#181c20]',
              bg: 'bg-[#f7f9ff]',
              source: 'ที่มา: CMU ERP (FM)',
            },
            {
              label: 'เบิกจ่ายจริงแล้ว',
              value: budget.spent,
              icon: 'check_circle',
              color: 'text-[#1d5031]',
              bg: 'bg-[#eef6f0]/70',
              source: 'ที่มา: CMU ERP (GL)',
            },
            {
              label: 'กันผูกพัน (PO ค้างจ่าย)',
              value: budget.encumbered,
              icon: 'receipt_long',
              color: 'text-[#994700]',
              bg: 'bg-[#FFF7F0]',
              source: 'ที่มา: CMU e-Procurement',
            },
            {
              label: 'คงเหลือใช้ได้จริง',
              value: budget.available,
              icon: 'savings',
              color: 'text-[#e87722]',
              bg: 'bg-white border-2 border-[#e87722]/60',
              source: 'ที่มา: คำนวณสุทธิ (กรอบ - จ่าย - PO)',
            },
          ].map((card) => (
            <div key={card.label} className={`rounded-xl border border-[#ddc1b2]/40 p-4 ${card.bg}`}>
              <div className="flex items-center justify-between text-xs text-[#564337] font-bold">
                <span>{card.label}</span>
                <span className={`material-symbols-outlined text-[18px] ${card.color}`}>{card.icon}</span>
              </div>
              <p className={`mt-2 text-2xl font-black tabular-nums ${card.color}`}>
                ฿{card.value.toLocaleString()}
              </p>
              <p className="mt-1.5 text-[10px] text-[#79564b] font-semibold">{card.source}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Main Grid: Request Tracking + Team Nammon Contact Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-6">
        <div className="space-y-6">
          {/* Requests with 5-Step Pipeline */}
          <section className="bg-white rounded-2xl border border-[#ddc1b2]/40 shadow-xs overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#ebeef3] px-6 py-4">
              <div>
                <h2 className="text-base font-extrabold text-[#181c20] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#e87722]">timeline</span>
                  ติดตามสถานะคำขอของฉัน (เห็นทุกขั้นตอน)
                </h2>
                <p className="text-xs text-[#564337] mt-0.5">
                  ตรวจสอบได้ทันทีว่าคำขออยู่ในขั้นไหน และอยู่กับผู้รับผิดชอบคนใด
                </p>
              </div>
              <span className="rounded-full bg-[#fff3e6] text-[#994700] px-3 py-1 text-xs font-extrabold">
                {requests.length} รายการ
              </span>
            </div>

            <div className="divide-y divide-[#ebeef3]">
              {requests.map((req) => {
                const stageMeta = WORKFLOW_STAGES.find((s) => s.id === req.currentStage);
                const needsOwnerReply = req.statusBadge === 'ขอเอกสารเพิ่มเติม';
                return (
                  <div key={req.id} className="p-5 sm:p-6 space-y-3.5 hover:bg-[#f7f9ff]/60 transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-extrabold text-[#181c20] bg-[#ebeef3] px-2 py-0.5 rounded">
                            {req.id}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${REQUEST_STATUS_STYLES[req.statusBadge]}`}
                          >
                            {req.statusBadge}
                          </span>
                          <span className="text-[11px] font-bold text-[#743400] bg-[#ffdbc8] px-2 py-0.5 rounded-full">
                            {req.projectCode}
                          </span>
                        </div>
                        <p className="text-sm font-extrabold text-[#181c20]">
                          {req.requestType} · {req.projectTitle}
                        </p>
                        <p className="text-xs text-[#564337]">{req.reason}</p>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <p className="text-xs text-[#79564b]">
                          อยู่กับ: <strong className="text-[#994700]">{stageMeta?.ownerLabel}</strong>
                        </p>
                        <p className="mt-1 text-base font-black text-[#181c20] tabular-nums">
                          {req.amount ? `฿${req.amount.toLocaleString()}` : 'ไม่ระบุวงเงิน'}
                        </p>
                        <p className="text-[10px] text-[#79564b] mt-0.5">อัปเดต: {req.updatedAt}</p>
                      </div>
                    </div>

                    <div className="bg-[#f7f9ff] rounded-xl p-3 border border-[#ddc1b2]/30">
                      <WorkflowPipeline currentStage={req.currentStage} statusBadge={req.statusBadge} />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="text-[#564337] flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[15px] text-[#366847]">info</span>
                        <span>
                          <strong>หมายเหตุล่าสุด:</strong> {req.officerNote || req.sourceSystem}
                        </span>
                      </div>

                      {needsOwnerReply && (
                        <button
                          onClick={() => {
                            setReplyTargetId(req.id);
                            setReplyText('');
                          }}
                          className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-[#e87722] text-white text-xs font-bold hover:bg-[#994700] cursor-pointer"
                        >
                          แนบข้อมูลส่งกลับพี่น้ำมน →
                        </button>
                      )}
                    </div>

                    {replyTargetId === req.id && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="พิมพ์รายละเอียดเอกสารที่แนบเพิ่มหรือชี้แจงทีมพี่น้ำมน..."
                          className="flex-1 px-3 py-2 rounded-lg bg-white border border-amber-300 text-xs focus:outline-none"
                        />
                        <button
                          onClick={() => {
                            if (!replyText.trim()) return;
                            onReplyToRequest(req.id, replyText.trim());
                            setReplyTargetId(null);
                          }}
                          className="px-3.5 py-2 rounded-lg bg-[#366847] text-white text-xs font-bold cursor-pointer"
                        >
                          ส่งกลับตรวจสอบ
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* My Projects Breakdown */}
          <section className="bg-white rounded-2xl border border-[#ddc1b2]/40 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#ebeef3] pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[#181c20] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#e87722]">folder_open</span>
                  โครงการที่รับผิดชอบ ({myProjects.length} โครงการ)
                </h2>
                <p className="text-xs text-[#564337]">แหล่งข้อมูล: CMU ERP · กดดูรายละเอียดเพื่อตรวจใบสำคัญ/งวดงาน</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myProjects.map((prj) => (
                <div
                  key={prj.id}
                  className="p-4 rounded-xl border border-[#ddc1b2]/40 bg-[#f7f9ff]/60 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#ffdbc8] text-[#743400]">
                        {prj.code}
                      </span>
                      <span className="text-[11px] font-bold text-[#1d5031] bg-[#eef6f0] px-2 py-0.5 rounded-full">
                        ใช้แล้ว {prj.completionPct}%
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#181c20] line-clamp-2">{prj.title}</h3>
                    <div className="text-xs text-[#564337] flex justify-between pt-1">
                      <span>ได้รับ: ฿{prj.allocated.toLocaleString()}</span>
                      <span className="font-bold text-[#994700]">
                        คงเหลือ: ฿{(prj.allocated - prj.spent).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => onOpenProjectModal(prj)}
                    className="w-full py-2 rounded-lg bg-white border border-[#ddc1b2]/50 hover:bg-[#ebeef3] text-xs font-bold text-[#181c20] cursor-pointer"
                  >
                    ดูรายละเอียดโครงการ & เอกสาร
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Sidebar: Contact Team Nammon + Action Alerts */}
        <aside className="space-y-4">
          {actionNeededRequests.length > 0 && (
            <section className="rounded-2xl border border-amber-300 bg-amber-50/70 p-5 space-y-2">
              <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm">
                <span className="material-symbols-outlined text-[20px]">notification_important</span>
                ต้องดำเนินการจากท่าน ({actionNeededRequests.length})
              </div>
              {actionNeededRequests.map((item) => (
                <div key={item.id} className="bg-white rounded-xl p-3 border border-amber-200 space-y-1">
                  <p className="text-xs font-extrabold text-[#181c20]">{item.id}: {item.requestType}</p>
                  <p className="text-[11px] text-[#564337]">{item.officerNote}</p>
                </div>
              ))}
            </section>
          )}

          <section className="rounded-2xl border border-[#ddc1b2]/40 bg-white p-5 space-y-4 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[#e87722] text-[22px]">support_agent</span>
              <div>
                <h2 className="font-extrabold text-sm text-[#181c20]">ติดต่อทีมพี่น้ำมน & งานการเงิน</h2>
                <p className="text-[11px] text-[#79564b]">สอบถามสถานะคำขอหรือปรึกษารหัส 3D</p>
              </div>
            </div>

            <div className="space-y-3">
              {BUDGET_TEAM_CONTACTS.map((member) => (
                <div
                  key={member.id}
                  className={`rounded-xl p-3.5 border space-y-1.5 ${
                    member.isLead
                      ? 'bg-[#FFF7F0] border-[#e87722]/50'
                      : 'bg-[#f7f9ff] border-[#ddc1b2]/30'
                  }`}
                >
                  <p className="text-xs font-extrabold text-[#181c20]">{member.name}</p>
                  <p className="text-[11px] text-[#564337]">{member.role} · {member.sla}</p>
                  <p className="text-[11px] text-[#181c20] font-semibold">โทร. {member.phone}</p>
                  <div className="pt-1 flex flex-wrap gap-1.5">
                    <a
                      href={`mailto:${member.email}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#ddc1b2]/60 bg-white px-2.5 py-1 text-[11px] font-bold text-[#994700] hover:bg-[#ffdbc8]/40"
                    >
                      <span className="material-symbols-outlined text-[13px]">mail</span>
                      {member.email}
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>

      {/* Create New Request Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#181c20]/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-[#ddc1b2]/40 overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#ebeef3] px-6 py-4 bg-[#FFF7F0]">
              <div>
                <h2 className="font-extrabold text-[#181c20]">ส่งคำขอใหม่ถึงเจ้าหน้าที่งบประมาณ</h2>
                <p className="mt-0.5 text-xs text-[#564337]">
                  คำขอจะเข้าคิวตรวจสอบของทีมพี่น้ำมนทันทีและแสดงความคืบหน้าทุกขั้น
                </p>
              </div>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="rounded-lg p-1.5 text-[#564337] hover:bg-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="space-y-4 px-6 py-5">
              <label className="block text-xs font-bold text-[#564337]">
                เลือกโครงการ
                <select
                  value={selectedProjectId || myProjects[0]?.id || ''}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#ddc1b2]/60 bg-white px-3 py-2 text-xs font-semibold text-[#181c20]"
                >
                  {myProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-bold text-[#564337]">
                ประเภทคำขอ
                <select
                  value={requestType}
                  onChange={(e) => setRequestType(e.target.value as BudgetRequestItem['requestType'])}
                  className="mt-1.5 w-full rounded-xl border border-[#ddc1b2]/60 bg-white px-3 py-2 text-xs font-semibold text-[#181c20]"
                >
                  <option value="ขอโอนเปลี่ยนแปลงงบประมาณ">ขอโอนเปลี่ยนแปลงงบประมาณ</option>
                  <option value="ขอเพิ่มงบประมาณ / งบกลาง">ขอเพิ่มงบประมาณ / งบกลาง</option>
                  <option value="ขยายระยะเวลาดำเนินงาน">ขยายระยะเวลาดำเนินงาน</option>
                  <option value="ขอเบิกจ่าย / ตรวจรับงวดงาน">ขอเบิกจ่าย / ตรวจรับงวดงาน</option>
                </select>
              </label>
              <label className="block text-xs font-bold text-[#564337]">
                วงเงินที่ขอ (บาท)
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  inputMode="numeric"
                  placeholder="เช่น 85000 (เว้นว่างได้กรณีขยายเวลา)"
                  className="mt-1.5 w-full rounded-xl border border-[#ddc1b2]/60 px-3 py-2 text-xs text-[#181c20]"
                />
              </label>
              <label className="block text-xs font-bold text-[#564337]">
                เหตุผลและความจำเป็น
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  placeholder="ระบุเหตุผล ผลกระทบ และเอกสารที่แนบมาด้วย..."
                  className="mt-1.5 w-full resize-none rounded-xl border border-[#ddc1b2]/60 px-3 py-2 text-xs text-[#181c20]"
                />
              </label>
              <p className="text-[11px] text-[#79564b]">แหล่งข้อมูลงบ: CMU ERP · ซิงก์ล่าสุด {syncTime}</p>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#ebeef3] px-6 py-4 bg-[#f7f9ff]">
              <button
                onClick={() => setIsCreateOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-[#564337] hover:bg-[#ebeef3] cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                disabled={!reason.trim()}
                onClick={handleSubmitCreate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#e87722] hover:bg-[#994700] px-4 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">send</span>
                ส่งให้ทีมพี่น้ำมนตรวจสอบ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
