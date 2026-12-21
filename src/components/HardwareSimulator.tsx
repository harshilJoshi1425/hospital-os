import React, { useState } from 'react';
import { Radio, Wifi, Zap, User, AlertOctagon, RefreshCcw } from 'lucide-react';
import { Bed, StaffLog, EmergencyAlert } from '../types';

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
  const [selectedBedId, setSelectedBedId] = useState(beds.find(b => b.patientId)?.id || '1');
  const [selectedStaff, setSelectedStaff] = useState('Nurse Rahul K.');
  const [activity, setActivity] = useState('Meds Administered');

  const staffOptions = [
    'Dr. Ananya Sharma',
    'Dr. Meena S.',
    'Nurse Rahul K.',
    'Nurse Sunita P.',
    'Technician Alex G.'
  ];

  const activityOptions = [
    'Meds Administered',
    'RFID Check-in',
    'Vitals Inspection',
    'Attending Round',
    'SOS Response Reset'
  ];

  const occupiedBeds = beds.filter(b => b.patientId);

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 flex flex-col space-y-3 shrink-0" id="hardware-simulator-card">
      <div className="text-xs font-bold text-white flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
          <span>MCU & SENSOR SIMULATOR BOARD</span>
        </div>
        <span className="text-[10px] text-blue-400 font-mono italic">ESP32-S3 WROOM</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {/* Sim 1: Generate SOS Alert */}
        <div className="bg-slate-800 rounded p-3 border border-slate-700/60 flex flex-col justify-between">
          <div>
            <span className="text-[9px] text-slate-400 uppercase font-bold tracking-widest block mb-2">Simulate Patient SOS button</span>
            <div className="space-y-1.5">
              <label className="text-[9px] text-slate-500 block">Select Bed Node:</label>
              <select
                value={selectedBedId}
                onChange={(e) => setSelectedBedId(e.target.value)}
                className="w-full text-[11px] bg-slate-900 border border-slate-700 text-white rounded p-1 outline-none font-mono"
              >
                {beds.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.label} {b.patientId ? '(Occupied)' : '(Vacant)'}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onTriggerSOS(selectedBedId);
              const b = beds.find(x => x.id === selectedBedId);
              onAppendSystemLog(`[ESP32] Pressed physical SOS tact touch button at Node BED ${b?.label}`);
            }}
            className="mt-3 w-full py-1.5 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-bold text-[10px] rounded transition-all shadow flex items-center justify-center gap-1.5 uppercase font-mono"
          >
            <AlertOctagon className="w-3.5 h-3.5" />
            Fire SOS Alert Trigger
          </button>
        </div>

        {/* Sim 2: Simulate RFID Swipes */}
        <div className="bg-slate-800 rounded p-3 border border-slate-700/60 flex flex-col justify-between col-span-1">
          <div>
            <span className="text-[9px] text-slate-400 uppercase font-bold tracking-widest block mb-2">Simulate Access Badge RFID tag</span>
            <div className="grid grid-cols-2 gap-1 px-0.5">
              <div>
                <label className="text-[8px] text-slate-500 block">Staff Name:</label>
                <select
                  value={selectedStaff}
                  onChange={(e) => setSelectedStaff(e.target.value)}
                  className="w-full text-[9px] bg-slate-900 border border-slate-700 text-white rounded p-1 outline-none"
                >
                  {staffOptions.map(s => (
                    <option key={s} value={s}>{s.split(' ').slice(-2).join(' ')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[8px] text-slate-500 block">Action Location:</label>
                <select
                  value={selectedBedId}
                  onChange={(e) => setSelectedBedId(e.target.value)}
                  className="w-full text-[9px] bg-slate-900 border border-slate-700 text-white rounded p-1 outline-none font-mono"
                >
                  {beds.map(b => (
                    <option key={b.id} value={b.id}>{b.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-1 block">
              <label className="text-[8px] text-slate-500 block">Activity Scanned:</label>
              <select
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
                className="w-full text-[9px] bg-slate-900 border border-slate-700 text-white rounded py-1 px-1.5 outline-none"
              >
                {activityOptions.map(a => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onRFIDSwipe(selectedStaff, activity, selectedBedId);
              const b = beds.find(x => x.id === selectedBedId);
              onAppendSystemLog(`[RFID-MFRC522] Scanned UID at Bed ${b?.label} by ${selectedStaff}`);
            }}
            className="mt-2.5 w-full py-1.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-[10px] rounded transition-all shadow flex items-center justify-center gap-1.5 uppercase font-mono"
          >
            <User className="w-3.5 h-3.5" />
            SWIPE RFID Access Card
          </button>
        </div>

        {/* Sim 3: Vary patient vitals manually (Sway) */}
        <div className="bg-slate-800 rounded p-3 border border-slate-700/60 flex flex-col justify-between">
          <div>
            <span className="text-[9px] text-slate-400 uppercase font-bold tracking-widest block mb-2">Simulate real-time sensory drifts</span>
            <p className="text-[10px] text-slate-400 leading-snug">
              Instructs the mock sensors of all occupied beds to slightly sway upwards or downwards (adjusting BPM, oxygen percentages, and body temperatures).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onVitalsSway();
              onAppendSystemLog(`[SENSOR] Poll: Dispatched global analog signal drift update to node mesh`);
            }}
            className="mt-3 w-full py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-[10px] rounded transition-all shadow flex items-center justify-center gap-1.5 uppercase font-mono"
          >
            <RefreshCcw className="w-3.5 h-3.5" />
            Fluctuate physiological sensors
          </button>
        </div>

        {/* Sim 4: WiFi Signal / Network noise */}
        <div className="bg-slate-800 rounded p-3 border border-slate-700/60 flex flex-col justify-between">
          <div>
            <span className="text-[9px] text-slate-400 uppercase font-bold tracking-widest block mb-2">Network Signal interference</span>
            <p className="text-[10px] text-slate-400 leading-snug">
              Generates physical wave packet loss, shifting wireless signal RSSI levels from normal -64dBm to -89dBm (Intermittent Mode).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onToggleSignalInterference();
              onAppendSystemLog(`[WIFI] Signal attenuation changed to ${isIntermittentWifi ? 'Standard Core' : 'Degraded Noise High Interference'}`);
            }}
            className={`mt-3 w-full py-1.5 font-bold text-[10px] rounded transition-all shadow flex items-center justify-center gap-1.5 uppercase font-mono ${
              isIntermittentWifi
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            {isIntermittentWifi ? 'RESTORE COU STANDARD' : 'INJECT SIGNAL DEGRADATION'}
          </button>
        </div>
      </div>
    </div>
  );
};
