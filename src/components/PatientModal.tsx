import React, { useState, useMemo } from 'react';
import { Bed, Patient, Medication, BedStatus, StaffLog, EmergencyAlert, HardwareTelemetry } from '../types';
import { LiveEcgMonitor } from './VitalsTelemetry';
import { X, UserPlus, Heart, Thermometer, ShieldAlert, FileText, Pill, LogOut, CheckCircle, Radio, Activity, Shield, Users, Calendar, AlertTriangle } from 'lucide-react';

interface PatientModalProps {
  bed: Bed;
  patient: Patient | null;
  onClose: () => void;
  onAdmit: (bedId: string, patientData: Omit<Patient, 'id' | 'bedId' | 'vitals' | 'vitalsHistory'>) => void;
  onDischarge: (patientId: string, bedId: string) => void;
  onAdministerMedication: (patientId: string, medIndex: number) => void;
  onUpdateNotes: (patientId: string, notes: string) => void;
  onTriggerEmergency: (bedId: string, vitalType: 'cardiac' | 'hypoxia' | 'fever') => void;
  staffLogs?: StaffLog[];
  alerts?: EmergencyAlert[];
  hardwareTelemetry?: HardwareTelemetry;
  isHardwareLive?: boolean;
}

export const PatientModal: React.FC<PatientModalProps> = ({
  bed,
  patient,
  onClose,
  onAdmit,
  onDischarge,
  onAdministerMedication,
  onUpdateNotes,
  onTriggerEmergency,
  staffLogs = [],
  alerts = [],
  hardwareTelemetry,
  isHardwareLive = false,
}) => {
  // Client States
  const [notes, setNotes] = useState(patient?.notes || '');
  const [admitName, setAdmitName] = useState('');
  const [admitAge, setAdmitAge] = useState<number>(45);
  const [admitGender, setAdmitGender] = useState('Male');
  const [admitCondition, setAdmitCondition] = useState('');
  const [admitWeightKg, setAdmitWeightKg] = useState<number>(65);

  // Filter RFID Staff Logs for this specific bed label or patient
  const bedStaffLogs = useMemo(() => {
    return (staffLogs || []).filter(l => 
      l.location.toLowerCase().includes(bed.label.toLowerCase()) ||
      l.location.toLowerCase().includes(bed.id.toLowerCase()) ||
      (patient && l.activityType.toLowerCase().includes(patient.name.toLowerCase()))
    );
  }, [staffLogs, bed.label, bed.id, patient]);

  // Filter Emergency alarms/Call history for this bed
  const bedAlerts = useMemo(() => {
    return (alerts || []).filter(alt => alt.bedId === bed.id);
  }, [alerts, bed.id]);
  
  // Dynamic RX prescriber
  const [rxName, setRxName] = useState('');
  const [rxDosage, setRxDosage] = useState('');
  const [rxSchedule, setRxSchedule] = useState('Twice Daily');
  const [rxList, setRxList] = useState<Medication[]>([
    { name: 'Paracetamol', dosage: '500mg', schedule: 'As Needed', status: 'pending' }
  ]);

  const addRxItem = () => {
    if (!rxName.trim() || !rxDosage.trim()) return;
    setRxList([
      ...rxList,
      { name: rxName.trim(), dosage: rxDosage.trim(), schedule: rxSchedule, status: 'pending' }
    ]);
    setRxName('');
    setRxDosage('');
  };

  const removeRxItem = (idx: number) => {
    setRxList(rxList.filter((_, i) => i !== idx));
  };

  const handlePostAdmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!admitName.trim() || !admitCondition.trim()) return;

    onAdmit(bed.id, {
      name: admitName.trim(),
      age: Number(admitAge),
      gender: admitGender,
      condition: admitCondition.trim(),
      weightKg: Number(admitWeightKg),
      notes: notes.trim() || 'Bed assigned. Initial check completed.',
      medications: rxList
    });
  };

  const handleSaveNotes = () => {
    if (patient) {
      onUpdateNotes(patient.id, notes);
      alert('Clinical record notes successfully committed!');
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden" 
        onClick={(e) => e.stopPropagation()}
        id="bedside-modal"
      >
        {/* Modal Status Header bar */}
        <div className={`p-4 flex justify-between items-center text-white select-none ${
          bed.status === 'alert' 
            ? 'bg-rose-600' 
            : bed.status === 'routine' 
            ? 'bg-blue-600' 
            : bed.status === 'stable' 
            ? 'bg-emerald-600' 
            : 'bg-slate-700'
        }`}>
          <div className="flex items-center gap-3">
            <span className="font-mono bg-white/20 px-2 py-0.5 rounded font-bold text-xs shrink-0">
              {bed.ward.toUpperCase()} - {bed.label}
            </span>
            <div className="flex flex-col">
              <h2 className="text-sm font-bold tracking-tight uppercase">
                {patient ? `Bedside Terminal: ${patient.name}` : `Assign Bed: Vacant Status`}
              </h2>
              <span className="text-[10px] text-white/80 font-mono -mt-0.5">
                Bed Status Code: {bed.status.toUpperCase()}
              </span>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1 hover:bg-white/10 rounded transition-colors text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/50">
          
          {patient ? (
            /* ---- OCCUPIED COU BED DETAILS ---- */
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              
              {/* Left Column: Patient Profile Specs */}
              <div className="md:col-span-4 space-y-4">
                <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-3">
                  <div className="border-b border-slate-100 pb-2">
                    <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">Patient Bio Profile</span>
                    <h3 className="text-lg font-black text-slate-800 leading-tight">{patient.name}</h3>
                    <div className="flex gap-2 text-xs text-slate-500 mt-1 font-mono">
                      <span>{patient.gender}</span>
                      <span>•</span>
                      <span>{patient.age} Yrs Old</span>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase font-mono block">Primary Clinical Diagnosis</span>
                      <span className="font-semibold text-slate-700">{patient.condition}</span>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase font-mono block">Intake Registration Check-In</span>
                      <span className="text-slate-600">{patient.admittedAt}</span>
                    </div>
                  </div>
                </div>

                {/* Progress Records Doctor Notes */}
                <div className="bg-white p-4 rounded-lg border border-slate-200 flex flex-col space-y-2">
                  <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2">
                    <FileText className="w-4 h-4 text-blue-500" />
                    <span className="text-[10px] uppercase tracking-wider text-slate-600 font-bold">Nursing Care Log & Notes</span>
                  </div>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Enter real-time observation details, chest pain, oxygen flows, patient calls..."
                    className="w-full h-32 p-2 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none font-sans bg-slate-50/50"
                  />
                  <button
                    onClick={handleSaveNotes}
                    className="w-full py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded text-xs font-bold transition-all"
                  >
                    Commit Notes to Record
                  </button>
                </div>

                {/* Discharge and vacate button */}
                <div className="pt-2">
                  <button
                    onClick={() => {
                      if (window.confirm(`Are you sure you want to discharge and register ${patient.name} out of ${bed.label}?`)) {
                        onDischarge(patient.id, bed.id);
                      }
                    }}
                    className="w-full py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    Discharge & Register Out Empty Lot
                  </button>
                </div>
              </div>

              {/* Right Column: Vitals Telemetry Monitor, Emergency simulators, Medications */}
              <div className="md:col-span-8 space-y-4">

                {/* Realtime Waveform and vitals status cards */}
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-white space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-blue-400 animate-ping"></div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold font-mono tracking-widest">
                        Telemetry Waveform (AD8232 Single-Lead ECG Monitor){isHardwareLive ? ' · LIVE ESP32' : ''}
                      </span>
                    </div>
                    <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded border ${
                      patient.vitals.ecgStatus === 'Lead off'
                        ? 'text-amber-400 bg-amber-950/60 border-amber-900'
                        : patient.vitals.ecgStatus === 'Arrhythmia'
                        ? 'text-rose-400 bg-rose-950 border-rose-900 animate-pulse'
                        : 'text-emerald-400 bg-emerald-950 border-emerald-900'
                    }`}>
                      {patient.vitals.ecgStatus === 'Lead off' 
                        ? 'AD8232 LEADS OFF (ATTACH CHEST PADS)' 
                        : patient.vitals.ecgStatus === 'Arrhythmia' 
                        ? 'AD8232 ARRHYTHMIA FLUTTER' 
                        : 'AD8232 SENSORS SYNCED (NORMAL SINUS)'}
                    </span>
                  </div>

                  {/* Animation Oscilloscope screen */}
                  <div className="bg-slate-900 border border-slate-800 rounded-lg p-2 overflow-hidden h-20 flex items-center relative">
                    <LiveEcgMonitor 
                      color={patient.vitals.ecgStatus === 'Lead off' ? '#ef4444' : (patient.vitals.ecgStatus === 'Arrhythmia' || bed.status === 'alert' ? '#f43f5e' : '#10b981')} 
                      speed={patient.vitals.ecgStatus === 'Arrhythmia' || bed.status === 'alert' ? 7 : 4}
                      amplitude={patient.vitals.ecgStatus === 'Arrhythmia' || bed.status === 'alert' ? 24 : 15}
                      isFlat={patient.vitals.ecgStatus === 'Lead off'}
                      samples={isHardwareLive ? hardwareTelemetry?.ecgSamples : undefined}
                    />
                    {patient.vitals.ecgStatus === 'Lead off' && (
                      <span className="absolute left-1/2 -translate-x-1/2 text-amber-400 font-mono text-[9px] font-bold border border-amber-950/80 bg-amber-950/60 px-2 py-0.5 rounded uppercase">
                        ECG LEADS OFF
                      </span>
                    )}
                  </div>

                  {/* Exact values bento panels */}
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                    
                    <div className="bg-slate-900 col-span-1 p-2.5 rounded-lg border border-slate-800 flex flex-col justify-between">
                      <div className="flex justify-between items-start">
                        <span className="text-[8px] text-slate-400 uppercase font-black font-mono">Heart Rate</span>
                        <Heart className={`w-3.5 h-3.5 ${patient.vitals.heartRate > 100 ? 'text-rose-400 animate-pulse' : 'text-slate-500'}`} />
                      </div>
                      <div className="mt-1">
                        <div className="flex items-baseline gap-0.5">
                          <span className={`text-xl font-black font-mono ${patient.vitals.heartRate > 100 || (patient.vitals.heartRate < 60 && patient.vitals.heartRate > 0) ? 'text-rose-400' : 'text-slate-100'}`}>
                            {patient.vitals.heartRate > 0 ? patient.vitals.heartRate : '--'}
                          </span>
                          <span className="text-[8px] text-slate-500 font-mono">BPM</span>
                        </div>
                        <span className="text-[7px] text-teal-400 block font-mono">
                          {patient.vitals.heartRate > 0 ? 'MAX30102 Pulsox' : 'Place Finger'}
                        </span>
                      </div>
                    </div>

                    <div className="bg-slate-900 col-span-1 p-2.5 rounded-lg border border-slate-800 flex flex-col justify-between">
                      <div className="flex justify-between items-start">
                        <span className="text-[8px] text-slate-400 uppercase font-black font-mono">SpO₂ Oxygen</span>
                        <div className={`w-1.5 h-1.5 rounded-full ${patient.vitals.spo2 > 0 && patient.vitals.spo2 < 93 ? 'bg-rose-500 animate-ping' : 'bg-emerald-500'}`}></div>
                      </div>
                      <div className="mt-1">
                        <div className="flex items-baseline gap-0.5">
                          <span className={`text-xl font-black font-mono ${patient.vitals.spo2 > 0 && patient.vitals.spo2 < 93 ? 'text-rose-400' : 'text-emerald-400'}`}>
                            {patient.vitals.spo2 > 0 ? patient.vitals.spo2 : '--'}
                          </span>
                          <span className="text-[8px] text-slate-500 font-mono">%</span>
                        </div>
                        <span className="text-[7px] text-teal-400 block font-mono">
                          {patient.vitals.spo2 > 0 ? 'MAX30102 Pulsox' : 'Place Finger'}
                        </span>
                      </div>
                    </div>

                    <div className="bg-slate-900 col-span-1 p-2.5 rounded-lg border border-slate-800 flex flex-col justify-between">
                      <div className="flex justify-between items-start">
                        <span className="text-[8px] text-slate-400 uppercase font-black font-mono">Body Temp</span>
                        <Thermometer className="w-3.5 h-3.5 text-slate-500" />
                      </div>
                      <div className="mt-1">
                        <div className="flex items-baseline gap-0.5">
                          <span className={`text-xl font-black font-mono ${patient.vitals.temperature > 37.8 ? 'text-orange-400' : 'text-slate-100'}`}>
                            {patient.vitals.temperature > 0 ? patient.vitals.temperature : '--'}
                          </span>
                          <span className="text-[8px] text-slate-500 font-mono">°C</span>
                        </div>
                        <span className="text-[7px] text-cyan-400 block font-mono">
                          {isHardwareLive ? (hardwareTelemetry?.temperatureValid ? 'DS18B20 Live' : 'Probe Waiting') : 'DS18B20 Probe'}
                        </span>
                      </div>
                    </div>

                    <div className="bg-slate-900 col-span-1 p-2.5 rounded-lg border border-slate-800 flex flex-col justify-between">
                      <div className="flex justify-between items-start">
                        <span className="text-[8px] text-slate-400 uppercase font-black font-mono">Air Quality</span>
                        <Radio className="w-3.5 h-3.5 text-slate-500" />
                      </div>
                      <div className="mt-1">
                        <div className="flex items-baseline gap-0.5">
                          <span className={`text-xl font-black font-mono ${isHardwareLive && hardwareTelemetry?.gasDetected ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`}>
                            {patient.vitals.aqi}
                          </span>
                          <span className="text-[8px] text-slate-400 font-mono">AQI</span>
                        </div>
                        <span className={`text-[7px] block font-mono truncate ${isHardwareLive && hardwareTelemetry?.gasDetected ? 'text-rose-400 font-bold' : 'text-slate-300'}`}>
                          {isHardwareLive ? (hardwareTelemetry?.gasDetected ? 'MQ2 GAS ALERT!' : 'MQ2 Live: OK') : 'MQ135 Gas: OK'}
                        </span>
                      </div>
                    </div>

                    <div className="bg-slate-900 col-span-2 lg:col-span-1 p-2.5 rounded-lg border border-slate-800 flex flex-col justify-between">
                      <div className="flex justify-between items-start">
                        <span className="text-[8px] text-slate-400 uppercase font-black font-mono">Bed Presence</span>
                        <Activity className="w-3.5 h-3.5 text-slate-500" />
                      </div>
                      <div className="mt-1">
                        <div className="flex items-baseline gap-1">
                          <span className="text-sm font-black font-mono text-amber-400">
                            {isHardwareLive && !hardwareTelemetry?.distanceValid ? 'NO ECHO' : patient.vitals.bedDistance < 50 ? 'PRESENT' : 'ABSENT'}
                          </span>
                          <span className="text-[8px] text-slate-500 font-mono">
                            ({isHardwareLive && !hardwareTelemetry?.distanceValid ? '--' : patient.vitals.bedDistance}cm)
                          </span>
                        </div>
                        <span className="text-[7px] text-yellow-400 block font-mono">
                          {isHardwareLive ? 'HC-SR04 Live' : 'HC-SR04 Electro'}
                        </span>
                      </div>
                    </div>

                  </div>
                </div>

                {/* Patient Medication Logs & RX chart */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      <Pill className="w-4 h-4 text-emerald-500" />
                      <span className="text-[10px] uppercase tracking-wider text-slate-600 font-bold">
                        Prescribed Medication Chart & Scheduled Administrations (Medicine Schedule)
                      </span>
                    </div>
                    <span className="text-[9px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-100 font-mono">
                      {patient.medications.filter(m => m.status === 'given').length} / {patient.medications.length} Given
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 overflow-hidden">
                    {patient.medications.map((med, index) => (
                      <div key={index} className="py-2.5 flex items-center justify-between">
                        <div className="flex items-start gap-2.5">
                          <div className={`p-1.5 rounded-full ${med.status === 'given' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                            <Pill className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-slate-700">
                              {med.name} <span className="text-[10px] text-slate-400 font-mono">({med.dosage})</span>
                            </div>
                            <div className="text-[9px] text-slate-500 font-mono">
                              Schedule: {med.schedule} {med.administeredAt && `| Administered: ${med.administeredAt}`}
                            </div>
                          </div>
                        </div>

                        {med.status === 'given' ? (
                          <span className="flex items-center gap-1.5 text-[10px] text-emerald-600 font-bold bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded">
                            <CheckCircle className="w-3.5 h-3.5" /> SIGNED BY STAFF
                          </span>
                        ) : (
                          <button
                            onClick={() => onAdministerMedication(patient.id, index)}
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-[9px] px-2.5 py-1 rounded tracking-wide uppercase transition-all shadow-sm"
                          >
                            Administer (RFID Swap)
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* RFID Access & Emergency Backlog Split Panel */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* RFID Staff Visit Logs */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2">
                      <Users className="w-4 h-4 text-indigo-500" />
                      <span className="text-[10px] uppercase tracking-wider text-slate-600 font-bold">
                        RFID Staff Visit Logs (MFRC522 Check-ins)
                      </span>
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                      {bedStaffLogs.length > 0 ? (
                        bedStaffLogs.map(log => (
                          <div key={log.id} className="text-[10px] p-2 bg-slate-50 border border-slate-200 rounded flex justify-between items-center font-mono">
                            <div>
                              <span className="font-extrabold text-indigo-700 block">{log.staffName}</span>
                              <span className="text-slate-500 text-[9px]">{log.activityType}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-slate-400 text-[9px] block">Swiped: {log.timestamp}</span>
                              <span className="px-1.5 py-0.2 rounded bg-indigo-50 border border-indigo-100 text-indigo-700 text-[8px] font-bold">{log.status}</span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-6 text-slate-400 font-mono text-[10px] uppercase">
                          No recent RFID scans. RFID Node active.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Emergency Call History */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2">
                      <Shield className="w-4 h-4 text-rose-500" />
                      <span className="text-[10px] uppercase tracking-wider text-slate-600 font-bold">
                        Emergency Call History (Bed SOS Alarms)
                      </span>
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                      {bedAlerts.length > 0 ? (
                        bedAlerts.map(alt => (
                          <div key={alt.id} className={`text-[10px] p-2 border rounded flex justify-between items-center font-mono ${alt.handled ? 'bg-slate-50 border-slate-200' : 'bg-rose-50 border-rose-200 animate-pulse'}`}>
                            <div>
                              <span className="font-extrabold text-rose-700 block uppercase">{alt.type} Threshold</span>
                              <span className="text-slate-600 text-[9px]">{alt.title}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-slate-400 text-[9px] block">Time: {alt.timestamp}</span>
                              <span className={`px-1.5 py-0.2 rounded text-[8px] font-bold ${alt.handled ? 'bg-emerald-50 border border-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-800'}`}>
                                {alt.handled ? 'RESOLVED' : 'ACTIVE'}
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-6 text-slate-400 font-mono text-[10px] uppercase">
                          No alerts recorded. SOS touch operating normally.
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Direct clinical mock trigger tool */}
                <div className="bg-rose-50/50 border border-rose-100 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-rose-500" />
                    <span className="text-[10px] uppercase tracking-wider text-rose-800 font-extrabold">
                      Stress Testing (Simulate Clinical Incidents)
                    </span>
                  </div>
                  <p className="text-[10px] text-rose-700 leading-snug">
                    Forces physical telemetry thresholds to shift beyond secure parameters to verify real-time monitoring alarm cycles, alerting, and hardware log synchronizations of patient {patient.name}.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => onTriggerEmergency(bed.id, 'cardiac')}
                      className="bg-rose-600 hover:bg-rose-700 text-white font-mono font-bold text-[9px] px-2.5 py-1.5 rounded transition-all shadow"
                    >
                      TACHYCARDIA ALERT (145 BPM)
                    </button>
                    <button
                      onClick={() => onTriggerEmergency(bed.id, 'hypoxia')}
                      className="bg-red-500 hover:bg-red-600 text-white font-mono font-bold text-[9px] px-2.5 py-1.5 rounded transition-all shadow"
                    >
                      HYPOXIA CRISIS (84% SpO2)
                    </button>
                    <button
                      onClick={() => onTriggerEmergency(bed.id, 'fever')}
                      className="bg-orange-500 hover:bg-orange-600 text-white font-mono font-bold text-[9px] px-2.5 py-1.5 rounded transition-all shadow"
                    >
                      HYPERTHERMIA SPIKE (40.2C Temp)
                    </button>
                  </div>
                </div>

              </div>

            </div>
          ) : (
            /* ---- VACANT BED INTAKE INTAKE FORM ---- */
            <form onSubmit={handlePostAdmit} className="space-y-4">
              <div className="bg-yellow-50/60 border border-yellow-100 rounded-lg p-3 text-xs text-yellow-800">
                You are currently admitting a patient into <strong>{bed.ward} - {bed.label}</strong>. Enter clinical diagnostics and pre-scheduled medications to synchronize their IoT monitoring node.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Left profile entries */}
                <div className="space-y-3 bg-white p-4 border border-slate-200 rounded-lg">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block border-b border-slate-100 pb-1.5">
                    Basic Intake Metrics
                  </span>
                  
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-500 block">Full Name</label>
                    <input
                      required
                      type="text"
                      value={admitName}
                      onChange={(e) => setAdmitName(e.target.value)}
                      placeholder="e.g. Rahul Desikan, Kavitha Sen"
                      className="w-full text-xs p-2 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none bg-slate-50/50"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-500 block">Age (Years)</label>
                      <input
                        required
                        type="number"
                        min="1"
                        max="115"
                        value={admitAge}
                        onChange={(e) => setAdmitAge(Number(e.target.value))}
                        className="w-full text-xs p-2 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none bg-slate-50/50"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-500 block">Gender</label>
                      <select
                        value={admitGender}
                        onChange={(e) => setAdmitGender(e.target.value)}
                        className="w-full text-xs p-2 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none bg-slate-50/50"
                      >
                        <option>Male</option>
                        <option>Female</option>
                        <option>Other</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-500 block">Weight (kg)</label>
                      <input
                        required
                        type="number"
                        min="1"
                        max="300"
                        value={admitWeightKg}
                        onChange={(e) => setAdmitWeightKg(Number(e.target.value))}
                        className="w-full text-xs p-2 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none bg-slate-50/50"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-500 block">Primary Clinical Diagnosis</label>
                    <input
                      required
                      type="text"
                      value={admitCondition}
                      onChange={(e) => setAdmitCondition(e.target.value)}
                      placeholder="e.g. Diaphragmatic Hernia, Coronary Recovery"
                      className="w-full text-xs p-2 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none bg-slate-50/50"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-500 block">Attending Doctor Notes</label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Intake vitals baseline checks. Monitor 12-lead ECG. Oxygen protocol details..."
                      className="w-full h-24 text-xs p-2 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none resize-none bg-slate-50/50"
                    />
                  </div>
                </div>

                {/* Prescription medicine manager */}
                <div className="space-y-3 bg-white p-4 border border-slate-200 rounded-lg">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block border-b border-slate-100 pb-1.5">
                    Pre-Scheduled Medications prescriptions (Prescribe RX)
                  </span>

                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        placeholder="Med Name (e.g. Lasix)"
                        value={rxName}
                        onChange={(e) => setRxName(e.target.value)}
                        className="col-span-1 text-[11px] p-2 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Dose (e.g. 20mg)"
                        value={rxDosage}
                        onChange={(e) => setRxDosage(e.target.value)}
                        className="col-span-1 text-[11px] p-2 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none"
                      />
                      <select
                        value={rxSchedule}
                        onChange={(e) => setRxSchedule(e.target.value)}
                        className="col-span-1 text-[11px] p-2 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none"
                      >
                        <option>Once Daily</option>
                        <option>Twice Daily</option>
                        <option>Three Times Daily</option>
                        <option>Every 6 Hours</option>
                        <option>As Needed (PRN)</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={addRxItem}
                      className="w-full py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-xs font-bold transition-all border border-blue-200"
                    >
                      + Add Medication to Prescription List
                    </button>
                  </div>

                  {/* Registered lists */}
                  <div className="max-h-36 overflow-y-auto space-y-1 divide-y divide-slate-100">
                    {rxList.map((rx, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs py-1.5">
                        <div className="flex items-center gap-1.5">
                          <Pill className="w-3.5 h-3.5 text-blue-500" />
                          <span className="font-semibold text-slate-700">{rx.name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">({rx.dosage} - {rx.schedule})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeRxItem(idx)}
                          className="text-rose-500 hover:text-rose-700 text-[10px] font-bold"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                    {rxList.length === 0 && (
                      <div className="text-[10px] font-mono text-slate-400 italic text-center py-4">No medications selected yet</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Patient Submission */}
              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold transition-all flex items-center gap-2 shadow"
                >
                  <UserPlus className="w-4 h-4" />
                  Intake Patient to {bed.label} & Sync Sensors
                </button>
              </div>
            </form>
          )}

        </div>
      </div>
    </div>
  );
};
