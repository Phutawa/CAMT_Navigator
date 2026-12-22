import { INITIAL_DEPARTMENTS, ProjectItem } from './mockData';

export interface UnitHeadWorkgroup {
  id: string;
  label: string;
  codes: string[];
}

export const UNIT_HEAD_WORKGROUPS: UnitHeadWorkgroup[] = [
  { id: 'general', label: 'งานบริหารทั่วไป', codes: ['ADM-01', 'ADM-02', 'ADM-03', 'ADM-04', 'CEN'] },
  { id: 'finance', label: 'งานการเงิน การคลังและพัสดุ', codes: ['FIN-01', 'FIN-02'] },
  { id: 'planning', label: 'งานนโยบายและแผน และประกันคุณภาพการศึกษา', codes: ['PLN-01', 'STR'] },
  { id: 'research', label: 'งานบริหารงานวิจัยและวิเทศสัมพันธ์', codes: ['RES-01', 'RES-02', 'DITC'] },
  {
    id: 'education',
    label: 'งานบริการการศึกษาและพัฒนาคุณภาพนักศึกษา',
    codes: INITIAL_DEPARTMENTS
      .filter((department) => /^(EDU|BSC|MST|PHD)-/.test(department.code) || department.code === 'ACA')
      .map((department) => department.code),
  },
];

export const getUnitHeadWorkgroup = (groupId: string) =>
  UNIT_HEAD_WORKGROUPS.find((group) => group.id === groupId) || UNIT_HEAD_WORKGROUPS[0];

export const getUnitHeadProjects = (projects: ProjectItem[], groupId: string) => {
  const group = getUnitHeadWorkgroup(groupId);
  return projects.filter((project) => group.codes.some((code) => project.dept.includes(`(${code})`)));
};
