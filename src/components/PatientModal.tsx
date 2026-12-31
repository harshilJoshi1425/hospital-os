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
  const [admitAddress, setAdmitAddress] = useState('');
  const [admitContactName, setAdmitContactName] = useState('');
  const [admitContactPhone, setAdmitContactPhone] = useState('');
  const [admitFamilyPin, setAdmitFamilyPin] = useState('1234');
  const [admitInitialCharge, setAdmitInitialCharge] = useState<number>(5000);
  const [admitAdvancePaid, setAdmitAdvancePaid] = useState<number>(2000);
  const [admitPayMethod, setAdmitPayMethod] = useState<'UPI' | 'Cash' | 'Card' | 'Insurance'>('UPI');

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

    const today = new Date().toISOString().slice(0, 10);
    const nowDisplay = new Date().toLocaleString();
    const initialCharge = Math.max(0, Number(admitInitialCharge) || 0);
    const advancePaid = Math.max(0, Number(admitAdvancePaid) || 0);

    onAdmit(bed.id, {
      name: admitName.trim(),
      age: Number(admitAge),
      gender: admitGender,
      condition: admitCondition.trim(),
      weightKg: Number(admitWeightKg),
      admittedAt: nowDisplay,
      address: admitAddress.trim() || 'Address pending at reception',
      emergencyContactName: admitContactName.trim() || 'Family Guardian',
      emergencyContactPhone: admitContactPhone.trim() || 'Not provided',
      familyPin: admitFamilyPin.trim() || '1234',
      notes: notes.trim() || 'Bed assigned. Initial check completed.',
      medications: rxList,
      billing: {
        totalBilled: initialCharge,
        amountPaid: advancePaid,
        items: initialCharge > 0
          ? [{ id: `bi-${Date.now()}`, description: `Admission & Bed Setup (${bed.label})`, category: 'Bed & Nursing', amount: initialCharge, addedAt: today }]
          : [],
        payments: advancePaid > 0
          ? [{ id: `pay-${Date.now()}`, amount: advancePaid, method: admitPayMethod, paidAt: nowDisplay, recordedBy: 'Reception / Admin' }]
          : [],
      },
    });
  };

  const handleSaveNotes = () => {
    if (patient) {
      onUpdateNotes(patient.id, notes);
      alert('Clinical record notes successfully committed!');
    }
  };

  return (
    <div className="fixed inset-0 bg-teal-950/20 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div 
        className="glass-surface rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden" 
        onClick={(e) => e.stopPropagation()}
        id="bedside-modal"
      >
        {/* Modal Status Header bar */}
        <div className="px-5 py-3.5 flex justify-between items-center bg-gradient-to-r from-[#0f766e] via-[#0d9488] to-[#0284c7] text-white select-none">
          <div className="flex items-center gap-3">
            <span className="font-mono bg-white/15 px-2.5 py-0.5 rounded font-semibold text-xs shrink-0">
              {bed.ward} · {bed.label}
            </span>
            <div className="flex flex-col">
              <h2 className="text-sm font-bold tracking-tight">
                {patient ? `Bedside Chart: ${patient.name}` : `Admit Patient to ${bed.label}`}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                bed.status === 'alert'
                  ? 'bg-rose-500 text-white'
                  : bed.status === 'vacant'
                    ? 'bg-white/15 text-slate-200'
                    : 'bg-emerald-500/20 text-emerald-200'
              }`}
            >
              {bed.status.toUpperCase()}
            </span>
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-white/10 rounded-lg btn-anim-icon-pop hover:rotate-90 text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-white/40">
          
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
                    {patient.address && (
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-mono block">Residential Address</span>
                        <span className="text-slate-600">{patient.address}</span>
                      </div>
                    )}
                    {patient.emergencyContactName && (
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-mono block">Emergency Contact</span>
                        <span className="text-slate-700 font-semibold">{patient.emergencyContactName}</span>
                        {patient.emergencyContactPhone && (
                          <span className="block text-[10px] font-mono text-slate-500">{patient.emergencyContactPhone}</span>
                        )}
                      </div>
                    )}
                    <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[10px] font-mono">
                      <span className="text-slate-400">FAMILY LOGIN</span>
                      <span className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded font-bold">{bed.label} · PIN {patient.familyPin || '1234'}</span>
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
                    className="w-full py-1.5 skeuo-btn-primary btn-anim-skew-light rounded text-xs font-bold"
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
                    className="w-full py-2 skeuo-btn btn-anim-skew-rose text-rose-700 rounded-lg text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    Discharge & Register Out Empty Lot
                  </button>
                </div>
              </div>

              {/* Right Column: Vitals Telemetry Monitor, Emergency simulators, Medications */}
              <div className="md:col-span-8 space-y-4">

                {/* Realtime Waveform and vitals status cards */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 text-slate-800 space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                      <span className="text-xs text-slate-700 font-semibold">
                        Telemetry Waveform (AD8232 Single-Lead ECG){isHardwareLive ? ' · Live ESP32' : ''}
                      </span>
                    </div>
                    <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                      patient.vitals.ecgStatus === 'Lead off'
                        ? 'text-amber-700 bg-amber-50 border-amber-200'
                        : patient.vitals.ecgStatus === 'Arrhythmia'
                        ? 'text-rose-700 bg-rose-50 border-rose-200'
                        : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    }`}>
                      {patient.vitals.ecgStatus === 'Lead off' 
                        ? 'AD8232 Leads Off' 
                        : patient.vitals.ecgStatus === 'Arrhythmia' 
                        ? 'Arrhythmia Detected' 
                        : 'Normal Sinus Rhythm'}
                    </span>
                  </div>

                  {/* Clinical ECG Strip */}
                  <div className="h-28 w-full flex items-center relative">
                    <LiveEcgMonitor 
                      theme="clinical"
                      color={patient.vitals.ecgStatus === 'Lead off' ? '#dc2626' : (patient.vitals.ecgStatus === 'Arrhythmia' || bed.status === 'alert' ? '#e11d48' : '#0d9488')} 
                      speed={patient.vitals.ecgStatus === 'Arrhythmia' || bed.status === 'alert' ? 7 : 4}
                      amplitude={patient.vitals.ecgStatus === 'Arrhythmia' || bed.status === 'alert' ? 24 : 15}
                      height={100}
                      isFlat={patient.vitals.ecgStatus === 'Lead off'}
                      samples={isHardwareLive ? hardwareTelemetry?.ecgSamples : undefined}
                    />
                    {patient.vitals.ecgStatus === 'Lead off' && (
                      <span className="absolute left-1/2 -translate-x-1/2 text-amber-700 font-mono text-[10px] font-semibold border border-amber-200 bg-amber-50 px-2.5 py-0.5 rounded-full">
                        ECG Leads Off
                      </span>
                    )}
                  </div>

                  {/* Clean Sensor Tiles */}
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
                    
                    <div className="bg-[#FAFBFB] col-span-1 p-2.5 rounded-lg border border-slate-200/80 flex flex-col justify-between">
                      <div className="flex justify-between items-start">
                        <span className="text-[10px] text-slate-500 font-medium">Heart Rate</span>
                        <Heart className={`w-3.5 h-3.5 ${patient.vitals.heartRate > 100 ? 'text-rose-500' : 'text-slate-400'}`} />
                      </div>
                      <div className="mt-1">
                        <div className="flex items-baseline gap-1">
                          <span className={`text-lg font-bold font-mono ${patient.vitals.heartRate > 100 || (patient.vitals.heartRate < 60 && patient.vitals.heartRate > 0) ? 'text-rose-600' : 'text-slate-900'}`}>
                            {patient.vitals.heartRate > 0 ? patient.vitals.heartRate : '--'}
                          </span>
                          <span className="text-[10px] text-slate-400">BPM</span>
                        </div>
                        <span className="text-[10px] text-slate-400 block">
                          {patient.vitals.heartRate > 0 ? 'MAX30102' : 'Place finger'}
                        </span>
                      </div>
                    </div>

                    <div className="bg-[#FAFBFB] col-span-1 p-2.5 rounded-lg border border-slate-200/80 flex flex-col justify-between">
                      <div className="flex justify-between items-start">
                        <span className="text-[10px] text-slate-500 font-medium">SpO₂ Oxygen</span>
                        <div className={`w-2 h-2 rounded-full ${patient.vitals.spo2 > 0 && patient.vitals.spo2 < 93 ? 'bg-rose-500' : 'bg-emerald-500'}`}></div>
                      </div>
                      <div className="mt-1">
                        <div className="flex items-baseline gap-1">
                          <span className={`text-lg font-bold font-mono ${patient.vitals.spo2 > 0 && patient.vitals.spo2 < 93 ? 'text-rose-600' : 'text-emerald-700'}`}>
                            {patient.vitals.spo2 > 0 ? patient.vitals.spo2 : '--'}
                          </span>
                          <span className="text-[10px] text-slate-400">%</span>
                        </div>
                        <span className="text-[10px] text-slate-400 block">
                          {patient.vitals.spo2 > 0 ? 'MAX30102' : 'Place finger'}
                        </span>
                      </div>
                    </div>

                    <div className="bg-[#FAFBFB] col-span-1 p-2.5 rounded-lg border border-slate-200/80 flex flex-col justify-between">
                      <div className="flex justify-between items-start">
                        <span className="text-[10px] text-slate-500 font-medium">Body Temp</span>
                        <Thermometer className="w-3.5 h-3.5 text-slate-400" />
                      </div>
                      <div className="mt-1">
                        <div className="flex items-baseline gap-1">
                          <span className={`text-lg font-bold font-mono ${patient.vitals.temperature > 37.8 ? 'text-amber-600' : 'text-slate-900'}`}>
                            {patient.vitals.temperature > 0 ? patient.vitals.temperature : '--'}
                          </span>
                          <span className="text-[10px] text-slate-400">°C</span>
                        </div>
                        <span className="text-[10px] text-slate-400 block">
                          {isHardwareLive ? (hardwareTelemetry?.temperatureValid ? 'DS18B20 Live' : 'Probe waiting') : 'DS18B20'}
                        </span>
                      </div>
                    </div>

                    <div className="bg-[#FAFBFB] col-span-1 p-2.5 rounded-lg border border-slate-200/80 flex flex-col justify-between">
                      <div className="flex justify-between items-start">
                        <span className="text-[10px] text-slate-500 font-medium">Air Quality</span>
                        <Radio className="w-3.5 h-3.5 text-slate-400" />
                      </div>
                      <div className="mt-1">
                        <div className="flex items-baseline gap-1">
                          <span className={`text-lg font-bold font-mono ${isHardwareLive && hardwareTelemetry?.gasDetected ? 'text-rose-600' : 'text-emerald-700'}`}>
                            {patient.vitals.aqi}
                          </span>
                          <span className="text-[10px] text-slate-400">AQI</span>
                        </div>
                        <span className={`text-[10px] block truncate ${isHardwareLive && hardwareTelemetry?.gasDetected ? 'text-rose-600 font-semibold' : 'text-slate-400'}`}>
                          {isHardwareLive ? (hardwareTelemetry?.gasDetected ? 'MQ2 Gas Alert' : 'MQ2 Live OK') : 'MQ2 Sensor'}
                        </span>
                      </div>
                    </div>

                    <div className="bg-[#FAFBFB] col-span-2 lg:col-span-1 p-2.5 rounded-lg border border-slate-200/80 flex flex-col justify-between">
                      <div className="flex justify-between items-start">
                        <span className="text-[10px] text-slate-500 font-medium">Bed Presence</span>
                        <Activity className="w-3.5 h-3.5 text-slate-400" />
                      </div>
                      <div className="mt-1">
                        <div className="flex items-baseline gap-1">
                          <span className="text-sm font-bold text-slate-800">
                            {isHardwareLive && !hardwareTelemetry?.distanceValid ? 'No Echo' : patient.vitals.bedDistance < 50 ? 'Present' : 'Absent'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            ({isHardwareLive && !hardwareTelemetry?.distanceValid ? '--' : patient.vitals.bedDistance}cm)
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 block">
                          {isHardwareLive ? 'HC-SR04 Live' : 'HC-SR04'}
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
                            className="skeuo-btn-primary btn-anim-jello font-bold text-[9px] px-2.5 py-1 rounded tracking-wide uppercase"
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
                      className="skeuo-btn-danger btn-anim-sos-beacon font-mono font-bold text-[9px] px-2.5 py-1.5 rounded"
                    >
                      TACHYCARDIA ALERT (145 BPM)
                    </button>
                    <button
                      onClick={() => onTriggerEmergency(bed.id, 'hypoxia')}
                      className="skeuo-btn-danger btn-anim-jello font-mono font-bold text-[9px] px-2.5 py-1.5 rounded"
                    >
                      HYPOXIA CRISIS (84% SpO2)
                    </button>
                    <button
                      onClick={() => onTriggerEmergency(bed.id, 'fever')}
                      className="bg-orange-500 hover:bg-orange-600 text-white btn-anim-jello font-mono font-bold text-[9px] px-2.5 py-1.5 rounded shadow"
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
                    <label className="text-[10px] uppercase font-bold text-slate-500 block">Patient Address</label>
                    <input
                      type="text"
                      value={admitAddress}
                      onChange={(e) => setAdmitAddress(e.target.value)}
                      placeholder="House/Street, City, PIN"
                      className="w-full text-xs p-2 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none bg-slate-50/50"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-500 block">Emergency Contact</label>
                      <input
                        type="text"
                        value={admitContactName}
                        onChange={(e) => setAdmitContactName(e.target.value)}
                        placeholder="Guardian name"
                        className="w-full text-xs p-2 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none bg-slate-50/50"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-500 block">Contact Phone</label>
                      <input
                        type="text"
                        value={admitContactPhone}
                        onChange={(e) => setAdmitContactPhone(e.target.value)}
                        placeholder="+91 98..."
                        className="w-full text-xs p-2 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none bg-slate-50/50"
                      />
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-indigo-50/80 border border-indigo-200 space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="font-bold text-indigo-800">FAMILY BED LOGIN ACCESS</span>
                      <span className="bg-white px-2 py-0.5 rounded border border-indigo-200 text-indigo-700 font-bold">ID: {bed.label}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[9px] uppercase font-bold text-slate-500 block">Family PIN</label>
                        <input
                          type="text"
                          value={admitFamilyPin}
                          onChange={(e) => setAdmitFamilyPin(e.target.value)}
                          placeholder="1234"
                          className="w-full text-xs font-mono p-1.5 border border-indigo-200 rounded bg-white outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] uppercase font-bold text-slate-500 block">Init Charge (₹)</label>
                        <input
                          type="number"
                          min="0"
                          value={admitInitialCharge}
                          onChange={(e) => setAdmitInitialCharge(Number(e.target.value))}
                          className="w-full text-xs font-mono p-1.5 border border-indigo-200 rounded bg-white outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] uppercase font-bold text-slate-500 block">Advance Paid (₹)</label>
                        <input
                          type="number"
                          min="0"
                          value={admitAdvancePaid}
                          onChange={(e) => setAdmitAdvancePaid(Number(e.target.value))}
                          className="w-full text-xs font-mono p-1.5 border border-indigo-200 rounded bg-white outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9px] text-indigo-700 font-mono">Advance Mode:</span>
                      <select
                        value={admitPayMethod}
                        onChange={(e) => setAdmitPayMethod(e.target.value as 'UPI' | 'Cash' | 'Card' | 'Insurance')}
                        className="text-[10px] font-mono px-2 py-1 border border-indigo-200 rounded bg-white outline-none"
                      >
                        <option value="UPI">UPI</option>
                        <option value="Cash">Cash</option>
                        <option value="Card">Card</option>
                        <option value="Insurance">Insurance</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-500 block">Attending Doctor Notes</label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Intake vitals baseline checks. Monitor 12-lead ECG. Oxygen protocol details..."
                      className="w-full h-16 text-xs p-2 border border-slate-200 rounded focus:ring-1 focus:ring-blue-500 outline-none resize-none bg-slate-50/50"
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
                      className="w-full py-1.5 skeuo-btn btn-anim-skew text-teal-700 rounded text-xs font-bold"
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
                          className="text-rose-500 hover:text-rose-700 text-[10px] font-bold btn-anim-jello px-1.5 py-0.5 rounded"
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
                  className="px-4 py-2 skeuo-btn btn-anim-skew text-slate-700 rounded text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 skeuo-btn-primary btn-anim-orbit rounded text-xs font-bold flex items-center gap-2"
                >
                  <span className="btn-orbit-rim" aria-hidden="true" />
                  <UserPlus className="w-4 h-4 btn-orbit-icon" />
                  <span>Intake Patient to {bed.label} & Sync Sensors</span>
                </button>
              </div>
            </form>
          )}

        </div>
      </div>
    </div>
  );
};
