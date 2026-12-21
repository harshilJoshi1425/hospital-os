import React, { useEffect, useState } from 'react';
import { Shield, Bell, UserCheck, Heart, Sparkles, RefreshCw, LogIn, ChevronDown, CheckCircle, BedDouble, Wifi, WifiOff, Cpu } from 'lucide-react';
import { Bed, HardwareTelemetry } from '../types';

interface HeaderProps {
  systemHealth: number;
  activeEmergency: string | null;
  currentDoctor: { name: string; dept: string; id: string };
  availableDoctors: { name: string; dept: string; id: string }[];
  setCurrentDoctor: (doc: any) => void;
  onTriggerRandomVitals: () => void;
  isSimulating: boolean;
  focusedBedId: string;
  onFocusedBedChange: (bedId: string) => void;
  beds: Bed[];
  hardwareTelemetry?: HardwareTelemetry[];
}

export const Header: React.FC<HeaderProps> = ({
  systemHealth,
  activeEmergency,
  currentDoctor,
  availableDoctors,
  setCurrentDoctor,
  onTriggerRandomVitals,
  isSimulating,
  focusedBedId,
  onFocusedBedChange,
  beds,
  hardwareTelemetry = [],
}) => {
  const [showDocMenu, setShowDocMenu] = useState(false);
  const [showBedMenu, setShowBedMenu] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  const activeFocusBed = beds.find(b => b.id === focusedBedId) || beds[0];
  const paddedBed = `BED${focusedBedId.padStart(2, '0')}`;
  const connectedNode = hardwareTelemetry.find(
    t => t.bedId === focusedBedId || t.nodeId === paddedBed || t.nodeId === `BED${focusedBedId}` || (focusedBedId === '1' && t.nodeId === 'NODE-01')
  );
  const updatedMs = connectedNode?.updatedAt ? Date.parse(connectedNode.updatedAt) : NaN;
  const isNodeLive = Boolean(connectedNode && !Number.isNaN(updatedMs) && (nowMs - updatedMs) < 35000);
  const isNodeConnected = Boolean(connectedNode);

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 z-10 shadow-sm" id="hospital-header">
      {/* Station Title & Status Glares */}
      <div className="flex items-center gap-6">
        <div className="flex flex-col">
          <h1 className="font-bold text-xs text-slate-850 uppercase tracking-widest flex items-center gap-2">
            Karuna Hospice IoT
            <span className="text-[9px] text-indigo-600 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full font-mono font-black tracking-tight">
              PALLIATIVE CONSOLE
            </span>
          </h1>
          <span className="text-[10px] text-slate-400 font-mono font-black uppercase -mt-0.5">Mattress Telemetry System</span>
        </div>

        {/* Persistent Mattress Module Node Focus Selector */}
        <div className="relative font-sans">
          <button
            onClick={() => setShowBedMenu(!showBedMenu)}
            className="flex items-center gap-2 px-3 py-1.5 bg-slate-900 text-white hover:bg-slate-800 rounded-lg text-xs font-black tracking-wide cursor-pointer transition-all border border-slate-850"
            id="header-bed-selector-btn"
          >
            <BedDouble className="w-3.5 h-3.5 text-indigo-400" />
            <span className="font-mono text-xs">BED FOCUS: {activeFocusBed?.label}</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {showBedMenu && (
            <div className="absolute left-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-2xl w-60 z-50 py-1 divide-y divide-slate-100 animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="px-3.5 py-1.5 text-[9px] uppercase tracking-widest text-slate-400 font-bold font-mono">
                MATTRESS HARDWARE UNITS
              </div>
              <div className="max-h-64 overflow-y-auto py-1">
                {beds.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => {
                      onFocusedBedChange(b.id);
                      setShowBedMenu(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between ${
                      b.id === focusedBedId
                        ? 'bg-indigo-50 text-indigo-700 font-black'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex flex-col">
                      <span className="font-bold font-mono">{b.label} Ward Unit</span>
                      <span className="text-[9px] text-slate-400 italic font-mono">
                        {b.patientId ? "ACTIVE HOSPICE CASE" : "VACANT DEVICE"}
                      </span>
                    </div>
                    {b.id === focusedBedId && <CheckCircle className="w-3.5 h-3.5 text-indigo-600" />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Dynamic Hardware Connectivity & Alerts Flasher */}
        <div className="flex gap-2 items-center">
          {/* Real Hardware Node Connection Status Indicator */}
          {isNodeLive ? (
            <div 
              className="flex items-center gap-2 bg-emerald-50 text-emerald-900 border border-emerald-200 px-3 py-1 rounded-lg text-[10px] font-mono shadow-xs"
              title={`ESP32 Hardware Node ${connectedNode?.nodeId} is actively streaming to Firestore`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <div className="flex items-center gap-1.5 font-bold">
                <Cpu className="w-3 h-3 text-emerald-600" />
                <span>ESP32 [{connectedNode?.nodeId}] LIVE</span>
                <span className="text-[9px] text-emerald-600 font-normal">
                  ({connectedNode?.wifiSignalStrength ? `${connectedNode.wifiSignalStrength}dBm` : 'Connected'})
                </span>
              </div>
            </div>
          ) : isNodeConnected ? (
            <div 
              className="flex items-center gap-2 bg-amber-50 text-amber-900 border border-amber-200 px-3 py-1 rounded-lg text-[10px] font-mono shadow-xs"
              title={`Last telemetry from ${connectedNode?.nodeId} was > 35s ago`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              <div className="flex items-center gap-1.5 font-bold">
                <Cpu className="w-3 h-3 text-amber-600" />
                <span>ESP32 [{connectedNode?.nodeId}] IDLE</span>
              </div>
            </div>
          ) : (
            <div 
              className="flex items-center gap-2 bg-slate-100 text-slate-600 border border-slate-200 px-3 py-1 rounded-lg text-[10px] font-mono"
              title="No active ESP32 telemetry packet detected in Firestore for this bed."
            >
              <span className="w-2 h-2 rounded-full bg-amber-400"></span>
              <div className="flex items-center gap-1.5 font-bold">
                <WifiOff className="w-3 h-3 text-slate-400" />
                <span>HARDWARE STANDBY</span>
              </div>
            </div>
          )}

          {activeEmergency && (
            <div className="flex items-center gap-1.5 bg-rose-50 text-rose-700 px-3 py-1 rounded-lg text-[10px] font-black font-mono border border-rose-100 shadow-sm animate-pulse">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
              ALARM CALL
            </div>
          )}

          <button
            onClick={onTriggerRandomVitals}
            className={`flex items-center gap-1 text-[10px] px-2.5 py-1 rounded-lg border transition-all ${
              isSimulating
                ? 'bg-indigo-600 border-indigo-600 text-white font-bold'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-800 hover:bg-slate-50'
            }`}
            title="Toggle software simulation stream for vacant/unconnected beds"
          >
            <RefreshCw className={`w-3 h-3 ${isSimulating ? 'animate-spin' : ''}`} />
            {isSimulating ? 'SIM: ON' : 'SIM: OFF'}
          </button>
        </div>
      </div>

      {/* Right Column: Physician Profile Shift Selector */}
      <div className="flex items-center gap-4 relative">
        <div className="text-right cursor-pointer" onClick={() => setShowDocMenu(!showDocMenu)}>
          <div className="text-xs font-bold text-slate-800 flex items-center justify-end gap-1 select-none">
            {currentDoctor.name}
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </div>
          <div className="text-[10px] text-slate-500 font-mono">{currentDoctor.dept}</div>
        </div>

        {/* Doctor selector overlay dropdown */}
        {showDocMenu && (
          <div className="absolute right-12 top-11 bg-white border border-slate-205 rounded-xl shadow-2xl w-56 z-50 py-1 divide-y divide-slate-100 animate-in fade-in slide-in-from-top-2 duration-150 font-sans">
            <div className="px-3.5 py-1.5 text-[9px] uppercase tracking-wider text-slate-400 font-bold">
              ONCOLOGY STAFF ON DUTY
            </div>
            {availableDoctors.map((doc) => (
              <button
                key={doc.id}
                onClick={() => {
                  setCurrentDoctor(doc);
                  setShowDocMenu(false);
                }}
                className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between ${
                  doc.id === currentDoctor.id
                    ? 'bg-indigo-50 text-indigo-700 font-bold'
                    : 'hover:bg-slate-50 text-slate-600'
                }`}
              >
                <div>
                  <div className="font-semibold text-slate-800">{doc.name}</div>
                  <div className="text-[9px] opacity-70 font-mono">{doc.dept}</div>
                </div>
                {doc.id === currentDoctor.id && <UserCheck className="w-4 h-4 text-indigo-600" />}
              </button>
            ))}
          </div>
        )}

        {/* User avatar with clinical state badge */}
        <div 
          className="w-9 h-9 rounded-full border border-slate-200 relative flex items-center justify-center bg-slate-100 font-black text-slate-700 cursor-pointer select-none text-xs hover:border-slate-350 transition-colors"
          onClick={() => setShowDocMenu(!showDocMenu)}
        >
          {currentDoctor.name.split(' ').slice(-1)[0][0] || 'D'}
          <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full"></div>
        </div>
      </div>
    </header>
  );
};
