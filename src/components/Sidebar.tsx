import React, { useState } from 'react';
import {
  Activity,
  BedDouble,
  Bell,
  ChevronUp,
  ClipboardList,
  Cpu,
  CreditCard,
  Eye,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Pill,
  Radio,
  UserCheck,
  Users,
} from 'lucide-react';
import { FacilityScale } from '../types';

type StaffMember = { id: string; name: string; dept: string };

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  systemHealth: number;
  firebaseSynced: boolean;
  setFirebaseSynced: (synced: boolean) => void;
  totalAlerts: number;
  userRole?: 'admin' | 'clinical';
  facilityScale?: FacilityScale;
  onLogout?: () => void;
  currentDoctor?: StaffMember;
  availableDoctors?: StaffMember[];
  setCurrentDoctor?: (doc: StaffMember) => void;
  sessionDisplayName?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  firebaseSynced,
  setFirebaseSynced,
  totalAlerts,
  userRole = 'clinical',
  facilityScale = 'small-hospital',
  onLogout,
  currentDoctor,
  availableDoctors = [],
  setCurrentDoctor,
  sessionDisplayName,
}) => {
  const [showDocMenu, setShowDocMenu] = useState(false);

  const clinicalItems = [
    { id: 'bed-console', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'patients', label: 'Patient Directory', icon: ClipboardList },
    { id: 'ward', label: 'Ward Surveillance', icon: Radio },
    { id: 'ecg-live', label: 'ECG Telemetry', icon: Activity },
    { id: 'meds', label: 'Medications', icon: Pill },
    { id: 'staff', label: 'Care Team & RFID', icon: Users },
    { id: 'alerts', label: 'Incident Registry', icon: Bell, count: totalAlerts },
    { id: 'hardware', label: 'ESP32 & Sensors', icon: Cpu },
    { id: 'sensors', label: 'Cloud Telemetry', icon: Eye },
  ];

  const adminItems = [
    { id: 'bed-console', label: 'Admissions & Beds', icon: BedDouble },
    { id: 'admin-billing', label: 'Billing & Payments', icon: CreditCard },
    { id: 'patients', label: 'Patient Directory', icon: ClipboardList },
    { id: 'meds', label: 'Medication Schedule', icon: Pill },
    { id: 'alerts', label: 'SOS Alerts', icon: Bell, count: totalAlerts },
    { id: 'staff', label: 'Staff & RFID Logs', icon: Users },
    { id: 'hardware', label: 'Devices & Sheets', icon: Cpu },
  ];

  const items = userRole === 'admin' ? adminItems : clinicalItems;
  const scaleLabel =
    facilityScale === 'home-clinic'
      ? 'Home Clinic'
      : facilityScale === 'multi-ward'
        ? 'Multi-Ward'
        : 'Small Hospital';

  const initials =
    userRole === 'admin'
      ? 'AD'
      : (currentDoctor?.name || sessionDisplayName || 'DR')
          .replace(/^(Dr\.|Nurse)\s*/i, '')
          .slice(0, 2)
          .toUpperCase();

  const renderBtn = (item: (typeof items)[number]) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    return (
      <button
        key={item.id}
        onClick={() => setActiveTab(item.id)}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition-all text-left btn-anim-nav ${
          isActive
            ? 'skeuo-btn-primary font-medium'
            : 'text-slate-600 hover:bg-white/60 hover:text-slate-900 font-normal'
        }`}
      >
        <span className="flex items-center gap-2.5 truncate">
          <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
          <span className="truncate">{item.label}</span>
        </span>
        {item.count && item.count > 0 ? (
          <span
            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full leading-none ${
              isActive ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-700'
            }`}
          >
            {item.count}
          </span>
        ) : null}
      </button>
    );
  };

  return (
    <nav className="w-56 glass-sidebar flex flex-col h-full shrink-0 select-none" id="hospital-sidebar">
      {/* Brand */}
      <div className="px-4 h-14 flex items-center gap-2.5 border-b border-teal-100/80">
        <div className="w-8 h-8 rounded-lg skeuo-btn-primary flex items-center justify-center text-white shrink-0">
          <HeartPulse className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-slate-900 leading-tight truncate">Karuna OS</div>
          <div className="text-[11px] text-teal-700/80 font-medium leading-tight truncate">
            {scaleLabel} · {userRole === 'admin' ? 'Admin' : 'Clinical'}
          </div>
        </div>
      </div>

      {/* Continuous Navigation Sequence + Natural Breathing Space Below */}
      <div className="flex-1 px-3 py-3 overflow-y-auto flex flex-col">
        <div className="space-y-1">{items.map(renderBtn)}</div>
        <div className="flex-1 min-h-4" />
      </div>

      {/* Bottom-Left Login Profile + Cloud Sync + Sign Out */}
      <div className="p-3 border-t border-teal-100/80 space-y-2 relative">
        <button
          type="button"
          onClick={() => setFirebaseSynced(!firebaseSynced)}
          className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg skeuo-well btn-anim-skew text-xs transition-colors group"
          title="Firebase cloud connection state"
        >
          <span className="text-slate-500 group-hover:text-slate-200 transition-colors">Cloud Sync</span>
          <span className="flex items-center gap-1.5 font-medium text-slate-700 group-hover:text-white transition-colors">
            <span className={`w-2 h-2 rounded-full ${firebaseSynced ? 'skeuo-led-green' : 'skeuo-led-amber'}`} />
            {firebaseSynced ? 'Connected' : 'Local'}
          </span>
        </button>

        {/* Attending Staff / Admin Identity directly above Sign Out */}
        {userRole === 'admin' ? (
          <div className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg skeuo-well">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-sm flex items-center justify-center text-xs font-semibold shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800 truncate">
                {sessionDisplayName || 'Admin Office'}
              </div>
              <div className="text-[11px] text-slate-500 truncate">Operations &amp; Billing</div>
            </div>
          </div>
        ) : (
          currentDoctor && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowDocMenu(!showDocMenu)}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg skeuo-well hover:opacity-95 transition-all text-left"
                title="Switch Attending Staff"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-sm flex items-center justify-center text-xs font-semibold shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">{currentDoctor.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{currentDoctor.dept}</div>
                  </div>
                </div>
                <ChevronUp
                  className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${
                    showDocMenu ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showDocMenu && availableDoctors.length > 0 && setCurrentDoctor && (
                <div className="absolute left-0 right-0 bottom-full mb-2 bg-white border border-slate-200 rounded-xl shadow-lg z-50 py-1 divide-y divide-slate-100">
                  <div className="px-3 py-1.5 text-[11px] font-medium text-slate-400">Switch Attending Staff</div>
                  {availableDoctors.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => {
                        setCurrentDoctor(doc);
                        setShowDocMenu(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between btn-anim-nav ${
                        doc.id === currentDoctor.id
                          ? 'bg-slate-100 text-slate-900 font-semibold'
                          : 'hover:bg-slate-50 text-slate-600'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{doc.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">{doc.dept}</div>
                      </div>
                      {doc.id === currentDoctor.id && <UserCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        )}

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-[13px] text-slate-700 skeuo-btn btn-anim-fly font-medium"
          >
            <span className="btn-fly-circle">
              <LogOut className="w-3 h-3 btn-fly-icon" />
              <LogOut className="w-3 h-3 btn-fly-icon btn-fly-icon-copy" />
            </span>
            <span>Sign Out</span>
          </button>
        )}
      </div>
    </nav>
  );
};
