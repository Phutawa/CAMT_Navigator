import { useState, useEffect, useRef } from 'react';
import { AVATAR_IMG, ProjectItem } from '../data/mockData';
import { ROLE_PROFILES, UserRole } from '../data/roleData';
import { NavTab } from './Sidebar';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  syncTime?: string;
  onRefreshSync?: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate?: (tab: NavTab) => void;
  projects?: ProjectItem[];
  onSelectProject?: (project: ProjectItem) => void;
  currentRole: UserRole;
  onChangeRole: (role: UserRole) => void;
}

export const Header = ({
  searchQuery,
  onSearchChange,
  syncTime = '5 นาทีที่แล้ว',
  onRefreshSync,
  isCollapsed,
  onNavigate,
  projects = [],
  onSelectProject,
  currentRole,
  onChangeRole,
}: HeaderProps) => {
  const [showNotif, setShowNotif] = useState(false);
  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotif(false);
      }
      if (roleRef.current && !roleRef.current.contains(event.target as Node)) {
        setShowRoleMenu(false);
      }
    };

    if (showNotif || showRoleMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotif, showRoleMenu]);

  const handleNotificationClick = (tab: NavTab) => {
    if (onNavigate) onNavigate(tab);
    setShowNotif(false);
  };

  const activeRoleProfile = ROLE_PROFILES[currentRole];
  const roleOrder: UserRole[] = ['budget_officer', 'executive', 'project_owner'];

  const suggestions = projects
    .filter(
      (p) =>
        localSearch.trim() !== '' &&
        (p.title.toLowerCase().includes(localSearch.toLowerCase()) ||
          p.code.toLowerCase().includes(localSearch.toLowerCase()) ||
          p.category.toLowerCase().includes(localSearch.toLowerCase()))
    )
    .slice(0, 5);

  const handleSearchSubmit = (query: string = localSearch) => {
    setLocalSearch(query);
    onSearchChange(query);
    setShowSuggestions(false);
  };

  return (
    <header
      className={`fixed top-0 right-0 h-20 bg-[#f7f9ff]/90 backdrop-blur-md shadow-[0_1px_8px_rgba(0,0,0,0.03)] z-40 border-b border-[#ddc1b2]/30 transition-all duration-300 ease-in-out ${
        isCollapsed ? 'left-20' : 'left-64'
      }`}
    >
      <div className="h-20 w-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
        {/* Search Bar */}
        <div className="flex-1 max-w-lg flex items-center gap-3 min-w-0">
          <div className="relative flex items-center flex-1 z-40">
            <span className="material-symbols-outlined absolute left-3.5 text-[#79564b] text-[20px]">
              search
            </span>
            <input
              value={localSearch}
              onChange={(e) => {
                setLocalSearch(e.target.value);
                setShowSuggestions(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSearchSubmit();
              }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              className="w-full pl-11 pr-[96px] py-2 rounded-xl bg-white text-[#181c20] placeholder:text-[#8a7265] text-[0.875rem] outline-none shadow-xs border border-[#ddc1b2]/50 focus:border-[#e87722] focus:ring-2 focus:ring-[#e87722]/20 transition-all"
              placeholder="ค้นหาโครงการ, หมวดงบประมาณ, รหัสกิจกรรม..."
              type="text"
            />
            <div className="absolute right-2 flex items-center gap-1">
              {localSearch && (
                <button
                  onClick={() => {
                    setLocalSearch('');
                    onSearchChange('');
                  }}
                  className="p-1 flex items-center text-[#79564b] hover:text-[#181c20] cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              )}
              <button
                onClick={() => handleSearchSubmit()}
                className="bg-[#e87722] text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-[#994700] shadow-sm transition-colors cursor-pointer"
              >
                ค้นหา
              </button>
            </div>

            {/* Suggestions Dropdown */}
            {showSuggestions && localSearch && suggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-lg border border-[#ddc1b2]/40 overflow-hidden">
                {suggestions.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      if (onSelectProject) {
                        onSelectProject(p);
                      } else {
                        handleSearchSubmit(p.title);
                      }
                      setShowSuggestions(false);
                      setLocalSearch('');
                      onSearchChange('');
                    }}
                    className="px-4 py-3 border-b border-[#ebeef3] hover:bg-[#f7f9ff] cursor-pointer flex flex-col"
                  >
                    <span className="text-sm font-bold text-[#181c20] truncate">{p.title}</span>
                    <span className="text-[11px] text-[#79564b] mt-0.5">
                      รหัส: {p.code} • กลุ่ม: {p.category}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Info & Actions */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Role Switcher Button + Dropdown */}
          <div className="relative" ref={roleRef}>
            <button
              onClick={() => setShowRoleMenu((v) => !v)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border shadow-xs transition-all cursor-pointer ${activeRoleProfile.accentBg} ${activeRoleProfile.accentBorder} hover:shadow-sm`}
              data-tooltip="คลิกเพื่อสลับมุมมองบทบาทผู้ใช้งาน"
            >
              <span className={`material-symbols-outlined text-[18px] ${activeRoleProfile.accentText}`}>
                {activeRoleProfile.icon}
              </span>
              <div className="flex flex-col text-left leading-tight">
                <span className="text-[10px] font-bold text-[#79564b] hidden sm:block">
                  บทบาทที่กำลังดู
                </span>
                <span className={`text-xs font-extrabold ${activeRoleProfile.accentText}`}>
                  {activeRoleProfile.label}
                </span>
              </div>
              <span className={`material-symbols-outlined text-[18px] ${activeRoleProfile.accentText}`}>
                swap_horiz
              </span>
            </button>

            {showRoleMenu && (
              <div className="absolute top-full right-0 mt-2.5 w-80 sm:w-96 bg-white rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.14)] border border-[#ddc1b2]/50 overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#ebeef3] bg-[#f7f9ff] flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#181c20] flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[#e87722] text-[18px]">
                        manage_accounts
                      </span>
                      เปลี่ยนบทบาทผู้ใช้งาน (Switch Role)
                    </h3>
                    <p className="text-[11px] text-[#79564b]">
                      เลือกมุมมองเพื่อดูข้อมูลและเครื่องมือตามหน้าที่รับผิดชอบ
                    </p>
                  </div>
                </div>

                <div className="p-2.5 space-y-2">
                  {roleOrder.map((roleKey) => {
                    const role = ROLE_PROFILES[roleKey];
                    const isSelected = currentRole === roleKey;
                    return (
                      <button
                        key={roleKey}
                        onClick={() => {
                          onChangeRole(roleKey);
                          setShowRoleMenu(false);
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? `${role.accentBg} ${role.accentBorder} ring-1 ring-[#e87722]/30`
                            : 'bg-white border-[#ebeef3] hover:bg-[#f7f9ff]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center ${role.accentBg} ${role.accentText}`}
                            >
                              <span className="material-symbols-outlined text-[18px]">{role.icon}</span>
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-extrabold text-[#181c20]">
                                  {role.label}
                                </span>
                                {roleKey === 'budget_officer' && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#e87722] text-white text-[9px] font-bold">
                                    ทีมพี่น้ำมน
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#79564b]">{role.userName}</p>
                            </div>
                          </div>
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-[#1d5031] text-[10px] font-extrabold border border-[#366847]/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#366847]"></span>
                              ใช้งานอยู่
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#564337] mt-2 leading-relaxed">
                          {role.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Fiscal Year Date Range */}
          <div className="hidden xl:flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-[#ddc1b2]/50 shadow-xs">
            <span className="material-symbols-outlined text-[#e87722] text-[18px]">date_range</span>
            <div className="flex flex-col text-left">
              <span className="text-[10px] text-[#79564b] leading-tight font-bold">
                ปีงบประมาณ 2569 (CAMT)
              </span>
              <span className="text-[0.72rem] text-[#181c20] font-bold">
                01 ต.ค. 2568 - 30 ก.ย. 2569
              </span>
            </div>
          </div>

          {/* Auto Sync Pill */}
          <div className="hidden 2xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#366847]/10 border border-[#366847]/30">
            <span className="w-2 h-2 rounded-full bg-[#366847] animate-pulse"></span>
            <span className="text-[0.6875rem] text-[#366847] font-extrabold uppercase">
              CMU ERP Synced
            </span>
          </div>

          {/* Refresh sync */}
          <button
            onClick={onRefreshSync}
            className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#ddc1b2]/50 shadow-xs text-[0.75rem] text-[#564337] hover:bg-[#ebeef3] transition-colors cursor-pointer"
            data-tooltip="กดเพื่ออัปเดตข้อมูลล่าสุด"
          >
            <span className="material-symbols-outlined text-[16px] text-[#e87722]">sync</span>
            <span>
              ซิงก์: <strong className="text-[#181c20]">{syncTime}</strong>
            </span>
          </button>

          {/* Notification Button */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => setShowNotif(!showNotif)}
              className="relative w-10 h-10 rounded-xl bg-white flex items-center justify-center text-[#564337] hover:text-[#181c20] hover:bg-[#ebeef3] shadow-xs border border-[#ddc1b2]/40 transition-colors cursor-pointer"
              data-tooltip="การแจ้งเตือน"
            >
              <span className="material-symbols-outlined text-[22px]">notifications</span>
              <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#e87722] ring-2 ring-white"></span>
            </button>

            {/* Dropdown */}
            {showNotif && (
              <div className="absolute top-full right-0 mt-3 w-80 bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-[#ddc1b2]/30 overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#ebeef3] flex justify-between items-center bg-[#f7f9ff]">
                  <h3 className="font-bold text-[#181c20] text-sm">การแจ้งเตือน</h3>
                  <span className="text-[10px] bg-[#e87722]/10 text-[#e87722] font-bold px-2 py-0.5 rounded-full">
                    2 ใหม่
                  </span>
                </div>
                <div className="max-h-[300px] overflow-y-auto">
                  <div
                    onClick={() =>
                      handleNotificationClick(
                        currentRole === 'budget_officer' ? 'budget_officer' : 'disbursement'
                      )
                    }
                    className="px-4 py-3 border-b border-[#ebeef3] hover:bg-[#f7f9ff] cursor-pointer transition-colors relative"
                  >
                    <span className="absolute top-4 left-2 w-1.5 h-1.5 rounded-full bg-[#e87722]"></span>
                    <div className="pl-3">
                      <p className="text-xs text-[#181c20] font-bold">
                        มีคำขอโอนงบ REQ-2569-014 รอตรวจสอบ
                      </p>
                      <p className="text-[11px] text-[#564337] mt-1">
                        ที่มา: ระบบคำขอ CAMT Navigator • อยู่ขั้นทีมพี่น้ำมนตรวจเช็กรหัส 3D
                      </p>
                      <p className="text-[10px] text-[#79564b] mt-1.5">10 นาทีที่แล้ว</p>
                    </div>
                  </div>
                  <div
                    onClick={() => handleNotificationClick('disbursement')}
                    className="px-4 py-3 border-b border-[#ebeef3] hover:bg-[#f7f9ff] cursor-pointer transition-colors relative"
                  >
                    <span className="absolute top-4 left-2 w-1.5 h-1.5 rounded-full bg-[#e87722]"></span>
                    <div className="pl-3">
                      <p className="text-xs text-[#181c20] font-bold">PO #041 รอการตรวจรับ</p>
                      <p className="text-[11px] text-[#564337] mt-1">
                        ที่มา: CMU e-Procurement • ส่งมอบครบ 80% รอตรวจรับงวดงาน
                      </p>
                      <p className="text-[10px] text-[#79564b] mt-1.5">1 ชั่วโมงที่แล้ว</p>
                    </div>
                  </div>
                  <div
                    onClick={() =>
                      handleNotificationClick(
                        currentRole === 'budget_officer'
                          ? 'budget_officer'
                          : currentRole === 'project_owner'
                            ? 'project_owner'
                            : 'overview'
                      )
                    }
                    className="px-4 py-3 hover:bg-[#f7f9ff] cursor-pointer transition-colors opacity-70"
                  >
                    <div className="pl-3">
                      <p className="text-xs text-[#181c20] font-bold">ซิงก์ฐานข้อมูล CMU ERP สำเร็จ</p>
                      <p className="text-[11px] text-[#564337] mt-1">
                        อัปเดตยอดเบิกจ่ายจริงและยอดผูกพัน PO ล่าสุดครบ 186 โครงการ
                      </p>
                      <p className="text-[10px] text-[#79564b] mt-1.5">เมื่อวาน 14:30 น.</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Profile Thumbnail */}
          <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#ddc1b2]/40">
            <img
              alt="Profile"
              className="w-9 h-9 rounded-full object-cover ring-2 ring-[#e87722]/30"
              src={AVATAR_IMG}
            />
          </div>
        </div>
      </div>
    </header>
  );
};
