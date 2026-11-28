export type UserRole = 'executive' | 'budget_officer' | 'project_owner';

export interface RoleProfile {
  id: UserRole;
  label: string;
  shortLabel: string;
  userName: string;
  userTitle: string;
  icon: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  dotColor: string;
  description: string;
  capabilities: string[];
}

export const ROLE_PROFILES: Record<UserRole, RoleProfile> = {
  budget_officer: {
    id: 'budget_officer',
    label: 'เจ้าหน้าที่งบประมาณ',
    shortLabel: 'เจ้าหน้าที่งบ',
    userName: 'เจ้าหน้าที่งบ · งานงบประมาณ',
    userTitle: 'เจ้าหน้าที่บริหารงบประมาณ (Budget Officer)',
    icon: 'calculate',
    accentBg: 'bg-[#fff3e6]',
    accentText: 'text-[#994700]',
    accentBorder: 'border-[#e87722]/40',
    dotColor: 'bg-[#e87722]',
    description: 'ตรวจเช็กความถูกต้อง คุมยอดคงเหลือ-ผูกพัน (PO) อนุมัติคำขอ/จัดสรร และตัดจ่าย PO',
    capabilities: [
      'เปรียบเทียบแผน vs ใช้จริง vs ผูกพัน (PO) และปรับลด/ปิดงบโครงการ',
      'ตรวจสอบรหัส 3 มิติ อนุมัติคำขอส่งเข้า CMU ERP และอนุมัติจัดสรรงบ 37 หน่วยงาน',
      'อนุมัติเบิกจ่าย PO และประสานงานติดตามการเบิกจ่ายกับทุกส่วนงาน',
    ],
  },
  executive: {
    id: 'executive',
    label: 'ผู้บริหาร',
    shortLabel: 'ผู้บริหาร',
    userName: 'รศ.ดร. นพดล ผู้บริหาร',
    userTitle: 'คณบดี (Dean CAMT)',
    icon: 'account_balance',
    accentBg: 'bg-[#eef6f0]',
    accentText: 'text-[#1d5031]',
    accentBorder: 'border-[#366847]/40',
    dotColor: 'bg-[#366847]',
    description: 'ดูภาพรวมงบประมาณระดับนโยบาย ติดตามสถานะคำขอ และดูรายงานสถิติประสิทธิภาพ',
    capabilities: [
      'ดูภาพรวมงบประมาณทั้งคณะ ยอดเบิกจ่ายจริง และความคืบหน้า 5 กลุ่มยุทธศาสตร์',
      'ติดตามสถานะคำขอโอนงบ/เบิกจ่าย และขั้นตอนการดำเนินงานแบบเรียลไทม์',
      'ดูรายงานเปรียบเทียบงบประมาณ สถิติ KPI และข้อเสนอแนะเชิงนโยบาย',
    ],
  },
  project_owner: {
    id: 'project_owner',
    label: 'เจ้าของโครงการ',
    shortLabel: 'เจ้าของโครงการ',
    userName: 'รศ.ดร. อนันต์ เจ้าของโครงการ',
    userTitle: 'หัวหน้าโครงการ • สาขาวิศวกรรมซอฟต์แวร์ (SE)',
    icon: 'assignment_ind',
    accentBg: 'bg-[#eef4ff]',
    accentText: 'text-[#1e40af]',
    accentBorder: 'border-[#3b82f6]/40',
    dotColor: 'bg-[#2563eb]',
    description: 'ติดตามงบโครงการของตนเอง ส่งและติดตามสถานะคำขอ 5 ขั้นตอน และติดต่อเจ้าหน้าที่',
    capabilities: [
      'ดูยอดงบได้รับ ใช้จริง ผูกพัน PO และคงเหลือใช้ได้จริงของโครงการตนเอง',
      'ติดตามสถานะคำขอแบบ Step-by-Step และแนบเอกสารเพิ่มเติมเมื่อถูกทักท้วง',
      'ส่งคำขอโอนงบ/เพิ่มงบ/ขยายเวลา และส่งข้อความสอบถามเจ้าหน้าที่งบ',
    ],
  },
};

export type WorkflowStageId =
  | 'submitted'
  | 'budget_review'
  | 'procurement_check'
  | 'exec_approval'
  | 'erp_cleared';

export interface WorkflowStageMeta {
  id: WorkflowStageId;
  step: number;
  label: string;
  shortLabel: string;
  ownerLabel: string;
}

export const WORKFLOW_STAGES: WorkflowStageMeta[] = [
  { id: 'submitted', step: 1, label: 'เจ้าของโครงการส่งเรื่อง', shortLabel: 'ส่งคำขอ', ownerLabel: 'เจ้าของโครงการ' },
  { id: 'budget_review', step: 2, label: 'เจ้าหน้าที่งบตรวจงบ & รหัส 3D', shortLabel: 'ตรวจงบฯ', ownerLabel: 'เจ้าหน้าที่งบฯ' },
  { id: 'procurement_check', step: 3, label: 'พัสดุ / บัญชีตรวจหลักฐาน', shortLabel: 'พัสดุ/บัญชี', ownerLabel: 'งานพัสดุและบัญชี' },
  { id: 'exec_approval', step: 4, label: 'ผู้บริหารลงนามอนุมัติ', shortLabel: 'ผู้บริหารอนุมัติ', ownerLabel: 'คณบดี / รองคณบดี' },
  { id: 'erp_cleared', step: 5, label: 'บันทึกเข้า CMU ERP สำเร็จ', shortLabel: 'ลง CMU ERP', ownerLabel: 'ระบบ CMU ERP' },
];

export type RequestStatusBadge =
  | 'รอตรวจงบประมาณ'
  | 'รอพัสดุ/บัญชีตรวจ'
  | 'ขอเอกสารเพิ่มเติม'
  | 'ส่งต่อผู้บริหารอนุมัติ'
  | 'บันทึก CMU ERP สำเร็จ';

export interface BudgetRequestItem {
  id: string;
  projectCode: string;
  projectTitle: string;
  deptCode: string;
  deptName: string;
  requesterName: string;
  requesterContact: string;
  requestType:
    | 'ขอโอนเปลี่ยนแปลงงบประมาณ'
    | 'ขอเพิ่มงบประมาณ / งบกลาง'
    | 'ขยายระยะเวลาดำเนินงาน'
    | 'ขอเบิกจ่าย / ตรวจรับงวดงาน';
  amount: number;
  reason: string;
  currentStage: WorkflowStageId;
  statusBadge: RequestStatusBadge;
  needsActionFrom: UserRole;
  daysPending: number;
  updatedAt: string;
  sourceSystem: string;
  fund3D?: string;
  officerNote?: string;
}

export const INITIAL_BUDGET_REQUESTS: BudgetRequestItem[] = [
  {
    id: 'REQ-2569-014',
    projectCode: 'PRJ-2569-SE01',
    projectTitle: 'โครงการปรับปรุงห้องปฏิบัติการ AI & Software Architecture',
    deptCode: 'BSC-SE',
    deptName: 'ป.ตรี หลักสูตรวิศวกรรมซอฟต์แวร์ (นานาชาติ)',
    requesterName: 'รศ.ดร. อนันต์ วรคุณากร',
    requesterContact: 'anan.w@cmu.ac.th · ภายใน 2612',
    requestType: 'ขอโอนเปลี่ยนแปลงงบประมาณ',
    amount: 85000,
    reason: 'โอนหมวดค่าวัสดุคอมพิวเตอร์ไปหมวดครุภัณฑ์เครือข่าย 10Gbps เพิ่มเติมสำหรับห้อง CAMT 412',
    currentStage: 'budget_review',
    statusBadge: 'รอตรวจงบประมาณ',
    needsActionFrom: 'budget_officer',
    daysPending: 2,
    updatedAt: '27 พ.ย. 2569 · 10:24 น.',
    sourceSystem: 'ระบบคำขอ CAMT Navigator + CMU ERP',
    fund3D: '0201001 · 69222D532C00101',
    officerNote: 'กำลังตรวจสอบความสอดคล้องรหัสหมวดรายจ่าย 3D',
  },
  {
    id: 'REQ-2569-013',
    projectCode: 'PRJ-2569-DII02',
    projectTitle: 'อบรมเชิงปฏิบัติการ Smart Robotics Integration & Industrial IoT',
    deptCode: 'BSC-DII',
    deptName: 'ป.ตรี หลักสูตรบูรณาการอุตสาหกรรมดิจิทัล',
    requesterName: 'อ.ดร. ธีรภัทร์ ภัทรชัย',
    requesterContact: 'teerapat.p@cmu.ac.th · ภายใน 2634',
    requestType: 'ขอเบิกจ่าย / ตรวจรับงวดงาน',
    amount: 145000,
    reason: 'ตรวจรับชุดเซนเซอร์ IoT และแขนกลฝึกปฏิบัติการงวดที่ 2 (ส่งมอบครบ 100%)',
    currentStage: 'procurement_check',
    statusBadge: 'รอพัสดุ/บัญชีตรวจ',
    needsActionFrom: 'budget_officer',
    daysPending: 4,
    updatedAt: '26 พ.ย. 2569 · 16:10 น.',
    sourceSystem: 'CMU e-Procurement (PO-2569-029)',
    fund3D: '0201001 · 69222D532C00118',
    officerNote: 'ใบตรวจรับพัสดุครบถ้วน รอเทียบยอด PO เข้าบัญชี',
  },
  {
    id: 'REQ-2569-011',
    projectCode: 'PRJ-2569-STU01',
    projectTitle: 'กิจกรรมบ่มเพาะนักศึกษาผู้ประกอบการดิจิทัล (CAMT Startup Camp)',
    deptCode: 'EDU-02',
    deptName: 'หน่วยกิจการนักศึกษา & INTER UNIT',
    requesterName: 'ดร. นันทกร พรพิมล',
    requesterContact: 'nanthakorn.p@cmu.ac.th · ภายใน 2621',
    requestType: 'ขอเพิ่มงบประมาณ / งบกลาง',
    amount: 120000,
    reason: 'จำนวนนักศึกษาเข้าร่วม Hackathon เพิ่มจาก 120 เป็น 180 คน ขอรับการสนับสนุนค่าสถานที่และ Mentor',
    currentStage: 'budget_review',
    statusBadge: 'ขอเอกสารเพิ่มเติม',
    needsActionFrom: 'project_owner',
    daysPending: 5,
    updatedAt: '26 พ.ย. 2569 · 15:40 น.',
    sourceSystem: 'ระบบคำขอ CAMT Navigator',
    fund3D: '0201001 · 69222D532C00084',
    officerNote: 'ขอแนบประมาณการค่าใช้จ่ายรายหัว และใบเสนอราคาสถานที่เพิ่มเติม (แจ้งเจ้าหน้าที่งบได้ทาง Teams)',
  },
  {
    id: 'REQ-2569-009',
    projectCode: 'PRJ-2569-RES01',
    projectTitle: 'ศูนย์วิจัยเทคโนโลยีภาษาธรรมชาติและการประมวลผลปัญญาประดิษฐ์ (NLP-Lab)',
    deptCode: 'RES-01',
    deptName: 'หน่วยวิจัย',
    requesterName: 'ศ.ดร. สมชาย มงคลศิลป์',
    requesterContact: 'somchai.m@cmu.ac.th · ภายใน 2640',
    requestType: 'ขยายระยะเวลาดำเนินงาน',
    amount: 0,
    reason: 'ขอขยายระยะเวลาดำเนินงานถึง 30 ก.ย. 2569 เนื่องจากรอการจัดส่ง GPU Workstation จากต่างประเทศ',
    currentStage: 'budget_review',
    statusBadge: 'รอตรวจงบประมาณ',
    needsActionFrom: 'budget_officer',
    daysPending: 3,
    updatedAt: '25 พ.ย. 2569 · 13:15 น.',
    sourceSystem: 'ระบบคำขอ CAMT Navigator · รอเจ้าหน้าที่งบอนุมัติ',
    fund3D: '0201001 · 69222D532C00052',
    officerNote: 'เจ้าหน้าที่งบกำลังตรวจสอบวันปิดงบประมาณและการกันเงินข้ามปี เพื่อพิจารณาอนุมัติเข้า CMU ERP',
  },
  {
    id: 'REQ-2569-006',
    projectCode: '2569-DG-P1-001',
    projectTitle: 'โครงการศึกษาดูงานนักศึกษาชั้นปีที่ 3 สาขาวิชาดิจิทัลเกม ประจำปีการศึกษา 2568',
    deptCode: 'BSC-DG',
    deptName: 'ป.ตรี หลักสูตรดิจิทัลเกม',
    requesterName: 'ผศ.ดร. ธีรวัฒน์ กำเนิดศิริ',
    requesterContact: 'theerawat.k@cmu.ac.th · ภายใน 2619',
    requestType: 'ขอเบิกจ่าย / ตรวจรับงวดงาน',
    amount: 310440,
    reason: 'เบิกจ่ายค่าพาหนะและที่พักศึกษาดูงานบริษัทเกมในกรุงเทพมหานคร (PO-2569-DG01)',
    currentStage: 'erp_cleared',
    statusBadge: 'บันทึก CMU ERP สำเร็จ',
    needsActionFrom: 'project_owner',
    daysPending: 0,
    updatedAt: '24 พ.ย. 2569 · 11:05 น.',
    sourceSystem: 'CMU ERP + GFMIS Cleared (PO-2569-DG01)',
    fund3D: '0201001 · 69222D532C00120',
    officerNote: 'โอนจ่ายเรียบร้อย เลขที่เอกสาร ERP #FM-69-0412',
  },
];

export interface SupportTeamMember {
  id: string;
  name: string;
  role: string;
  scope: string;
  phone: string;
  email: string;
  channel: string;
  office: string;
  sla: string;
  isLead?: boolean;
}

export const BUDGET_TEAM_CONTACTS: SupportTeamMember[] = [
  {
    id: 'nammon',
    name: 'เจ้าหน้าที่งบ (หัวหน้าทีมงบประมาณ)',
    role: 'หัวหน้างานบริหารงบประมาณและแผนการเงิน',
    scope: 'ให้คำปรึกษาโอนเปลี่ยนแปลงงบ ของบกลาง การกันเงิน และติดตามสถานะคำขอทุกขั้น',
    phone: '053-942649 (ภายใน 2649)',
    email: 'nammon.fin@camt.cmu.ac.th',
    channel: 'MS Teams: @nammon.camt · LINE OA: @camt-budget',
    office: 'ห้องงานการเงินและงบประมาณ ชั้น 1 อาคาร CAMT',
    sla: 'ตอบกลับภายใน 1 วันทำการ',
    isLead: true,
  },
  {
    id: 'procurement',
    name: 'ทีมงานพัสดุและจัดซื้อจัดจ้าง',
    role: 'เจ้าหน้าที่พัสดุ CAMT',
    scope: 'ออกเลขใบสั่งซื้อ (PO) ตรวจรับพัสดุ/ครุภัณฑ์ และเอกสาร TOR ในระบบ CMU e-Procurement',
    phone: '053-942651 (ภายใน 2651)',
    email: 'procurement@camt.cmu.ac.th',
    channel: 'MS Teams: CAMT Procurement Desk',
    office: 'ห้องงานพัสดุ ชั้น 1 อาคาร CAMT',
    sla: 'ตรวจรับเอกสารภายใน 2 วันทำการ',
  },
  {
    id: 'accounting',
    name: 'ทีมบัญชีและการเบิกจ่าย CMU ERP',
    role: 'นักวิชาการเงินและบัญชี',
    scope: 'ตรวจสอบใบสำคัญเบิกจ่าย เคลียร์เงินยืมทดรองจ่าย และโอนจ่ายผ่าน CMU ERP / GFMIS',
    phone: '053-942650 (ภายใน 2650)',
    email: 'finance@camt.cmu.ac.th',
    channel: 'MS Teams: CAMT Finance & Accounting',
    office: 'ห้องงานการเงินและบัญชี ชั้น 1 อาคาร CAMT',
    sla: 'โอนจ่ายภายใน 3-5 วันทำการหลังเอกสารครบ',
  },
];

export interface DeptCoordinatorInfo {
  deptCode: string;
  coordinatorName: string;
  position: string;
  email: string;
  ext: string;
  lastContacted: string;
}

export const DEPT_COORDINATOR_MAP: Record<string, DeptCoordinatorInfo> = {
  'BSC-SE': { deptCode: 'BSC-SE', coordinatorName: 'รศ.ดร. อนันต์ วรคุณากร', position: 'ประธานหลักสูตร SE', email: 'anan.w@cmu.ac.th', ext: '2612', lastContacted: '27 พ.ย. 2569' },
  'BSC-DG': { deptCode: 'BSC-DG', coordinatorName: 'ผศ.ดร. ธีรวัฒน์ กำเนิดศิริ', position: 'หัวหน้าโครงการ DG', email: 'theerawat.k@cmu.ac.th', ext: '2619', lastContacted: '24 พ.ย. 2569' },
  'BSC-DII': { deptCode: 'BSC-DII', coordinatorName: 'อ.ดร. ธีรภัทร์ ภัทรชัย', position: 'อาจารย์ผู้รับผิดชอบ DII', email: 'teerapat.p@cmu.ac.th', ext: '2634', lastContacted: '26 พ.ย. 2569' },
  'RES-01': { deptCode: 'RES-01', coordinatorName: 'ศ.ดร. สมชาย มงคลศิลป์', position: 'หัวหน้าหน่วยวิจัย', email: 'somchai.m@cmu.ac.th', ext: '2640', lastContacted: '25 พ.ย. 2569' },
  'RES-02': { deptCode: 'RES-02', coordinatorName: 'ผศ.ดร. นันทกร อินเตอร์', position: 'หัวหน้าวิเทศสัมพันธ์', email: 'inter@camt.cmu.ac.th', ext: '2642', lastContacted: '22 พ.ย. 2569' },
  'EDU-01': { deptCode: 'EDU-01', coordinatorName: 'คุณพิมพ์ชนก ศรีวิชัย', position: 'นักวิชาการศึกษา', email: 'edu.admin@camt.cmu.ac.th', ext: '2605', lastContacted: '20 พ.ย. 2569' },
  'EDU-02': { deptCode: 'EDU-02', coordinatorName: 'ดร. นันทกร พรพิมล', position: 'ผู้ดูแลกิจการนักศึกษา', email: 'nanthakorn.p@cmu.ac.th', ext: '2621', lastContacted: '26 พ.ย. 2569' },
  'FIN-01': { deptCode: 'FIN-01', coordinatorName: 'เจ้าหน้าที่งบ · ทีมการเงิน', position: 'หัวหน้างานงบประมาณ', email: 'finance@camt.cmu.ac.th', ext: '2649', lastContacted: 'วันนี้' },
  'FIN-02': { deptCode: 'FIN-02', coordinatorName: 'คุณศิริพร พัสดุ', position: 'หัวหน้างานพัสดุ', email: 'procurement@camt.cmu.ac.th', ext: '2651', lastContacted: 'วันนี้' },
};

export const getCoordinatorForDept = (deptCode: string, deptName: string): DeptCoordinatorInfo => {
  if (DEPT_COORDINATOR_MAP[deptCode]) return DEPT_COORDINATOR_MAP[deptCode];
  return {
    deptCode,
    coordinatorName: `ผู้ประสานงาน ${deptCode}`,
    position: deptName,
    email: `${deptCode.toLowerCase()}@camt.cmu.ac.th`,
    ext: '2600',
    lastContacted: 'อัปเดตล่าสุด 25 พ.ย. 2569',
  };
};
