import React, { useState } from 'react';
import { AlertOctagon, Cpu, RefreshCcw, User, Wifi } from 'lucide-react';
import { Bed } from '../types';

interface HardwareSimulatorProps {
  beds: Bed[];
  onTriggerSOS: (bedId: string) => void;
  onRFIDSwipe: (staffName: string, activityType: string, bedId: string) => void;
  onVitalsSway: () => void;
  onToggleSignalInterference: () => void;
  isIntermittentWifi: boolean;
  onAppendSystemLog: (text: string) => void;
}

export const HardwareSimulator: React.FC<HardwareSimulatorProps> = ({
  beds,
  onTriggerSOS,
  onRFIDSwipe,
  onVitalsSway,
  onToggleSignalInterference,
  isIntermittentWifi,
  onAppendSystemLog,
}) => {
  const [selectedBedId, setSelectedBedId] = useState(beds.find((b) => b.patientId)?.id || '1');
  const [selectedStaff, setSelectedStaff] = useState('Nurse Rahul K.');
  const [activity, setActivity] = useState('Meds Administered');

  const staffOptions = [
    'Dr. Ananya Sharma',
    'Dr. Meena S.',
    'Nurse Rahul K.',
    'Nurse Sunita P.',
    'Technician Alex G.',
  ];

  const activityOptions = [
    'Meds Administered',
    'RFID Check-in',
    'Vitals Inspection',
    'Attending Round',
    'SOS Response Reset',
  ];

  return (
    <div className="glass-surface rounded-xl p-4 flex flex-col gap-3 shrink-0" id="hardware-simulator-card">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <div className="w-7 h-7 rounded-lg skeuo-socket bg-teal-50 flex items-center justify-center">
            <Cpu className="w-3.5 h-3.5 text-teal-600" />
          </div>
          <span>Bedside Hardware Test Bench</span>
        </div>
        <span className="text-[11px] text-slate-400 font-mono">ESP32 Simulation Tools</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Sim 1: SOS Alert */}
        <div className="skeuo-well rounded-xl p-3 flex flex-col justify-between gap-2.5">
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-700 block">Patient Touch SOS</span>
            <select
              value={selectedBedId}
              onChange={(e) => setSelectedBedId(e.target.value)}
              className="w-full text-xs skeuo-input text-slate-700 rounded-md px-2 py-1.5 outline-none"
            >
              {beds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label} {b.patientId ? '(Occupied)' : '(Vacant)'}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              onTriggerSOS(selectedBedId);
              const b = beds.find((x) => x.id === selectedBedId);
              onAppendSystemLog(`[ESP32] Pressed physical SOS touch button at ${b?.label}`);
            }}
            className="w-full py-1.5 skeuo-btn-danger btn-anim-orbit btn-orbit-rose btn-anim-sos-beacon font-medium text-xs rounded-lg flex items-center justify-center gap-1.5"
          >
            <span className="btn-orbit-rim" aria-hidden="true" />
            <AlertOctagon className="w-3.5 h-3.5 btn-orbit-icon" />
            <span className="btn-wave-label">
              {'Trigger SOS Alert'.split('').map((ch, idx) => (
                <span key={idx} style={{ '--i': idx } as React.CSSProperties}>
                  {ch === ' ' ? '\u00A0' : ch}
                </span>
              ))}
            </span>
          </button>
        </div>

        {/* Sim 2: RFID Swipe */}
        <div className="skeuo-well rounded-xl p-3 flex flex-col justify-between gap-2.5">
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-700 block">Staff RFID Check-In</span>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={selectedStaff}
                onChange={(e) => setSelectedStaff(e.target.value)}
                className="w-full text-[11px] skeuo-input text-slate-700 rounded-md px-1.5 py-1 outline-none"
              >
                {staffOptions.map((s) => (
                  <option key={s} value={s}>
                    {s.split(' ').slice(-2).join(' ')}
                  </option>
                ))}
              </select>
              <select
                value={selectedBedId}
                onChange={(e) => setSelectedBedId(e.target.value)}
                className="w-full text-[11px] skeuo-input text-slate-700 rounded-md px-1.5 py-1 outline-none"
              >
                {beds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
            <select
              value={activity}
              onChange={(e) => setActivity(e.target.value)}
              className="w-full text-[11px] skeuo-input text-slate-700 rounded-md px-2 py-1 outline-none"
            >
              {activityOptions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              onRFIDSwipe(selectedStaff, activity, selectedBedId);
              const b = beds.find((x) => x.id === selectedBedId);
              onAppendSystemLog(`[RFID-MFRC522] Scanned badge at ${b?.label} by ${selectedStaff}`);
            }}
            className="w-full py-1.5 skeuo-btn-primary btn-anim-orbit font-medium text-xs rounded-lg flex items-center justify-center gap-1.5"
          >
            <span className="btn-orbit-rim" aria-hidden="true" />
            <User className="w-3.5 h-3.5 btn-orbit-icon" />
            <span>Log RFID Scan</span>
          </button>
        </div>

        {/* Sim 3: Vitals Sway */}
        <div className="skeuo-well rounded-xl p-3 flex flex-col justify-between gap-2.5">
          <div>
            <span className="text-[11px] font-semibold text-slate-700 block mb-1">Sensor Drift Check</span>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Dispatches one manual vitals variation cycle across simulated beds (live ESP32 beds remain unaffected).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onVitalsSway();
              onAppendSystemLog(`[SENSOR] Poll: Dispatched analog drift update to simulated beds`);
            }}
            className="w-full py-1.5 skeuo-btn btn-anim-skew group text-slate-700 font-medium text-xs rounded-lg flex items-center justify-center gap-1.5"
          >
            <RefreshCcw className="w-3.5 h-3.5 group-hover:rotate-180 transition-transform duration-500" />
            <span>Update Demo Vitals</span>
          </button>
        </div>

        {/* Sim 4: WiFi Signal */}
        <div className="skeuo-well rounded-xl p-3 flex flex-col justify-between gap-2.5">
          <div>
            <span className="text-[11px] font-semibold text-slate-700 block mb-1">Network Interference</span>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Simulates weak ward Wi-Fi signal attenuation (-64 dBm to -89 dBm) to test health warnings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onToggleSignalInterference();
              onAppendSystemLog(
                `[WIFI] Signal profile switched to ${isIntermittentWifi ? 'Normal' : 'Degraded Interference'}`
              );
            }}
            className={`w-full py-1.5 font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 btn-anim-jello ${
              isIntermittentWifi
                ? 'skeuo-btn-danger'
                : 'skeuo-btn text-slate-700'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            {isIntermittentWifi ? 'Restore Wi-Fi' : 'Simulate Weak Signal'}
          </button>
        </div>
      </div>
    </div>
  );
};
