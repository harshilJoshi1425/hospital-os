import React, { useEffect, useState } from 'react';
import { Bell, BedDouble, CheckCircle2, ChevronDown, Cpu, Pause, Play } from 'lucide-react';
import { Bed, FacilityScale, HardwareTelemetry } from '../types';
import { ThemeToggle } from './ThemeToggle';

interface HeaderProps {
  systemHealth: number;
  activeEmergency: string | null;
  onTriggerRandomVitals: () => void;
  isSimulating: boolean;
  focusedBedId: string;
  onFocusedBedChange: (bedId: string) => void;
  beds: Bed[];
  hardwareTelemetry?: HardwareTelemetry[];
  userRole?: 'admin' | 'clinical';
  facilityScale?: FacilityScale;
  onFacilityScaleChange?: (scale: FacilityScale) => void;
  onOpenAlerts?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeEmergency,
  onTriggerRandomVitals,
  isSimulating,
  focusedBedId,
  onFocusedBedChange,
  beds,
  hardwareTelemetry = [],
  userRole = 'clinical',
  facilityScale = 'small-hospital',
  onFacilityScaleChange,
  onOpenAlerts,
}) => {
  const [showBedMenu, setShowBedMenu] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  const activeFocusBed = beds.find((b) => b.id === focusedBedId) || beds[0];
  const paddedBed = `BED${focusedBedId.padStart(2, '0')}`;
  const connectedNode = hardwareTelemetry.find(
    (t) =>
      t.bedId === focusedBedId ||
      t.nodeId === paddedBed ||
      t.nodeId === `BED${focusedBedId}` ||
      (focusedBedId === '1' && t.nodeId === 'NODE-01')
  );
  const updatedMs = connectedNode?.updatedAt ? Date.parse(connectedNode.updatedAt) : NaN;
  const isNodeLive = Boolean(connectedNode && !Number.isNaN(updatedMs) && nowMs - updatedMs < 35000);

  return (
    <header className="h-14 glass-topbar flex items-center justify-between px-6 shrink-0 z-10" id="hospital-header">
      {/* Left: Title & Bed Focus / Facility Selector */}
      <div className="flex items-center gap-4 min-w-0">
        <div className="hidden md:block">
          <h1 className="text-sm font-semibold text-slate-900">
            {userRole === 'admin' ? 'Cancer Care Operations & Billing' : 'Cancer Care Clinical Surveillance'}
          </h1>
        </div>

        {userRole === 'admin' ? (
          onFacilityScaleChange && (
            <select
              value={facilityScale}
              onChange={(e) => onFacilityScaleChange(e.target.value as FacilityScale)}
              className="text-xs font-medium skeuo-btn text-slate-700 rounded-lg px-2.5 py-1.5 outline-none cursor-pointer"
              title="Deployment Scale"
            >
              <option value="home-clinic">Home Clinic (4 Beds)</option>
              <option value="small-hospital">Small Hospital (12 Beds)</option>
              <option value="multi-ward">Multi-Ward Hospital</option>
            </select>
          )
        ) : (
          <div className="relative">
            <button
              onClick={() => setShowBedMenu(!showBedMenu)}
              className="flex items-center gap-2 px-3 py-1.5 skeuo-btn btn-anim-jello text-slate-700 rounded-lg text-xs font-medium"
              id="header-bed-selector-btn"
            >
              <BedDouble className="w-3.5 h-3.5 text-teal-600" />
              <span>{activeFocusBed?.label}</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${showBedMenu ? 'rotate-180' : ''}`} />
            </button>

            {showBedMenu && (
              <div className="absolute left-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg w-60 z-50 py-1 divide-y divide-slate-100">
                <div className="px-3.5 py-2 text-[11px] font-medium text-slate-400">Select Monitored Bed</div>
                <div className="max-h-64 overflow-y-auto py-1">
                  {beds.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => {
                        onFocusedBedChange(b.id);
                        setShowBedMenu(false);
                      }}
                      className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between btn-anim-nav ${
                        b.id === focusedBedId ? 'bg-slate-100 text-slate-900 font-semibold' : 'hover:bg-slate-50 text-slate-600'
                      }`}
                    >
                      <div>
                        <span className="font-medium">{b.label}</span>
                        <span className="block text-[11px] text-slate-400">
                          {b.patientId ? 'Occupied' : 'Vacant'} · {b.ward}
                        </span>
                      </div>
                      {b.id === focusedBedId && <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Hardware Node Pill */}
        {isNodeLive ? (
          <div
            className="hidden sm:flex items-center gap-1.5 skeuo-well text-emerald-800 px-3 py-1 rounded-full text-xs font-medium"
            title={`ESP32 node ${connectedNode?.nodeId} streaming live`}
          >
            <span className="w-2 h-2 rounded-full skeuo-led-green" />
            <Cpu className="w-3.5 h-3.5 text-emerald-700" />
            <span>ESP32 {connectedNode?.nodeId} Live</span>
            {connectedNode?.wifiSignalStrength && (
              <span className="text-[11px] text-emerald-600">({connectedNode.wifiSignalStrength} dBm)</span>
            )}
          </div>
        ) : (
          <div
            className="hidden sm:flex items-center gap-1.5 skeuo-well text-slate-500 px-3 py-1 rounded-full text-xs"
            title="No fresh ESP32 telemetry in the last 35 seconds"
          >
            <span className="w-2 h-2 rounded-full bg-slate-300 shadow-inner" />
            <span>{connectedNode ? `ESP32 ${connectedNode.nodeId} Idle` : 'Hardware Standby'}</span>
          </div>
        )}
      </div>

      {/* Right: Alerts, Simulator & Top-Right Theme Switch */}
      <div className="flex items-center gap-2.5 relative">
        {activeEmergency && (
          <button
            type="button"
            onClick={onOpenAlerts}
            className="flex items-center gap-1.5 skeuo-btn-danger btn-anim-sos-beacon px-3 py-1 rounded-full text-xs font-medium"
          >
            <Bell className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Active Alert</span>
          </button>
        )}

        {userRole !== 'admin' && (
          <button
            type="button"
            onClick={onTriggerRandomVitals}
            className="hidden sm:flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg skeuo-btn btn-anim-jello text-slate-700 font-medium"
            title="Toggle background demo stream for beds without live ESP32 hardware"
          >
            {isSimulating ? <Pause className="w-3 h-3 text-slate-500" /> : <Play className="w-3 h-3 text-slate-500" />}
            <span>{isSimulating ? 'Demo Stream On' : 'Demo Paused'}</span>
          </button>
        )}

        <div className="pl-2 border-l border-teal-100/80 flex items-center">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
};
