import React from 'react';
import { Activity, ShieldCheck, Cpu, Users, Bell, Pill, Clock, ClipboardList, Database, LayoutDashboard, Eye, Radio } from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  systemHealth: number;
  firebaseSynced: boolean;
  setFirebaseSynced: (synced: boolean) => void;
  totalAlerts: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  systemHealth,
  firebaseSynced,
  setFirebaseSynced,
  totalAlerts,
}) => {
  const menuItems = [
    { id: 'bed-console', label: 'Bedside Terminal Screen', icon: Radio, category: 'Active Unit Console' },
    { id: 'dashboard', label: 'Central Dashboard', icon: LayoutDashboard, category: 'Main Menu' },
    { id: 'patients', label: 'Patient Directory', icon: ClipboardList, category: 'Main Menu' },
    { id: 'ward', label: 'Ward Monitoring', icon: Activity, category: 'Main Menu' },
    { id: 'staff', label: 'Staff Management', icon: Users, category: 'Main Menu' },
    { id: 'ecg-live', label: 'Live ECG Waveforms', icon: Activity, category: 'Main Menu' },
    
    { id: 'hardware', label: 'ESP32 & Sensors', icon: Cpu, category: 'Infrastructure' },
    { id: 'sensors', label: 'IoT Sensor Telemetry', icon: Eye, category: 'Infrastructure' },
    { id: 'meds', label: 'Medicine Logs', icon: Pill, category: 'Infrastructure' },
    { id: 'alerts', label: 'Alerts Center', icon: Bell, category: 'Infrastructure', count: totalAlerts },
  ];

  const categories = ['Active Unit Console', 'Main Menu', 'Infrastructure'];

  return (
    <nav className="w-56 bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800 h-full shrink-0 select-none" id="hospital-sidebar">
      {/* Brand Header */}
      <div className="p-4 flex items-center gap-2 border-b border-slate-800 bg-slate-950">
        <div className="w-8 h-8 bg-indigo-600 rounded flex items-center justify-center font-bold text-white shadow-md shadow-indigo-500/20">K</div>
        <div className="flex flex-col">
          <span className="text-xs font-black text-white tracking-widest leading-none">KARUNA HOSPICE</span>
          <span className="text-[8px] text-indigo-400 font-mono font-bold tracking-wider mt-1 uppercase">Palliative Care</span>
        </div>
      </div>

      {/* Scroller Links */}
      <div className="flex-1 py-3 overflow-y-auto space-y-1">
        {categories.map((cat) => (
          <div key={cat} className="space-y-0.5">
            <div className="px-4 py-1.5 text-[9px] uppercase tracking-widest text-slate-500 font-bold">
              {cat}
            </div>
            {menuItems
              .filter((item) => item.category === cat)
              .map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between px-4 py-2 text-xs transition-all relative group text-left ${
                      isActive
                        ? 'bg-blue-600/10 text-blue-400 border-r-4 border-blue-600 font-semibold'
                        : 'hover:bg-slate-800/60 hover:text-white text-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
                      <span>{item.label}</span>
                    </div>
                    {item.count && item.count > 0 ? (
                      <span className="text-[9px] bg-rose-600 text-white font-black px-1.5 py-0.5 rounded-full leading-none animate-pulse">
                        {item.count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
          </div>
        ))}
      </div>

      {/* Network & Connection Footer */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/20 flex flex-col gap-2">
        <div 
          onClick={() => setFirebaseSynced(!firebaseSynced)}
          className="flex items-center justify-between gap-2 text-[10px] cursor-pointer hover:bg-slate-800/40 p-1 rounded transition-colors"
          title="Click to toggle Firebase simulation sync state"
        >
          <div className="flex items-center gap-1.5 opacity-80">
            <Database className="w-3.5 h-3.5 text-blue-400" />
            <span className="text-slate-400">Firebase Connectivity</span>
          </div>
          <div className="flex items-center gap-1">
            <div className={`w-2 h-2 rounded-full ${firebaseSynced ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></div>
            <span className={firebaseSynced ? 'text-emerald-400 font-bold' : 'text-rose-400'}>
              {firebaseSynced ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-[9px] text-slate-500 px-1">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-slate-500" /> Sec: TLS 1.3
          </span>
          <span className="font-mono">PING: 18ms</span>
        </div>
      </div>
    </nav>
  );
};
