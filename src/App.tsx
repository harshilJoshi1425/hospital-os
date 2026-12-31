import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Search } from 'lucide-react';
import { AuthSession, Bed, EmergencyAlert, ESPNode, FacilityScale, HardwareTelemetry, MedicineLog, Patient, SensorReading, StaffLog, StaffProfile } from './types';
import { initialBeds, initialPatients, initialStaffLogs, initialAlerts, initialESPNodes, randomBedVitals } from './data';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { PatientModal } from './components/PatientModal';
import { HardwareSimulator } from './components/HardwareSimulator';
import { LiveEcgMonitor } from './components/VitalsTelemetry';
import { LoginPage } from './components/LoginPage';
import { AdminPortal } from './components/AdminPortal';
import { FamilyPortal } from './components/FamilyPortal';
import { ClinicalDashboard } from './components/ClinicalDashboard';
import { WardSurveillance } from './components/WardSurveillance';
import { firebaseService } from './services/firebaseService';
import { authService, fetchUserRole } from './services/authService';
import { googleSheetsService } from './services/googleSheetsService';
import { DevicesPanel, GoogleSheetsPanel, MedicineLogsPanel, SensorReadingsPanel, StaffProfilesPanel, TelemetryPanel } from './CloudPanels';

type Doctor = { id: string; name: string; dept: string };

const doctors: Doctor[] = [
  { id: 'doc1', name: 'Dr. Ananya Sharma', dept: 'Oncology Palliative Lead' },
  { id: 'doc2', name: 'Dr. Meena S.', dept: 'Hospice Specialist' },
  { id: 'doc3', name: 'Dr. Rohit Verma', dept: 'Comfort Therapy Senior' },
  { id: 'nurse1', name: 'Nurse Rahul K.', dept: 'Comfort Nurse Lead' },
  { id: 'nurse2', name: 'Nurse Sunita P.', dept: 'Hospice Liaison Nurse' },
];

const SESSION_STORAGE_KEY = 'hospitalos_auth_session';
const SCALE_STORAGE_KEY = 'hospitalos_facility_scale';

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
  return !Number.isNaN(ms) && nowMs - ms < 45_000;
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
  const cloudOn = firebaseService.isAvailable();
  const [session, setSession] = useState<AuthSession | null>(() => {
    if (authService.isAvailable()) return null;
    try {
      const saved = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as AuthSession) : null;
    } catch {
      return null;
    }
  });
  const [authReady, setAuthReady] = useState(() => !authService.isAvailable());
  const [facilityScale, setFacilityScale] = useState<FacilityScale>(() => {
    try {
      const saved = window.localStorage.getItem(SCALE_STORAGE_KEY) as FacilityScale | null;
      return saved || 'small-hospital';
    } catch {
      return 'small-hospital';
    }
  });

  const [bedsRaw, setBeds] = useState(initialBeds);
  const [patients, setPatients] = useState<Patient[]>(() => (cloudOn ? [] : initialPatients));
  const [alerts, setAlerts] = useState<EmergencyAlert[]>(() => (cloudOn ? [] : initialAlerts));
  const [staffLogs, setStaffLogs] = useState<StaffLog[]>(() => (cloudOn ? [] : initialStaffLogs));
  const [devices, setDevices] = useState<ESPNode[]>(() => (cloudOn ? [] : initialESPNodes));
  const [staffProfiles, setStaffProfiles] = useState<StaffProfile[]>([]);
  const [medicineLogs, setMedicineLogs] = useState<MedicineLog[]>([]);
  const [sensorReadings, setSensorReadings] = useState<SensorReading[]>([]);
  const [telemetry, setTelemetry] = useState<HardwareTelemetry[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeTab, setActiveTab] = useState('bed-console');
  const [focusedBedId, setFocusedBedId] = useState('1');
  const [selectedBed, setSelectedBed] = useState<Bed | null>(null);
  const [firebaseSynced, setFirebaseSynced] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isIntermittentWifi, setIsIntermittentWifi] = useState(false);
  const [currentDoctor, setCurrentDoctor] = useState(doctors[0]);
  const [serialLogs, setSerialLogs] = useState([
    '14:22:10 [BOOT] ESP32-S3 Core initialized successfully.',
    '14:22:11 [WIFI] Connected to SSID: CancerCare-Secure',
    '14:22:11 [RFID] RC522 Reader configured on SPI',
    '14:22:12 [MESH] Synced sub-nodes: BED-01, BED-03, BED-04, BED-06',
    '14:22:15 [SENSOR] DS18B20 calibrated. Node sync complete.',
  ]);

  const handleLogin = (nextSession: AuthSession) => {
    setSession(nextSession);
    setActiveTab('bed-console');
    setSelectedBed(null);
    if (nextSession.role === 'clinical') {
      const matched = doctors.find((d) => d.name === nextSession.displayName);
      if (matched) setCurrentDoctor(matched);
    }
    try {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession));
    } catch {
      // ignore storage errors
    }
  };

  const handleLogout = () => {
    if (authService.isAvailable()) {
      void authService.signOut().catch((err) => console.error('[Auth] signOut error:', err));
    }
    setSession(null);
    setSelectedBed(null);
    setActiveTab('bed-console');
    setFirebaseSynced(false);
    if (cloudOn) {
      setBeds(initialBeds);
      setPatients([]);
      setAlerts([]);
      setStaffLogs([]);
      setDevices([]);
      setStaffProfiles([]);
      setMedicineLogs([]);
      setSensorReadings([]);
      setTelemetry([]);
    }
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const handleFacilityScaleChange = (scale: FacilityScale) => {
    setFacilityScale(scale);
    try {
      window.localStorage.setItem(SCALE_STORAGE_KEY, scale);
    } catch {
      // ignore storage errors
    }
  };

  const addLog = (message: string) => setSerialLogs((current) => [`${now()} ${message}`, ...current].slice(0, 48));
  const cloud = (task: Promise<unknown>) =>
    task.catch((error: any) => {
      console.error('[Firebase] write failed:', error);
      addLog(`[FIREBASE] write failed: ${error?.code ?? error?.message}`);
      setFirebaseSynced(false);
    });

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  const effectivePatients = useMemo(
    () =>
      patients.map((patient) => {
        const hw = findHardwareForBed(patient.bedId, telemetry);
        if (!hw || !isTelemetryFresh(hw, nowMs)) return patient;
        return {
          ...patient,
          vitals: mapHardwareToVitals(hw, patient.vitals),
        };
      }),
    [patients, telemetry, nowMs]
  );

  const beds: Bed[] = useMemo(
    () =>
      bedsRaw.map((bed) => {
        const patient = effectivePatients.find((p) => p.bedId === bed.id);
        if (!patient) return { ...bed, patientId: undefined, status: 'vacant' as const };
        const hasAlert = alerts.some((a) => !a.handled && a.bedId === bed.id);
        const status = hasAlert
          ? ('alert' as const)
          : bed.status === 'vacant' || bed.status === 'alert'
            ? ('stable' as const)
            : bed.status;
        return { ...bed, patientId: patient.id, status };
      }),
    [bedsRaw, effectivePatients, alerts]
  );

  const displayedBeds = useMemo(
    () => (facilityScale === 'home-clinic' ? beds.slice(0, 4) : beds),
    [beds, facilityScale]
  );

  const activeAlerts = alerts.filter((alert) => !alert.handled);

  const resolvedStaffLogs = useMemo(
    () =>
      staffLogs.map((log) => {
        if (!log.rfidTag) return log;
        const match = staffProfiles.find((p) => p.rfidTag && p.rfidTag.toUpperCase() === log.rfidTag?.toUpperCase());
        return match ? { ...log, staffName: match.name } : log;
      }),
    [staffLogs, staffProfiles]
  );

  // ---- FIREBASE AUTH STATE HYDRATION ----
  useEffect(() => {
    if (!authService.isAvailable()) {
      setAuthReady(true);
      return;
    }
    const unsub = authService.observeAuth(async (user) => {
      if (!user) {
        setSession(null);
        setFirebaseSynced(false);
        setAuthReady(true);
        return;
      }
      try {
        const roleRec = await fetchUserRole(user.uid);
        if (!roleRec || roleRec.role === 'device') {
          await authService.signOut();
          setSession(null);
          setAuthReady(true);
          return;
        }

        let cached: AuthSession | null = null;
        try {
          const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
          if (raw) cached = JSON.parse(raw) as AuthSession;
        } catch {
          cached = null;
        }

        const sameIdentity =
          cached && cached.role === roleRec.role && (roleRec.role !== 'family' || cached.bedId === roleRec.bedId);

        const defaultDisplayName =
          roleRec.role === 'admin'
            ? 'Admin Office Desk'
            : roleRec.role === 'family'
              ? `BED ${(roleRec.bedId || '1').padStart(2, '0')} Family`
              : doctors[0].name;

        const hydrated: AuthSession = {
          role: roleRec.role,
          bedId: roleRec.role === 'family' ? roleRec.bedId : undefined,
          displayName: sameIdentity && cached?.displayName ? cached.displayName : defaultDisplayName,
          staffTitle:
            sameIdentity && cached?.staffTitle
              ? cached.staffTitle
              : roleRec.role === 'admin'
                ? 'Operations & Billing'
                : roleRec.role === 'clinical'
                  ? doctors[0].dept
                  : undefined,
        };

        setSession(hydrated);
        if (hydrated.role === 'clinical') {
          const matched = doctors.find((d) => d.name === hydrated.displayName);
          if (matched) setCurrentDoctor(matched);
        }
      } catch (err) {
        console.error('[Auth] Role verification failed:', err);
        setSession(null);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub?.();
  }, []);

  // ---- ROLE-SCOPED FIRESTORE REAL-TIME LISTENERS ----
  const simulatingRef = useRef(isSimulating);
  simulatingRef.current = isSimulating;
  useEffect(() => {
    if (!cloudOn || !session) return;
    const fail = (error: Error) => {
      setFirebaseSynced(false);
      addLog(`[FIREBASE] ${(error as any).code ?? 'error'}: ${error.message}`);
    };

    if (session.role === 'family') {
      if (!session.bedId) return;
      const bedId = session.bedId;
      const unsubscribers = [
        firebaseService.subscribeBedById(
          bedId,
          (bed) => {
            if (!bed) return;
            setBeds((prev) => (prev.some((b) => b.id === bed.id) ? prev.map((b) => (b.id === bed.id ? bed : b)) : [...prev, bed]));
          },
          fail
        ),
        firebaseService.subscribePatientsByBed(
          bedId,
          (list) => {
            setFirebaseSynced(true);
            setPatients(list);
          },
          fail
        ),
        firebaseService.subscribeAlertsByBed(bedId, (list) => setAlerts(list), fail),
        firebaseService.subscribeTelemetryByBed(bedId, (list) => setTelemetry(list), fail),
        firebaseService.subscribeStaffLogsByBed(bedId, (list) => setStaffLogs(list), fail),
      ];
      return () => unsubscribers.forEach((unsubscribe) => unsubscribe?.());
    }

    const unsubscribers = [
      firebaseService.subscribePatients((list) => {
        setFirebaseSynced(true);
        setPatients((prev) =>
          list.map((p) => {
            const local = simulatingRef.current ? prev.find((x) => x.id === p.id) : undefined;
            return local ? { ...p, vitals: local.vitals, vitalsHistory: local.vitalsHistory } : p;
          })
        );
      }, fail),
      firebaseService.subscribeActiveAlerts((list) => setAlerts(list), fail),
      firebaseService.subscribeHardwareTelemetry((list) => setTelemetry(list), fail),
      firebaseService.subscribeBeds((list) => setBeds(list.length ? list : initialBeds), fail),
      firebaseService.subscribeDevices((list) => setDevices(list), fail),
      firebaseService.subscribeStaffProfiles((list) => setStaffProfiles(list), fail),
      firebaseService.subscribeStaffLogs((list) => setStaffLogs(list), fail),
      firebaseService.subscribeMedicineLogs((list) => setMedicineLogs(list), fail),
      firebaseService.subscribeSensorReadings((list) => setSensorReadings(list), fail),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe?.());
  }, [cloudOn, session?.role, session?.bedId]);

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

  useEffect(() => {
    if (!cloudOn || !session || session.role === 'family') return;
    const timer = window.setInterval(() => {
      const checkNow = Date.now();
      effectivePatientsRef.current.forEach((p) => {
        const hwLive = isTelemetryFresh(findHardwareForBed(p.bedId, telemetryRef.current), checkNow);
        if (hwLive) {
          cloud(firebaseService.updatePatient(p.id, { vitals: p.vitals, vitalsHistory: p.vitalsHistory }));
        }
      });
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [cloudOn, session?.role]);

  const systemHealth = Math.max(10, 100 - activeAlerts.length * 15 - (isIntermittentWifi ? 12 : 0));
  const focusedPatient = effectivePatients.find((patient) => patient.bedId === focusedBedId);
  const focusedTelemetry = findHardwareForBed(focusedBedId, telemetry);
  const focusedHardwareLive = isTelemetryFresh(focusedTelemetry, nowMs);
  const activeEmergency = activeAlerts[0];

  useEffect(() => {
    if (!isSimulating) return;
    const timer = window.setInterval(() => {
      const checkNow = Date.now();
      setPatients((current) =>
        current.map((patient) => {
          const hw = findHardwareForBed(patient.bedId, telemetryRef.current);
          if (isTelemetryFresh(hw, checkNow)) return patient;

          const vitals = randomBedVitals(beds.find((bed) => bed.id === patient.bedId)?.status || 'stable');
          return {
            ...patient,
            vitals: { ...patient.vitals, ...vitals, updatedAt: new Date().toISOString() },
            vitalsHistory: [...patient.vitalsHistory.slice(-11), { ...vitals, timestamp: now() }],
          };
        })
      );
    }, 3500);
    return () => window.clearInterval(timer);
  }, [beds, isSimulating]);

  const triggerSOS = (bedId: string, customTitle?: string, customDescription?: string) => {
    const alert: EmergencyAlert = {
      id: `alert-${Date.now()}`,
      createdAt: Date.now(),
      timestamp: now(),
      type: 'SOS',
      title: customTitle || 'Physical SOS button activated',
      description: customDescription || 'Immediate bedside assistance requested.',
      bedId,
      handled: false,
    };
    setAlerts((current) => [alert, ...current]);
    if (cloudOn) cloud(firebaseService.createAlert(alert));
    googleSheetsService.appendRow('Alerts', {
      type: alert.type,
      title: alert.title,
      description: alert.description,
      bedId,
      handled: false,
      source: 'Dashboard',
    });
    setBeds((current) => current.map((bed) => (bed.id === bedId ? { ...bed, status: 'alert' } : bed)));
    addLog(`[ALERT] ${alert.title} at BED-${bedId}`);
  };

  const acknowledgeAlert = (id: string) => {
    setAlerts((current) => current.map((alert) => (alert.id === id ? { ...alert, handled: true } : alert)));
    if (cloudOn) cloud(firebaseService.updateAlert(id, { handled: true }));
  };

  const swayVitals = () => {
    const checkNow = Date.now();
    setPatients((current) =>
      current.map((patient) => {
        if (isTelemetryFresh(findHardwareForBed(patient.bedId, telemetryRef.current), checkNow)) return patient;
        return {
          ...patient,
          vitals: { ...patient.vitals, ...randomBedVitals(beds.find((bed) => bed.id === patient.bedId)?.status || 'stable') },
        };
      })
    );
    addLog('[SENSOR] Global analog signal drift update dispatched');
  };

  const addStaffLog = (staffName: string, activityType: string, bedId: string) => {
    const entry: StaffLog = {
      id: `log-${Date.now()}`,
      createdAt: Date.now(),
      timestamp: now(),
      staffName,
      activityType,
      location: `BED ${bedId}`,
      bedId,
      status: 'COMPLETED',
    };
    setStaffLogs((current) => [entry, ...current]);
    if (cloudOn) cloud(firebaseService.createStaffLog({ ...entry, bedId }));
    googleSheetsService.appendRow('StaffLogs', {
      staffName,
      activityType,
      location: entry.location,
      bedId,
      rfidTag: '',
      status: entry.status,
    });
    addLog(`[RFID] ${staffName} completed ${activityType} at BED ${bedId}`);
  };

  const admitPatient = (bedId: string, data: Omit<Patient, 'id' | 'bedId' | 'vitals' | 'vitalsHistory'>) => {
    const patient: Patient = {
      ...data,
      id: `p-${Date.now()}`,
      bedId,
      vitals: { ...randomBedVitals('stable'), aqi: 42 },
      vitalsHistory: [],
    };
    setPatients((current) => [...current, patient]);
    if (cloudOn) {
      cloud(firebaseService.createPatient({ ...patient, vitals: { ...patient.vitals, updatedAt: new Date().toISOString() } }));
      void authService.syncBedFamilyAccount(bedId, patient.familyPin || '1234', '1234').then((res) => {
        if (res.ok) addLog(`[AUTH] BED ${bedId.padStart(2, '0')} Family Auth PIN synchronized`);
        else if (res.reason) addLog(`[AUTH] Bed Auth notice: ${res.reason}`);
      });
    }
    setBeds((current) => current.map((bed) => (bed.id === bedId ? { ...bed, patientId: patient.id, status: 'stable' } : bed)));
    setSelectedBed(null);
  };

  const updatePatientRecord = (id: string, updates: Partial<Patient>) => {
    const existing = patients.find((p) => p.id === id);
    setPatients((current) => current.map((patient) => (patient.id === id ? { ...patient, ...updates } : patient)));
    if (cloudOn) {
      cloud(firebaseService.updatePatient(id, updates));
      if (existing && updates.familyPin && updates.familyPin.trim() !== (existing.familyPin || '1234')) {
        void authService
          .syncBedFamilyAccount(existing.bedId, updates.familyPin.trim(), existing.familyPin || '1234')
          .then((res) => {
            if (res.ok) addLog(`[AUTH] BED ${existing.bedId.padStart(2, '0')} Family PIN rotated`);
            else if (res.reason) addLog(`[AUTH] PIN rotation notice: ${res.reason}`);
          });
      }
    }
  };

  const updatePatientNotes = (id: string, notes: string) => {
    updatePatientRecord(id, { notes });
  };

  const dischargePatient = (patientId: string, bedId: string) => {
    setPatients((current) => current.filter((patient) => patient.id !== patientId));
    if (cloudOn) cloud(firebaseService.deletePatient(patientId));
    setBeds((current) => current.map((bed) => (bed.id === bedId ? { ...bed, patientId: undefined, status: 'vacant' } : bed)));
    setSelectedBed(null);
  };

  const administerMedication = (patientId: string, medIndex: number) => {
    const given = (med: Patient['medications'][number], index: number) =>
      index === medIndex ? { ...med, status: 'given' as const, administeredAt: now() } : med;
    setPatients((current) =>
      current.map((patient) => (patient.id === patientId ? { ...patient, medications: patient.medications.map(given) } : patient))
    );
    const target = effectivePatients.find((patient) => patient.id === patientId);
    if (target) {
      const med = target.medications[medIndex];
      if (cloudOn) {
        cloud(firebaseService.updatePatient(patientId, { medications: target.medications.map(given) }));
        if (med)
          cloud(
            firebaseService.createMedicineLog({
              patientId,
              bedId: target.bedId,
              patientName: target.name,
              medicationName: med.name,
              dosage: med.dosage,
              schedule: med.schedule,
              status: 'given',
              administeredBy: currentDoctor.name,
              rfidVerified: false,
            })
          );
      }
      if (med) {
        googleSheetsService.appendRow('MedicineLogs', {
          patientName: target.name,
          bedId: target.bedId,
          medicationName: med.name,
          dosage: med.dosage,
          schedule: med.schedule,
          status: 'given',
          administeredBy: currentDoctor.name,
        });
      }
    }
  };

  // ---- ROLE 0: LOGIN ----
  if (!authReady) {
    return (
      <div className="min-h-screen w-screen clinical-backdrop flex items-center justify-center p-6">
        <div className="glass-surface rounded-2xl px-6 py-5 flex items-center gap-3 text-xs font-medium text-slate-600">
          <span className="w-2.5 h-2.5 rounded-full skeuo-led-green animate-pulse" />
          <span>Verifying secure Firebase session...</span>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <LoginPage
        beds={beds}
        patients={effectivePatients}
        firebaseSynced={firebaseSynced}
        facilityScale={facilityScale}
        onFacilityScaleChange={handleFacilityScaleChange}
        onLogin={handleLogin}
      />
    );
  }

  // ---- ROLE 1: FAMILY PORTAL ----
  if (session.role === 'family') {
    const familyBed = beds.find((b) => b.id === session.bedId);
    const familyPatient = effectivePatients.find((p) => p.bedId === session.bedId);
    const familyHw = session.bedId ? findHardwareForBed(session.bedId, telemetry) : undefined;
    const familyHwLive = isTelemetryFresh(familyHw, nowMs);

    return (
      <FamilyPortal
        bed={familyBed}
        patient={familyPatient}
        alerts={alerts}
        staffLogs={resolvedStaffLogs}
        hardwareTelemetry={familyHw}
        isHardwareLive={familyHwLive}
        facilityScale={facilityScale}
        firebaseSynced={firebaseSynced}
        onRequestCallback={(bedId, patientName) =>
          triggerSOS(bedId, `Family Care Inquiry (${patientName})`, 'Family portal requested a nurse/doctor callback.')
        }
        onLogout={handleLogout}
      />
    );
  }

  const renderClinicalConsole = () => (
    <div className="p-5 h-full overflow-y-auto">
      <ClinicalDashboard
        beds={displayedBeds}
        patients={effectivePatients}
        alerts={alerts}
        telemetry={telemetry}
        focusedBedId={focusedBedId}
        focusedHardware={focusedTelemetry}
        focusedHardwareLive={focusedHardwareLive}
        systemHealth={systemHealth}
        onFocusBed={setFocusedBedId}
        onOpenBedModal={setSelectedBed}
        onAcknowledgeAlert={acknowledgeAlert}
        onAdministerMed={administerMedication}
      />
    </div>
  );

  // ---- ROLE 2 & 3 ROUTING ----
  const renderContent = () => {
    if (activeTab === 'alerts') {
      return (
        <div className="p-5 space-y-3 h-full overflow-y-auto">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Incident &amp; SOS Registry</h2>
            <p className="text-xs text-slate-500">Live emergency button triggers and threshold alerts</p>
          </div>
          {alerts.map((alert) => (
            <div
              className={`glass-surface rounded-xl p-4 flex items-center justify-between gap-3 ${
                alert.handled ? 'opacity-60' : 'ring-1 ring-rose-200'
              }`}
              key={alert.id}
            >
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  {alert.bedId ? `Bed ${alert.bedId.padStart(2, '0')} · ` : ''}
                  {alert.title}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {alert.timestamp} · {alert.description}
                </p>
              </div>
              {!alert.handled ? (
                <button
                  className="text-xs font-medium skeuo-btn-primary btn-anim-skew-emerald rounded-lg px-3 py-1.5 flex items-center gap-1.5 shrink-0"
                  onClick={() => acknowledgeAlert(alert.id)}
                >
                  <Check size={14} /> Acknowledge
                </button>
              ) : (
                <span className="text-[11px] font-medium bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full">
                  Resolved
                </span>
              )}
            </div>
          ))}
        </div>
      );
    }

    if (activeTab === 'staff') {
      return (
        <div className="h-full overflow-y-auto">
          <div className="p-5 pb-0">
            <StaffProfilesPanel profiles={staffProfiles} />
          </div>
          <ListPage
            title="Staff & RFID Check-In Log"
            items={resolvedStaffLogs.map(
              (log) =>
                `${log.timestamp} · ${log.staffName} · ${log.activityType} · ${log.location}${
                  log.rfidTag ? ` · RFID ${log.rfidTag}` : ''
                } · ${log.status}`
            )}
          />
        </div>
      );
    }

    if (session.role === 'admin') {
      if (activeTab === 'hardware' || activeTab === 'sensors') {
        return (
          <div className="p-5 space-y-4 h-full overflow-y-auto">
            <h2 className="text-lg font-bold text-slate-900">Hardware Nodes &amp; Google Sheets Sync</h2>
            <DevicesPanel devices={devices} />
            <GoogleSheetsPanel telemetry={telemetry} />
          </div>
        );
      }
      return (
        <AdminPortal
          activeTab={activeTab}
          facilityScale={facilityScale}
          beds={beds}
          patients={effectivePatients}
          alerts={alerts}
          medicineLogs={medicineLogs}
          onSelectBedForAdmit={(bed) => setSelectedBed(bed)}
          onUpdatePatient={updatePatientRecord}
          onDischargePatient={dischargePatient}
          onAcknowledgeAlert={acknowledgeAlert}
        />
      );
    }

    if (activeTab === 'bed-console' || activeTab === 'dashboard') {
      return renderClinicalConsole();
    }

    if (activeTab === 'ward') {
      return (
        <WardSurveillance
          beds={displayedBeds}
          patients={effectivePatients}
          alerts={alerts}
          telemetry={telemetry}
          onFocusInDashboard={(bedId) => {
            setFocusedBedId(bedId);
            setActiveTab('bed-console');
          }}
          onOpenBedModal={setSelectedBed}
        />
      );
    }

    if (activeTab === 'patients') {
      return (
        <div className="p-5 space-y-4 h-full overflow-y-auto">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Patient Directory</h2>
            <p className="text-xs text-slate-500">Click any patient card to open their full bedside EMR chart.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {effectivePatients.map((p) => {
              const bed = beds.find((b) => b.id === p.bedId);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => bed && setSelectedBed(bed)}
                  className="text-left glass-surface btn-anim-card rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">
                      {bed?.label || `Bed ${p.bedId}`}
                    </span>
                    <span className="text-[11px] text-slate-400">{p.age}y · {p.gender}</span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{p.name}</p>
                  <p className="text-xs text-slate-500 line-clamp-2">{p.condition}</p>
                  <div className="pt-2 border-t border-slate-100 flex justify-between text-xs font-mono text-slate-600">
                    <span>HR {p.vitals.heartRate > 0 ? `${p.vitals.heartRate} bpm` : '--'}</span>
                    <span>SpO₂ {p.vitals.spo2 > 0 ? `${p.vitals.spo2}%` : '--'}</span>
                    <span>{p.vitals.temperature > 0 ? `${p.vitals.temperature}°C` : '--'}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (activeTab === 'ecg-live') {
      return (
        <div className="p-5 space-y-4 h-full overflow-y-auto">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                ECG Telemetry — Bed {focusedBedId.padStart(2, '0')}
              </h2>
              <p className="text-xs text-slate-500">
                {focusedHardwareLive
                  ? `Streaming from ESP32 AD8232 (${focusedTelemetry?.ecgLeadsOff ? 'Leads Off' : 'Active'})`
                  : 'Simulated Lead II Waveform'}
              </p>
            </div>
          </div>
          <div className="glass-surface rounded-xl p-4 h-80 flex flex-col">
            <LiveEcgMonitor
              theme="clinical"
              color={focusedPatient?.vitals.ecgStatus === 'Lead off' ? '#dc2626' : '#0d9488'}
              amplitude={24}
              height={260}
              isFlat={focusedPatient?.vitals.ecgStatus === 'Lead off'}
              samples={focusedHardwareLive ? focusedTelemetry?.ecgSamples : undefined}
            />
          </div>
        </div>
      );
    }

    if (activeTab === 'hardware') {
      const activeNode = focusedTelemetry || telemetry[0];
      const sensorCards = [
        {
          module: 'MAX30102 PulseOx',
          pins: 'SDA 21 · SCL 22',
          value: activeNode?.fingerDetected
            ? `${activeNode.heartRateValid ? `${Math.round(activeNode.heartRateBpm || 0)} bpm` : '...'} · ${
                activeNode.spo2Valid ? `${activeNode.spo2?.toFixed(1)}%` : '...'
              }`
            : 'Place finger',
          ok: Boolean(activeNode?.fingerDetected),
        },
        {
          module: 'AD8232 ECG',
          pins: 'OUT 35 · LO+ 32 · LO- 33',
          value: activeNode ? (activeNode.ecgLeadsOff ? 'Leads Off' : `ADC ${activeNode.ecgValue ?? 0}`) : 'Standby',
          ok: Boolean(activeNode && !activeNode.ecgLeadsOff),
        },
        {
          module: 'DS18B20 Temp',
          pins: 'DATA 4 (4.7k pull-up)',
          value:
            activeNode?.temperatureValid && activeNode.temperatureC != null
              ? `${activeNode.temperatureC.toFixed(1)} °C`
              : 'No probe',
          ok: Boolean(activeNode?.temperatureValid),
        },
        {
          module: 'HC-SR04 Ultrasonic',
          pins: 'TRIG 5 · ECHO 26',
          value:
            activeNode?.distanceValid && activeNode.distanceCm != null
              ? `${activeNode.distanceCm.toFixed(1)} cm`
              : 'Out of range',
          ok: Boolean(activeNode?.distanceValid),
        },
        {
          module: 'MQ2 Gas Sensor',
          pins: 'DO 27 · AO 34',
          value: activeNode
            ? `${activeNode.gasDetected ? 'GAS ALERT' : 'Clean'} (${activeNode.gasAnalog ?? 0})`
            : 'Standby',
          ok: Boolean(activeNode && !activeNode.gasDetected),
        },
        {
          module: 'Capacitive Touch SOS',
          pins: 'OUT 14',
          value: activeNode?.touchState ? 'SOS Pressed' : 'Idle',
          ok: Boolean(activeNode && !activeNode.touchState),
        },
        {
          module: 'RC522 RFID Reader',
          pins: 'SS 15 · SCK 18 · MOSI 23 · MISO 19 · RST 2',
          value: activeNode?.rfidUid || 'Ready for card',
          ok: Boolean(activeNode?.rfidUid),
        },
      ];

      return (
        <div className="p-5 space-y-4 h-full overflow-y-auto">
          <div>
            <h2 className="text-lg font-bold text-slate-900">ESP32 Hardware &amp; Physical Sensors</h2>
            <p className="text-xs text-slate-500">
              Live GPIO module status, registered MCU nodes, serial monitor, and bedside test bench.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {sensorCards.map((s) => (
              <div key={s.module} className="glass-surface rounded-xl p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">{s.module}</span>
                  <span className={`w-2.5 h-2.5 rounded-full ${s.ok ? 'skeuo-led-green' : 'bg-slate-300 shadow-inner'}`} />
                </div>
                <p className="text-sm font-mono font-bold text-teal-700 truncate">{s.value}</p>
                <p className="text-[10px] font-mono text-slate-400 truncate">{s.pins}</p>
              </div>
            ))}
          </div>

          <DevicesPanel devices={devices} />

          <HardwareSimulator
            beds={displayedBeds}
            onTriggerSOS={triggerSOS}
            onRFIDSwipe={addStaffLog}
            onVitalsSway={swayVitals}
            onToggleSignalInterference={() => setIsIntermittentWifi((value) => !value)}
            isIntermittentWifi={isIntermittentWifi}
            onAppendSystemLog={addLog}
          />

          <div className="glass-surface rounded-xl p-4">
            <h3 className="text-xs font-semibold text-slate-800 mb-2">Hardware &amp; Serial Event Log</h3>
            <div className="skeuo-well rounded-lg p-3 text-slate-600 font-mono text-[11px] space-y-1 max-h-44 overflow-y-auto">
              {serialLogs.map((log, index) => (
                <p key={`${log}-${index}`}>{log}</p>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === 'sensors') {
      return (
        <div className="p-5 space-y-4 h-full overflow-y-auto">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Cloud Telemetry &amp; Data Export</h2>
            <p className="text-xs text-slate-500">
              Real-time Firestore telemetry snapshots, historical sensor logs, CSV exports, and Google Sheets webhook sync.
            </p>
          </div>
          <TelemetryPanel telemetry={telemetry} />
          <SensorReadingsPanel readings={sensorReadings} />
          <GoogleSheetsPanel telemetry={telemetry} />
        </div>
      );
    }

    if (activeTab === 'meds') {
      return (
        <div className="h-full overflow-y-auto">
          <div className="p-5 pb-0">
            <MedicineLogsPanel logs={medicineLogs} />
          </div>
          <ListPage
            title="Prescribed Medications"
            items={effectivePatients.flatMap((patient) =>
              patient.medications.map((med) => `${patient.name} · ${med.name} · ${med.schedule} · ${med.status.toUpperCase()}`)
            )}
          />
        </div>
      );
    }

    return renderClinicalConsole();
  };

  const selectedModalTelemetry = selectedBed ? findHardwareForBed(selectedBed.id, telemetry) : undefined;
  const selectedModalLive = isTelemetryFresh(selectedModalTelemetry, nowMs);

  return (
    <div className="flex h-screen w-screen overflow-hidden clinical-backdrop">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        systemHealth={systemHealth}
        firebaseSynced={firebaseSynced}
        setFirebaseSynced={setFirebaseSynced}
        totalAlerts={activeAlerts.length}
        userRole={session.role === 'admin' ? 'admin' : 'clinical'}
        facilityScale={facilityScale}
        onLogout={handleLogout}
        currentDoctor={currentDoctor}
        availableDoctors={doctors}
        setCurrentDoctor={setCurrentDoctor}
        sessionDisplayName={session.displayName}
      />
      <div className="flex flex-col flex-1 min-w-0">
        <Header
          systemHealth={systemHealth}
          activeEmergency={activeEmergency ? activeEmergency.title : null}
          onTriggerRandomVitals={() => setIsSimulating((value) => !value)}
          isSimulating={isSimulating}
          focusedBedId={focusedBedId}
          onFocusedBedChange={setFocusedBedId}
          beds={displayedBeds}
          hardwareTelemetry={telemetry}
          userRole={session.role === 'admin' ? 'admin' : 'clinical'}
          facilityScale={facilityScale}
          onFacilityScaleChange={handleFacilityScaleChange}
          onOpenAlerts={() => setActiveTab('alerts')}
        />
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

function ListPage({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="p-5">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">Operational records and current status.</p>
        </div>
        <Search className="text-slate-400" size={18} />
      </div>
      <div className="glass-surface rounded-xl divide-y divide-slate-200/60">
        {items.map((item, index) => (
          <div className="px-4 py-3 text-xs text-slate-600 flex items-center justify-between" key={`${item}-${index}`}>
            <span>{item}</span>
            <ChevronRight size={15} className="text-slate-300" />
          </div>
        ))}
      </div>
    </div>
  );
}
