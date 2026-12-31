import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  type QueryConstraint,
  Unsubscribe,
  DocumentData,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/config';
import { initialPatients } from '../data';
import { HardwareTelemetry, Patient, EmergencyAlert, Bed, ESPNode, StaffProfile, StaffLog, MedicineLog, SensorReading } from '../types';
import { normBed, normDevice, normStaffProfile, normStaffLog, normMedicineLog, normSensorReading } from '../normalizers';

function mapTelemetryDoc(documentId: string, data: DocumentData): HardwareTelemetry {
  const fingerDetected = data.finger_detected === true || (typeof data.pulse_ir === 'number' && data.pulse_ir >= 50000);
  const ecgLeadsOff = data.ecg_leads_off === true || data.ecg_value === 0;
  const distanceValid = data.distance_valid === true || (data.distance_valid !== false && typeof data.distance_cm === 'number' && data.distance_cm >= 2 && data.distance_cm <= 400);
  const tempValid = data.temperature_valid === true || (data.temperature_valid !== false && typeof data.temperature_c === 'number' && data.temperature_c > 20 && data.temperature_c < 50 && data.temperature_c !== 85);
  const hrValid = fingerDetected && (data.heart_rate_valid === true || (data.heart_rate_valid !== false && typeof data.heart_rate_bpm === 'number' && data.heart_rate_bpm >= 35 && data.heart_rate_bpm <= 220));
  const spo2Valid = fingerDetected && (data.spo2_valid === true || (data.spo2_valid !== false && typeof data.spo2 === 'number' && data.spo2 >= 70 && data.spo2 <= 100));

  return {
    nodeId: documentId,
    bedId: typeof data.bed_id === 'string' && data.bed_id ? data.bed_id : typeof data.bedId === 'string' && data.bedId ? data.bedId : undefined,
    distanceCm: typeof data.distance_cm === 'number' ? data.distance_cm : undefined,
    distanceValid,
    gasAnalog: typeof data.gas_analog === 'number' ? data.gas_analog : undefined,
    gasValid: data.gas_valid !== false,
    gasDetected: data.gas_detected === true,
    touchState: data.touch_state === true,
    rfidUid: typeof data.rfid_uid === 'string' && data.rfid_uid ? data.rfid_uid : undefined,
    temperatureC: typeof data.temperature_c === 'number' ? data.temperature_c : undefined,
    temperatureValid: tempValid,
    ecgValue: typeof data.ecg_value === 'number' ? data.ecg_value : undefined,
    ecgValid: !ecgLeadsOff && (data.ecg_valid === true || (typeof data.ecg_value === 'number' && data.ecg_value > 150 && data.ecg_value < 3950)),
    ecgLeadsOff,
    ecgSamples: Array.isArray(data.ecg_samples)
      ? data.ecg_samples.filter((n: unknown): n is number => typeof n === 'number')
      : undefined,
    fingerDetected,
    pulseIr: typeof data.pulse_ir === 'number' ? data.pulse_ir : undefined,
    pulseValid: fingerDetected,
    heartRateBpm: typeof data.heart_rate_bpm === 'number' ? data.heart_rate_bpm : undefined,
    heartRateValid: hrValid,
    spo2: typeof data.spo2 === 'number' ? data.spo2 : undefined,
    spo2Valid,
    wifiSignalStrength: typeof data.wifi_signal_strength === 'number' ? data.wifi_signal_strength : undefined,
    uptimeMs: typeof data.uptime_ms === 'number' ? data.uptime_ms : undefined,
    updatedAt: typeof data.updated_at === 'string' ? data.updated_at : undefined,
  };
}

function mapPatientDoc(docId: string, data: DocumentData): Patient {
  const vitals = data.vitals ?? {};
  const seedFallback = initialPatients.find((p) => p.id === docId);
  const rawBilling = data.billing;
  const billing = rawBilling && typeof rawBilling === 'object'
    ? {
        totalBilled: typeof rawBilling.totalBilled === 'number' ? rawBilling.totalBilled : 0,
        amountPaid: typeof rawBilling.amountPaid === 'number' ? rawBilling.amountPaid : 0,
        insuranceProvider: typeof rawBilling.insuranceProvider === 'string' ? rawBilling.insuranceProvider : undefined,
        items: Array.isArray(rawBilling.items) ? rawBilling.items : [],
        payments: Array.isArray(rawBilling.payments) ? rawBilling.payments : [],
      }
    : seedFallback?.billing ?? {
        totalBilled: 5000,
        amountPaid: 0,
        items: [{ id: `init-${docId}`, description: 'Admission & Bed Setup', category: 'Bed & Nursing' as const, amount: 5000, addedAt: new Date().toISOString().slice(0, 10) }],
        payments: [],
      };

  return {
    id: docId,
    ...data,
    bedId: typeof data.bedId === 'string' ? data.bedId : '',
    admittedAt: typeof data.admittedAt === 'string' ? data.admittedAt : 'Not recorded',
    address: typeof data.address === 'string' ? data.address : seedFallback?.address ?? '',
    emergencyContactName: typeof data.emergencyContactName === 'string' ? data.emergencyContactName : seedFallback?.emergencyContactName ?? '',
    emergencyContactPhone: typeof data.emergencyContactPhone === 'string' ? data.emergencyContactPhone : seedFallback?.emergencyContactPhone ?? '',
    familyPin: typeof data.familyPin === 'string' && data.familyPin ? data.familyPin : seedFallback?.familyPin ?? '1234',
    notes: typeof data.notes === 'string' ? data.notes : '',
    weightKg: typeof data.weightKg === 'number' ? data.weightKg : 0,
    medications: Array.isArray(data.medications) ? data.medications : [],
    vitalsHistory: Array.isArray(data.vitalsHistory) ? data.vitalsHistory : [],
    billing,
    vitals: {
      heartRate: typeof vitals.heartRate === 'number' ? vitals.heartRate : 0,
      spo2: typeof vitals.spo2 === 'number' ? vitals.spo2 : 0,
      temperature: typeof vitals.temperature === 'number' ? vitals.temperature : 0,
      aqi: typeof vitals.aqi === 'number' ? vitals.aqi : 0,
      bloodPressure: typeof vitals.bloodPressure === 'string' ? vitals.bloodPressure : 'N/A',
      bedDistance: typeof vitals.bedDistance === 'number' ? vitals.bedDistance : 0,
      ecgStatus: vitals.ecgStatus ?? 'Lead off',
      updatedAt: typeof vitals.updatedAt === 'string' ? vitals.updatedAt : undefined,
    },
  } as Patient;
}

function mapAlertDoc(docId: string, data: DocumentData): EmergencyAlert {
  const type = data.type === 'SOS' || data.type === 'RSP' || data.type === 'TEMP' || data.type === 'VITAL'
    ? data.type
    : 'VITAL';

  return {
    id: docId,
    timestamp: typeof data.timestamp === 'string' ? data.timestamp : 'Unknown time',
    type,
    title: typeof data.title === 'string' ? data.title : 'Unclassified alert',
    description: typeof data.description === 'string' ? data.description : 'No description available',
    bedId: typeof data.bedId === 'string' ? data.bedId : undefined,
    handled: data.handled === true,
    createdAt: typeof data.createdAt === 'number' ? data.createdAt : undefined,
  } as EmergencyAlert;
}

/** Shared listener: maps every doc through a normalizer so missing/odd fields never crash the UI. */
function listen<T>(
  name: string,
  constraints: QueryConstraint[],
  map: (id: string, data: DocumentData) => T,
  onUpdate: (items: T[]) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured() || !db) return null;
  try {
    return onSnapshot(
      query(collection(db, name), ...constraints),
      (snapshot) => {
        const items: T[] = snapshot.docs.map((d) => map(d.id, d.data({ serverTimestamps: 'estimate' }) as DocumentData));
        onUpdate(items);
      },
      (error) => {
        console.error(`[Firebase] ${name} sync error:`, error);
        onError?.(error);
      }
    );
  } catch (err) {
    console.error(`[Firebase] Failed to initialize ${name} sync:`, err);
    return null;
  }
}

/**
 * Service to handle real-time sync with Firebase
 * This uses client-side sorting to avoid the `failed-precondition` index errors.
 */
export const firebaseService = {
  isAvailable: () => isFirebaseConfigured() && !!db,

  createPatient: async (patient: Patient): Promise<void> => {
    if (!db || !isFirebaseConfigured()) throw new Error('Firebase is not configured');
    await setDoc(doc(db, 'patients', patient.id), patient);
  },

  updatePatient: async (patientId: string, updates: Partial<Patient>): Promise<void> => {
    if (!db || !isFirebaseConfigured()) throw new Error('Firebase is not configured');
    // merge: true = create-or-update, so it never fails with `not-found` and never clobbers other fields
    await setDoc(doc(db, 'patients', patientId), updates, { merge: true });
  },

  deletePatient: async (patientId: string): Promise<void> => {
    if (!db || !isFirebaseConfigured()) throw new Error('Firebase is not configured');
    await deleteDoc(doc(db, 'patients', patientId));
  },

  createAlert: async (alert: EmergencyAlert): Promise<void> => {
    if (!db || !isFirebaseConfigured()) throw new Error('Firebase is not configured');
    await setDoc(doc(db, 'alerts', alert.id), alert);
  },

  updateAlert: async (alertId: string, updates: Partial<EmergencyAlert>): Promise<void> => {
    if (!db || !isFirebaseConfigured()) throw new Error('Firebase is not configured');
    // Some demo alerts originate from the local fallback dataset and do not
    // have a Firestore document yet. Merge so acknowledging them is idempotent.
    await setDoc(doc(db, 'alerts', alertId), updates, { merge: true });
  },

  subscribeHardwareTelemetry: (
    onUpdate: (telemetry: HardwareTelemetry[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe | null =>
    listen('telemetry', [], mapTelemetryDoc, onUpdate, onError),

  subscribeTelemetryByBed: (
    bedId: string,
    onUpdate: (telemetry: HardwareTelemetry[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe | null =>
    listen('telemetry', [where('bed_id', '==', bedId)], mapTelemetryDoc, onUpdate, onError),

  /**
   * Subscribes to patients, sorted client-side by updatedAt descending
   */
  subscribePatients: (
    onUpdate: (patients: Patient[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe | null =>
    listen(
      'patients',
      [],
      mapPatientDoc,
      (patients) => onUpdate(patients.sort((a, b) => (parseInt(a.bedId, 10) || 0) - (parseInt(b.bedId, 10) || 0))),
      onError
    ),

  subscribePatientsByBed: (
    bedId: string,
    onUpdate: (patients: Patient[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe | null =>
    listen('patients', [where('bedId', '==', bedId)], mapPatientDoc, onUpdate, onError),

  /**
   * Subscribes to active alerts, sorted client-side by createdAt descending
   */
  subscribeActiveAlerts: (
    onUpdate: (alerts: EmergencyAlert[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe | null =>
    listen(
      'alerts',
      [where('handled', '==', false), limit(50)],
      mapAlertDoc,
      (alerts) => onUpdate(alerts.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))),
      onError
    ),

  subscribeAlertsByBed: (
    bedId: string,
    onUpdate: (alerts: EmergencyAlert[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe | null =>
    listen(
      'alerts',
      [where('bedId', '==', bedId), limit(30)],
      mapAlertDoc,
      (alerts) => onUpdate(alerts.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))),
      onError
    ),

  // ---------------- beds / devices / staff / medicine / sensor history ----------------

  subscribeBeds: (onUpdate: (beds: Bed[]) => void, onError?: (e: Error) => void) =>
    listen('beds', [], normBed, (list) => onUpdate(list.sort((a, b) => (parseInt(a.id, 10) || 0) - (parseInt(b.id, 10) || 0))), onError),

  subscribeDevices: (onUpdate: (devices: ESPNode[]) => void, onError?: (e: Error) => void) =>
    listen('devices', [], normDevice, (list) => onUpdate(list.sort((a, b) => a.id.localeCompare(b.id))), onError),

  subscribeStaffProfiles: (onUpdate: (staff: StaffProfile[]) => void, onError?: (e: Error) => void) =>
    listen('staffProfiles', [], normStaffProfile, (list) => onUpdate(list.sort((a, b) => a.name.localeCompare(b.name))), onError),

  subscribeBedById: (bedId: string, onUpdate: (bed: Bed | null) => void, onError?: (e: Error) => void): Unsubscribe | null => {
    if (!isFirebaseConfigured() || !db) return null;
    try {
      return onSnapshot(
        doc(db, 'beds', bedId),
        (snap) => onUpdate(snap.exists() ? normBed(snap.id, snap.data() as DocumentData) : null),
        (err) => {
          console.error('[Firebase] beds doc sync error:', err);
          onError?.(err);
        }
      );
    } catch (err) {
      console.error('[Firebase] Failed to initialize bed doc sync:', err);
      return null;
    }
  },

  subscribeStaffLogs: (onUpdate: (logs: StaffLog[]) => void, onError?: (e: Error) => void) =>
    listen('staff', [limit(50)], normStaffLog, (list) => onUpdate(list.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).slice(0, 50)), onError),

  subscribeStaffLogsByBed: (bedId: string, onUpdate: (logs: StaffLog[]) => void, onError?: (e: Error) => void) =>
    listen('staff', [where('bedId', '==', bedId), limit(30)], normStaffLog, (list) => onUpdate(list.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).slice(0, 30)), onError),

  subscribeMedicineLogs: (onUpdate: (logs: MedicineLog[]) => void, onError?: (e: Error) => void) =>
    listen('medicineLogs', [limit(50)], normMedicineLog, (list) => onUpdate(list.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).slice(0, 50)), onError),

  // High-volume collection: ask Firestore for only the newest 30 (single-field index on `timestamp` is automatic).
  subscribeSensorReadings: (onUpdate: (r: SensorReading[]) => void, onError?: (e: Error) => void) =>
    listen('sensorReadings', [orderBy('timestamp', 'desc'), limit(30)], normSensorReading, onUpdate, onError),

  createStaffLog: async (entry: StaffLog & { bedId?: string }): Promise<void> => {
    if (!db || !isFirebaseConfigured()) throw new Error('Firebase is not configured');
    await setDoc(doc(db, 'staff', entry.id), { ...entry, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  },

  createMedicineLog: async (log: Omit<MedicineLog, 'id' | 'createdAt' | 'administeredAt'>): Promise<void> => {
    if (!db || !isFirebaseConfigured()) throw new Error('Firebase is not configured');
    await addDoc(collection(db, 'medicineLogs'), { ...log, administeredAt: serverTimestamp(), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  },

  createSensorReading: async (reading: Omit<SensorReading, 'id' | 'timestamp'>): Promise<void> => {
    if (!db || !isFirebaseConfigured()) throw new Error('Firebase is not configured');
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    await addDoc(collection(db, 'sensorReadings'), {
      ...reading,
      timestamp: serverTimestamp(),
      expireAt: Timestamp.fromMillis(Date.now() + thirtyDaysMs),
    });
  },
};
