import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Heart, Radio, Search, ShieldAlert, Users } from 'lucide-react';
import { Bed, EmergencyAlert, ESPNode, HardwareTelemetry, MedicineLog, Patient, SensorReading, StaffLog, StaffProfile } from './types';
import { initialBeds, initialPatients, initialStaffLogs, initialAlerts, initialESPNodes, randomBedVitals, staffMembers } from './data';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { PatientModal } from './components/PatientModal';
import { HardwareSimulator } from './components/HardwareSimulator';
import { LiveEcgMonitor } from './components/VitalsTelemetry';
import { firebaseService } from './services/firebaseService';
import { googleSheetsService } from './services/googleSheetsService';
import { DevicesPanel, GoogleSheetsPanel, MedicineLogsPanel, SensorReadingsPanel, StaffProfilesPanel, TelemetryPanel } from './CloudPanels';

type Doctor = { id: string; name: string; dept: string };

const doctors: Doctor[] = [
  { id: 'doc1', name: 'Dr. Ananya Sharma', dept: 'Oncology Palliative Lead' },
  { id: 'doc2', name: 'Dr. Meena S.', dept: 'Hospice Specialist' },
  { id: 'doc3', name: 'Dr. Rohit Verma', dept: 'Comfort Therapy Senior' },
];

const now = () => new Date().toTimeString().split(' ')[0];

const findHardwareForBed = (bedId: string, list: HardwareTelemetry[]): HardwareTelemetry | undefined => {
  const padded = `BED${bedId.padStart(2, '0')}`;
  return list.find(
    (t) =>
      t.bedId === bedId ||
      t.nodeId === padded ||
      t.nodeId === `BED${bedId}` ||
      (bedId === '1' && t.nodeId === 'NODE-01')
  );
};

const isTelemetryFresh = (t: HardwareTelemetry | undefined, nowMs: number): boolean => {
  if (!t?.updatedAt) return false;
  const ms = Date.parse(t.updatedAt);
  return !Number.isNaN(ms) && nowMs - ms < 35_000;
};

const mapHardwareToVitals = (hw: HardwareTelemetry, fallback: Patient['vitals']): Patient['vitals'] => {
  const heartRate = hw.heartRateValid && hw.heartRateBpm != null ? Math.round(hw.heartRateBpm) : 0;
  const spo2 = hw.spo2Valid && hw.spo2 != null ? Math.round(hw.spo2) : 0;
  const temperature = hw.temperatureValid && hw.temperatureC != null ? Number(hw.temperatureC.toFixed(1)) : 0;
  const aqi =
    hw.gasValid && hw.gasAnalog != null
      ? Math.min(500, Math.max(15, Math.round((hw.gasAnalog / 4095) * 485 + 15)))
      : fallback.aqi;
  const bedDistance = hw.distanceValid && hw.distanceCm != null ? Math.round(hw.distanceCm) : 0;
  const ecgStatus: Patient['vitals']['ecgStatus'] = hw.ecgLeadsOff
    ? 'Lead off'
    : hw.heartRateValid && hw.heartRateBpm != null && (hw.heartRateBpm > 110 || hw.heartRateBpm < 50)
      ? 'Arrhythmia'
      : 'Normal';

  return {
    ...fallback,
    heartRate,
    spo2,
    temperature,
    aqi,
    bedDistance,
    ecgStatus,
    updatedAt: hw.updatedAt ?? new Date().toISOString(),
  };
};

export default function App() {
  const [bedsRaw, setBeds] = useState(initialBeds);
  const [patients, setPatients] = useState(initialPatients);
  const [alerts, setAlerts] = useState(initialAlerts);
  const [staffLogs, setStaffLogs] = useState(initialStaffLogs);
  const [devices, setDevices] = useState<ESPNode[]>(initialESPNodes);
  const [staffProfiles, setStaffProfiles] = useState<StaffProfile[]>([]);
  const [medicineLogs, setMedicineLogs] = useState<MedicineLog[]>([]);
  const [sensorReadings, setSensorReadings] = useState<SensorReading[]>([]);
  const [telemetry, setTelemetry] = useState<HardwareTelemetry[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeTab, setActiveTab] = useState('bed-console');
  const [focusedBedId, setFocusedBedId] = useState('1');
  const [selectedBed, setSelectedBed] = useState<Bed | null>(null);
  const cloudOn = firebaseService.isAvailable();
  const [firebaseSynced, setFirebaseSynced] = useState(false); // flips to true on the first Firestore snapshot
  const [isSimulating, setIsSimulating] = useState(true);
  const [isIntermittentWifi, setIsIntermittentWifi] = useState(false);
  const [currentDoctor, setCurrentDoctor] = useState(doctors[0]);
  const [serialLogs, setSerialLogs] = useState([
    '14:22:10 [BOOT] ESP32-S3 Core initialized successfully.',
    '14:22:11 [WIFI] Connected to SSID: HospitalOS-Secure',
    '14:22:11 [RFID] RC522 Reader configured on SPI',
    '14:22:12 [MESH] Synced sub-nodes: BED-01, BED-03, BED-04, BED-06',
    '14:22:15 [SENSOR] DS18B20 calibrated. Node sync complete.',
  ]);

  const addLog = (message: string) => setSerialLogs((current) => [`${now()} ${message}`, ...current].slice(0, 48));
  // Fire-and-forget Firestore write; failures (e.g. permission-denied) show in the serial log + console.
  const cloud = (task: Promise<unknown>) => task.catch((error: any) => {
    console.error('[Firebase] write failed:', error);
    addLog(`[FIREBASE] write failed: ${error?.code ?? error?.message}`);
    setFirebaseSynced(false);
  });

  // Periodically advance clock for live vs stale ESP32 telemetry checks
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  // Merge live ESP32 hardware telemetry over simulated patient vitals when a node is actively streaming
  const effectivePatients = useMemo(() => patients.map((patient) => {
    const hw = findHardwareForBed(patient.bedId, telemetry);
    if (!hw || !isTelemetryFresh(hw, nowMs)) return patient;
    return {
      ...patient,
      vitals: mapHardwareToVitals(hw, patient.vitals),
    };
  }), [patients, telemetry, nowMs]);

  const occupiedPatients = effectivePatients.filter((patient) => patient.bedId);
  const activeAlerts = alerts.filter((alert) => !alert.handled);

  // Beds are derived: occupancy comes from patient.bedId (so cloud patients show up in the grid)
  // and the red 'alert' state comes from unhandled alerts.
  const beds: Bed[] = useMemo(() => bedsRaw.map((bed) => {
    const patient = effectivePatients.find((p) => p.bedId === bed.id);
    if (!patient) return { ...bed, patientId: undefined, status: 'vacant' as const };
    const hasAlert = alerts.some((a) => !a.handled && a.bedId === bed.id);
    const status = hasAlert ? 'alert' as const : bed.status === 'vacant' || bed.status === 'alert' ? 'stable' as const : bed.status;
    return { ...bed, patientId: patient.id, status };
  }), [bedsRaw, effectivePatients, alerts]);

  // Resolve RFID UIDs in staff logs against Firestore staffProfiles when available
  const resolvedStaffLogs = useMemo(() => staffLogs.map((log) => {
    if (!log.rfidTag) return log;
    const match = staffProfiles.find((p) => p.rfidTag && p.rfidTag.toUpperCase() === log.rfidTag?.toUpperCase());
    return match ? { ...log, staffName: match.name } : log;
  }), [staffLogs, staffProfiles]);

  // ---- FIRESTORE REAL-TIME LISTENERS (cleanup matters: StrictMode mounts effects twice in dev) ----
  const simulatingRef = useRef(isSimulating);
  simulatingRef.current = isSimulating;
  useEffect(() => {
    if (!firebaseService.isAvailable()) return;
    const fail = (error: Error) => {
      setFirebaseSynced(false);
      addLog(`[FIREBASE] ${(error as any).code ?? 'error'}: ${error.message}`);
    };
    const unsubscribers = [
      firebaseService.subscribePatients((list) => {
        setFirebaseSynced(true);
        // While the simulator runs, keep its fast-moving vitals instead of the last saved ones.
        setPatients((prev) => list.map((p) => {
          const local = simulatingRef.current ? prev.find((x) => x.id === p.id) : undefined;
          return local ? { ...p, vitals: local.vitals, vitalsHistory: local.vitalsHistory } : p;
        }));
      }, fail),
      firebaseService.subscribeActiveAlerts((list) => setAlerts(list), fail),
      firebaseService.subscribeHardwareTelemetry((list) => setTelemetry(list), fail),
      firebaseService.subscribeBeds((list) => setBeds(list.length ? list : initialBeds), fail), // empty collection -> keep local layout
      firebaseService.subscribeDevices((list) => setDevices(list), fail),
      firebaseService.subscribeStaffProfiles((list) => setStaffProfiles(list), fail),
      firebaseService.subscribeStaffLogs((list) => setStaffLogs(list), fail),
      firebaseService.subscribeMedicineLogs((list) => setMedicineLogs(list), fail),
      firebaseService.subscribeSensorReadings((list) => setSensorReadings(list), fail),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe?.());
  }, []);

  // Append real ESP32 packets to patient vitalsHistory + serial logs when new hardware packets arrive
  const lastPacketStampRef = useRef<Record<string, string>>({});
  useEffect(() => {
    const checkNow = Date.now();
    telemetry.forEach((t) => {
      if (!t.updatedAt || !isTelemetryFresh(t, checkNow)) return;
      if (lastPacketStampRef.current[t.nodeId] === t.updatedAt) return;
      const firstPacket = !(t.nodeId in lastPacketStampRef.current);
      lastPacketStampRef.current[t.nodeId] = t.updatedAt;

      if (firstPacket) {
        addLog(`[ESP32] Live hardware telemetry stream linked from ${t.nodeId}`);
      }

      setPatients((prev) =>
        prev.map((p) => {
          const matched = findHardwareForBed(p.bedId, [t]);
          if (!matched) return p;
          const mapped = mapHardwareToVitals(t, p.vitals);
          return {
            ...p,
            vitals: mapped,
            vitalsHistory: [
              ...p.vitalsHistory.slice(-11),
              {
                timestamp: now(),
                heartRate: mapped.heartRate,
                spo2: mapped.spo2,
                temperature: mapped.temperature,
                bloodPressure: mapped.bloodPressure,
                bedDistance: mapped.bedDistance,
              },
            ],
          };
        })
      );
    });
  }, [telemetry]);

  const effectivePatientsRef = useRef(effectivePatients);
  effectivePatientsRef.current = effectivePatients;
  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;

  // Simulator ticks every 3.5 s on screen; save to Firestore only once a minute (free tier = 20K writes/day).
  useEffect(() => {
    if (!cloudOn) return;
    const timer = window.setInterval(() => {
      const checkNow = Date.now();
      effectivePatientsRef.current.forEach((p) => {
        const hwLive = isTelemetryFresh(findHardwareForBed(p.bedId, telemetryRef.current), checkNow);
        if (isSimulating || hwLive) {
          cloud(firebaseService.updatePatient(p.id, { vitals: p.vitals, vitalsHistory: p.vitalsHistory }));
        }
      });
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [cloudOn, isSimulating]);

  // Simulated nodes also append one sensorReadings doc per patient every 5 min (skip beds with real ESP32 hardware).
  useEffect(() => {
    if (!cloudOn || !isSimulating) return;
    const timer = window.setInterval(() => {
      const checkNow = Date.now();
      effectivePatientsRef.current.forEach((p) => {
        const hwLive = isTelemetryFresh(findHardwareForBed(p.bedId, telemetryRef.current), checkNow);
        if (hwLive) return;
        cloud(firebaseService.createSensorReading({
          bedId: p.bedId, patientId: p.id, nodeId: `BED${p.bedId.padStart(2, '0')}`,
          heartRate: p.vitals.heartRate, spo2: p.vitals.spo2, temperature: p.vitals.temperature, aqi: p.vitals.aqi,
          bloodPressure: p.vitals.bloodPressure, ecgStatus: p.vitals.ecgStatus, sosPressed: false, source: 'simulator',
        }));
      });
    }, 300_000);
    return () => window.clearInterval(timer);
  }, [cloudOn, isSimulating]);

  const systemHealth = Math.max(10, 100 - activeAlerts.length * 15 - (isIntermittentWifi ? 12 : 0));
  const focusedPatient = effectivePatients.find((patient) => patient.bedId === focusedBedId);
  const focusedTelemetry = findHardwareForBed(focusedBedId, telemetry);
  const focusedHardwareLive = isTelemetryFresh(focusedTelemetry, nowMs);
  const activeEmergency = activeAlerts[0];

  useEffect(() => {
    if (!isSimulating) return;
    const timer = window.setInterval(() => {
      const checkNow = Date.now();
      setPatients((current) => current.map((patient) => {
        // Never overwrite a bed that has live ESP32 hardware connected
        const hw = findHardwareForBed(patient.bedId, telemetryRef.current);
        if (isTelemetryFresh(hw, checkNow)) return patient;

        const vitals = randomBedVitals(beds.find((bed) => bed.id === patient.bedId)?.status || 'stable');
        return { ...patient, vitals: { ...patient.vitals, ...vitals, updatedAt: new Date().toISOString() }, vitalsHistory: [...patient.vitalsHistory.slice(-11), { ...vitals, timestamp: now() }] };
      }));
    }, 3500);
    return () => window.clearInterval(timer);
  }, [beds, isSimulating]);

  const triggerSOS = (bedId: string) => {
    const alert: EmergencyAlert = { id: `alert-${Date.now()}`, createdAt: Date.now(), timestamp: now(), type: 'SOS', title: 'Physical SOS button activated', description: 'Immediate bedside assistance requested.', bedId, handled: false };
    setAlerts((current) => [alert, ...current]);
    if (cloudOn) cloud(firebaseService.createAlert(alert));
    googleSheetsService.appendRow('Alerts', { type: alert.type, title: alert.title, description: alert.description, bedId, handled: false, source: 'Dashboard' });
    setBeds((current) => current.map((bed) => bed.id === bedId ? { ...bed, status: 'alert' } : bed));
    addLog(`[ALERT] SOS triggered at BED-${bedId}`);
  };

  const acknowledgeAlert = (id: string) => {
    setAlerts((current) => current.map((alert) => alert.id === id ? { ...alert, handled: true } : alert));
    if (cloudOn) cloud(firebaseService.updateAlert(id, { handled: true }));
  };

  const swayVitals = () => {
    const checkNow = Date.now();
    setPatients((current) => current.map((patient) => {
      if (isTelemetryFresh(findHardwareForBed(patient.bedId, telemetryRef.current), checkNow)) return patient;
      return { ...patient, vitals: { ...patient.vitals, ...randomBedVitals(beds.find((bed) => bed.id === patient.bedId)?.status || 'stable') } };
    }));
    addLog('[SENSOR] Global analog signal drift update dispatched');
  };

  const addStaffLog = (staffName: string, activityType: string, bedId: string) => {
    const entry: StaffLog = { id: `log-${Date.now()}`, createdAt: Date.now(), timestamp: now(), staffName, activityType, location: `BED ${bedId}`, bedId, status: 'COMPLETED' };
    setStaffLogs((current) => [entry, ...current]);
    if (cloudOn) cloud(firebaseService.createStaffLog({ ...entry, bedId }));
    googleSheetsService.appendRow('StaffLogs', { staffName, activityType, location: entry.location, bedId, rfidTag: '', status: entry.status });
    addLog(`[RFID] ${staffName} completed ${activityType} at BED ${bedId}`);
  };

  const admitPatient = (bedId: string, data: Omit<Patient, 'id' | 'bedId' | 'vitals' | 'vitalsHistory'>) => {
    const patient: Patient = { ...data, id: `p-${Date.now()}`, bedId, vitals: { ...randomBedVitals('stable'), aqi: 42 }, vitalsHistory: [] };
    setPatients((current) => [...current, patient]);
    if (cloudOn) cloud(firebaseService.createPatient({ ...patient, vitals: { ...patient.vitals, updatedAt: new Date().toISOString() } }));
    setBeds((current) => current.map((bed) => bed.id === bedId ? { ...bed, patientId: patient.id, status: 'stable' } : bed));
    setSelectedBed(null);
  };

  const updatePatientNotes = (id: string, notes: string) => {
    setPatients((current) => current.map((patient) => patient.id === id ? { ...patient, notes } : patient));
    if (cloudOn) cloud(firebaseService.updatePatient(id, { notes }));
  };
  const dischargePatient = (patientId: string, bedId: string) => {
    setPatients((current) => current.filter((patient) => patient.id !== patientId));
    if (cloudOn) cloud(firebaseService.deletePatient(patientId));
    setBeds((current) => current.map((bed) => bed.id === bedId ? { ...bed, patientId: undefined, status: 'vacant' } : bed));
    setSelectedBed(null);
  };
  const administerMedication = (patientId: string, medIndex: number) => {
    const given = (med: Patient['medications'][number], index: number) => index === medIndex ? { ...med, status: 'given' as const, administeredAt: now() } : med;
    setPatients((current) => current.map((patient) => patient.id === patientId ? { ...patient, medications: patient.medications.map(given) } : patient));
    const target = effectivePatients.find((patient) => patient.id === patientId);
    if (target) {
      const med = target.medications[medIndex];
      if (cloudOn) {
        cloud(firebaseService.updatePatient(patientId, { medications: target.medications.map(given) }));
        if (med) cloud(firebaseService.createMedicineLog({ patientId, bedId: target.bedId, patientName: target.name, medicationName: med.name, dosage: med.dosage, schedule: med.schedule, status: 'given', administeredBy: currentDoctor.name, rfidVerified: false }));
      }
      if (med) {
        googleSheetsService.appendRow('MedicineLogs', {
          patientName: target.name, bedId: target.bedId, medicationName: med.name,
          dosage: med.dosage, schedule: med.schedule, status: 'given', administeredBy: currentDoctor.name,
        });
      }
    }
  };

  const renderBedConsole = () => (
    <div className="flex flex-col gap-4 h-full overflow-y-auto p-5">
      <div className="flex items-center justify-between"><div><h2 className="text-lg font-black text-slate-800">Bedside Command Console</h2><p className="text-xs text-slate-500 mt-1">Real-time ward overview and patient comfort monitoring.</p></div><div className="flex items-center gap-2 text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2"><span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> SYSTEM HEALTH {systemHealth}%</div></div>
      <div className="grid grid-cols-4 gap-3">
        <Metric icon={<Heart />} label="ACTIVE PATIENTS" value={occupiedPatients.length} color="text-rose-500" />
        <Metric icon={<Radio />} label="OCCUPIED BEDS" value={beds.filter((bed) => bed.patientId).length} color="text-indigo-500" />
        <Metric icon={<ShieldAlert />} label="ACTIVE ALERTS" value={activeAlerts.length} color="text-amber-500" />
        <Metric icon={<Users />} label="STAFF ON DUTY" value={staffProfiles.length ? staffProfiles.filter((s) => s.onDuty).length : staffMembers.length} color="text-emerald-500" />
      </div>
      <div className="grid grid-cols-4 gap-3">{beds.map((bed) => {
        const patient = effectivePatients.find((item) => item.id === bed.patientId);
        const hw = findHardwareForBed(bed.id, telemetry);
        const hwLive = isTelemetryFresh(hw, nowMs);
        return <button key={bed.id} onClick={() => setSelectedBed(bed)} className={`text-left bg-white border rounded-xl p-3 shadow-sm hover:shadow-md transition-all ${bed.status === 'alert' ? 'border-rose-300 ring-2 ring-rose-100' : hwLive ? 'border-emerald-300 ring-1 ring-emerald-100' : 'border-slate-200'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-black text-slate-700">{bed.label}</span>
              {hwLive && <span className="text-[8px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded">ESP32 LIVE</span>}
            </div>
            <span className={`w-2.5 h-2.5 rounded-full ${bed.status === 'alert' ? 'bg-rose-500 animate-pulse' : bed.patientId ? bed.status === 'routine' ? 'bg-blue-500' : 'bg-emerald-500' : 'bg-slate-300'}`} />
          </div>
          <p className="text-[10px] text-slate-400 mt-2">{bed.ward}</p><p className="text-xs font-bold text-slate-700 mt-3 truncate">{patient?.name || 'VACANT BED'}</p>
          <p className="text-[10px] text-slate-500 mt-1">
            {patient
              ? `${patient.vitals.heartRate > 0 ? `${patient.vitals.heartRate} BPM` : '-- BPM'} · ${patient.vitals.spo2 > 0 ? `${patient.vitals.spo2}%` : '--%'} SpO₂`
              : hwLive && hw
                ? `${hw.temperatureValid && hw.temperatureC ? `${hw.temperatureC.toFixed(1)}°C` : 'ESP32 Connected'} · ${hw.distanceValid && hw.distanceCm ? `${hw.distanceCm.toFixed(0)}cm` : 'Sensors Ready'}`
                : 'Available for admission'}
          </p>
        </button>;
      })}</div>
      {focusedPatient && (
        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-2 bg-slate-950 rounded-xl p-4">
            <div className="flex justify-between text-white">
              <div>
                <p className="text-[10px] font-mono text-indigo-300">
                  LIVE ECG · {focusedPatient.name} {focusedHardwareLive ? `· ESP32 [${focusedTelemetry?.nodeId}]` : ''}
                </p>
                <p className="text-xs text-slate-400 mt-1">{focusedPatient.condition}</p>
              </div>
              <span className={`text-[10px] font-mono ${focusedPatient.vitals.ecgStatus === 'Lead off' ? 'text-amber-400' : 'text-emerald-400'}`}>
                {focusedPatient.vitals.ecgStatus === 'Lead off' ? 'LEADS OFF' : focusedHardwareLive ? 'HARDWARE LIVE' : 'SIGNAL ACTIVE'}
              </span>
            </div>
            <div className="h-28 mt-3">
              <LiveEcgMonitor
                color={focusedPatient.vitals.ecgStatus === 'Lead off' ? '#ef4444' : focusedPatient.vitals.ecgStatus === 'Arrhythmia' ? '#f43f5e' : '#34d399'}
                amplitude={18}
                height={100}
                isFlat={focusedPatient.vitals.ecgStatus === 'Lead off'}
                samples={focusedHardwareLive ? focusedTelemetry?.ecgSamples : undefined}
              />
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-[10px] font-mono text-slate-400">
              {focusedHardwareLive ? 'LIVE HARDWARE VITALS' : 'PATIENT VITALS'}
            </p>
            {[
              ['Heart rate', focusedPatient.vitals.heartRate > 0 ? `${focusedPatient.vitals.heartRate} BPM` : '-- BPM'],
              ['SpO₂', focusedPatient.vitals.spo2 > 0 ? `${focusedPatient.vitals.spo2}%` : '--%'],
              ['Temperature', focusedPatient.vitals.temperature > 0 ? `${focusedPatient.vitals.temperature} °C` : '-- °C'],
              ['Bed distance', `${focusedPatient.vitals.bedDistance > 0 ? `${focusedPatient.vitals.bedDistance} cm` : '--'}`],
            ].map(([label, value]) => (
              <div className="flex justify-between border-b border-slate-100 py-3 text-xs" key={label}>
                <span className="text-slate-500">{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
        </div>
      )}
      <HardwareSimulator beds={beds} onTriggerSOS={triggerSOS} onRFIDSwipe={addStaffLog} onVitalsSway={swayVitals} onToggleSignalInterference={() => setIsIntermittentWifi((value) => !value)} isIntermittentWifi={isIntermittentWifi} onAppendSystemLog={addLog} />
    </div>
  );

  const renderContent = () => {
    if (activeTab === 'bed-console' || activeTab === 'dashboard' || activeTab === 'ward') return renderBedConsole();
    if (activeTab === 'patients') return <ListPage title="Patient Directory" items={effectivePatients.map((patient) => `${patient.name} · Bed ${patient.bedId} · ${patient.condition} · HR ${patient.vitals.heartRate > 0 ? patient.vitals.heartRate : '--'} BPM`)} />;
    if (activeTab === 'staff') return <div className="h-full overflow-y-auto"><div className="p-5 pb-0"><StaffProfilesPanel profiles={staffProfiles} /></div><ListPage title="Staff Activity Log" items={resolvedStaffLogs.map((log) => `${log.timestamp} · ${log.staffName} · ${log.activityType} · ${log.location}${log.rfidTag ? ` · RFID ${log.rfidTag}` : ''} · ${log.status}`)} /></div>;
    if (activeTab === 'alerts') return <div className="p-5 space-y-3"><h2 className="text-lg font-black">Alerts Center</h2>{alerts.map((alert) => <div className={`bg-white border rounded-xl p-4 flex items-center justify-between ${alert.handled ? 'opacity-60' : 'border-rose-200'}`} key={alert.id}><div><p className="text-xs font-bold">{alert.title}</p><p className="text-[11px] text-slate-500 mt-1">{alert.timestamp} · {alert.description}</p></div>{!alert.handled && <button className="text-xs bg-emerald-600 text-white rounded px-3 py-2" onClick={() => acknowledgeAlert(alert.id)}><Check size={14} className="inline" /> Acknowledge</button>}</div>)}</div>;
    if (activeTab === 'ecg-live') return (
      <div className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black">Live ECG Waveforms · BED {focusedBedId.padStart(2, '0')}</h2>
          <span className="text-xs font-mono text-slate-500">
            {focusedHardwareLive ? `ESP32 AD8232 (${focusedTelemetry?.ecgLeadsOff ? 'LEADS OFF' : 'ACTIVE'})` : 'Simulator Waveform'}
          </span>
        </div>
        <div className="bg-slate-950 rounded-xl p-4 h-72">
          <LiveEcgMonitor
            color={focusedPatient?.vitals.ecgStatus === 'Lead off' ? '#ef4444' : '#60a5fa'}
            amplitude={24}
            height={240}
            isFlat={focusedPatient?.vitals.ecgStatus === 'Lead off'}
            samples={focusedHardwareLive ? focusedTelemetry?.ecgSamples : undefined}
          />
        </div>
      </div>
    );
    if (activeTab === 'hardware' || activeTab === 'sensors') return (
      <div className="p-5 space-y-4 h-full overflow-y-auto">
        <h2 className="text-lg font-black">ESP32 & Sensor Telemetry</h2>
        <DevicesPanel devices={devices} />
        <TelemetryPanel telemetry={telemetry} />
        <SensorReadingsPanel readings={sensorReadings} />
        <GoogleSheetsPanel telemetry={telemetry} />
        <div className="bg-slate-950 rounded-xl p-4 text-emerald-400 font-mono text-xs space-y-2">{serialLogs.map((log, index) => <p key={`${log}-${index}`}>{log}</p>)}</div>
        <HardwareSimulator beds={beds} onTriggerSOS={triggerSOS} onRFIDSwipe={addStaffLog} onVitalsSway={swayVitals} onToggleSignalInterference={() => setIsIntermittentWifi((value) => !value)} isIntermittentWifi={isIntermittentWifi} onAppendSystemLog={addLog} />
      </div>
    );
    if (activeTab === 'meds') return <div className="h-full overflow-y-auto"><div className="p-5 pb-0"><MedicineLogsPanel logs={medicineLogs} /></div><ListPage title="Prescribed Medications" items={effectivePatients.flatMap((patient) => patient.medications.map((med) => `${patient.name} · ${med.name} · ${med.status.toUpperCase()}`))} /></div>;
    return renderBedConsole();
  };

  const selectedModalTelemetry = selectedBed ? findHardwareForBed(selectedBed.id, telemetry) : undefined;
  const selectedModalLive = isTelemetryFresh(selectedModalTelemetry, nowMs);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-100">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} systemHealth={systemHealth} firebaseSynced={firebaseSynced} setFirebaseSynced={setFirebaseSynced} totalAlerts={activeAlerts.length} />
      <div className="flex flex-col flex-1 min-w-0">
        <Header systemHealth={systemHealth} activeEmergency={activeEmergency ? activeEmergency.title : null} currentDoctor={currentDoctor} availableDoctors={doctors} setCurrentDoctor={setCurrentDoctor} onTriggerRandomVitals={() => setIsSimulating((value) => !value)} isSimulating={isSimulating} focusedBedId={focusedBedId} onFocusedBedChange={setFocusedBedId} beds={beds} hardwareTelemetry={telemetry} />
        <main className="flex-1 min-h-0">{renderContent()}</main>
      </div>
      {selectedBed && (
        <PatientModal
          bed={selectedBed}
          patient={effectivePatients.find((patient) => patient.id === selectedBed.patientId) || null}
          onClose={() => setSelectedBed(null)}
          onAdmit={admitPatient}
          onDischarge={dischargePatient}
          onAdministerMedication={administerMedication}
          onUpdateNotes={updatePatientNotes}
          onTriggerEmergency={(bedId) => triggerSOS(bedId)}
          staffLogs={resolvedStaffLogs}
          alerts={alerts}
          hardwareTelemetry={selectedModalTelemetry}
          isHardwareLive={selectedModalLive}
        />
      )}
    </div>
  );
}

function Metric({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3"><div className={`${color} bg-slate-50 p-2 rounded-lg`}>{icon}</div><div><p className="text-[9px] text-slate-400 font-mono">{label}</p><strong className="text-xl text-slate-800">{value}</strong></div></div>;
}

function ListPage({ title, items }: { title: string; items: string[] }) {
  return <div className="p-5"><div className="flex justify-between items-center mb-4"><div><h2 className="text-lg font-black text-slate-800">{title}</h2><p className="text-xs text-slate-500 mt-1">Operational records and current status.</p></div><Search className="text-slate-400" size={18} /></div><div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">{items.map((item, index) => <div className="p-4 text-xs text-slate-600 flex items-center justify-between" key={`${item}-${index}`}><span>{item}</span><ChevronRight size={15} className="text-slate-300" /></div>)}</div></div>;
}
