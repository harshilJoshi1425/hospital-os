import type { Bed, BedStatus, ESPNode, MedicineLog, SensorReading, StaffLog, StaffProfile } from './types';

type Raw = Record<string, any>;

/** Accepts Firestore Timestamp, epoch ms, ISO string or {seconds}; returns epoch ms (or undefined). */
export const toMillis = (v: unknown): number | undefined => {
  if (v == null) return undefined;
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const t = Date.parse(v);
    return Number.isNaN(t) ? undefined : t;
  }
  const o = v as Raw;
  if (typeof o.toMillis === 'function') return o.toMillis();
  if (typeof o.seconds === 'number') return o.seconds * 1000;
  return undefined;
};

export const hms = (ms?: number) => (ms ? new Date(ms).toTimeString().split(' ')[0] : '--:--:--');

export const ago = (ms?: number, now = Date.now()) => {
  if (!ms) return 'never';
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

export const fmtUptime = (sec = 0) => `${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m`;

const str = (v: unknown, fallback = '') => (typeof v === 'string' && v ? v : fallback);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => {
  const up = typeof v === 'string' ? (v.toUpperCase() as T) : undefined;
  return up && allowed.includes(up) ? up : fallback;
};

/** 'bed-01' | '01' | '1' -> '1' so it matches patient.bedId. */
export const bedKey = (id: string) => {
  const digits = id.replace(/\D/g, '');
  return digits ? String(parseInt(digits, 10)) : id;
};

export const normBed = (id: string, d: Raw): Bed => {
  const key = bedKey(id);
  const status = typeof d.status === 'string' && ['vacant', 'stable', 'routine', 'alert'].includes(d.status) ? (d.status as BedStatus) : 'vacant';
  return {
    id: key,
    label: str(d.label, `BED ${key.padStart(2, '0')}`),
    ward: str(d.ward ?? d.wing, 'Ward'),
    status,
    patientId: str(d.patientId) || undefined,
  };
};

export const normDevice = (id: string, d: Raw): ESPNode => {
  const lastSeenMs = toMillis(d.lastSeen) ?? toMillis(d.lastSync);
  const uptimeSeconds = num(d.uptimeSeconds) ?? 0;
  return {
    id: str(d.nodeId, id),
    status: oneOf(d.status, ['ONLINE', 'OFFLINE', 'SYNCING'] as const, 'OFFLINE'),
    uptime: fmtUptime(uptimeSeconds),
    uptimeSeconds,
    rssi: num(d.rssi) ?? 0,
    ip: str(d.ip, '-'),
    sensorMesh: str(d.sensorMesh, '-'),
    lastSync: ago(toMillis(d.lastSync) ?? lastSeenMs),
    meshDevices: num(d.meshDevices) ?? 0,
    type: str(d.type) || undefined,
    bedId: str(d.bedId) || undefined,
    firmware: str(d.firmware) || undefined,
    lastSeenMs,
  };
};

export const normStaffProfile = (id: string, d: Raw): StaffProfile => ({
  id,
  name: str(d.name ?? d.staffName ?? d.displayName ?? d.fullName, id),
  role: str(d.role ?? d.title ?? d.designation),
  department: str(d.department ?? d.dept ?? d.ward),
  rfidTag: str(d.rfidTag ?? d.rfidUid ?? d.rfid),
  onDuty: d.onDuty !== false && String(d.status ?? '').toUpperCase() !== 'OFF_DUTY',
});

export const normStaffLog = (id: string, d: Raw): StaffLog => {
  const createdAt = toMillis(d.createdAt) ?? toMillis(d.timestamp);
  return {
    id,
    timestamp: typeof d.timestamp === 'string' ? d.timestamp : hms(createdAt),
    staffName: str(d.staffName ?? d.name, 'Unknown staff'),
    activityType: str(d.activityType ?? d.activity, 'Activity'),
    location: str(d.location ?? (d.bedId ? `BED ${d.bedId}` : ''), '-'),
    status: oneOf(d.status, ['COMPLETED', 'IN PROGRESS', 'ALERT', 'PENDING'] as const, 'COMPLETED'),
    bedId: str(d.bedId) || undefined,
    rfidTag: str(d.rfidTag) || undefined,
    createdAt,
  };
};

export const normMedicineLog = (id: string, d: Raw): MedicineLog => ({
  id,
  patientId: str(d.patientId),
  bedId: str(d.bedId),
  patientName: str(d.patientName, 'Unknown patient'),
  medicationName: str(d.medicationName ?? d.name, 'Medication'),
  dosage: str(d.dosage),
  schedule: str(d.schedule),
  status: String(d.status).toLowerCase() === 'given' ? 'given' : 'pending',
  administeredBy: str(d.administeredBy),
  administeredAt: toMillis(d.administeredAt),
  createdAt: toMillis(d.createdAt),
  rfidVerified: d.rfidVerified === true,
});

export const normSensorReading = (id: string, d: Raw): SensorReading => ({
  id,
  bedId: str(d.bedId),
  patientId: str(d.patientId),
  nodeId: str(d.nodeId),
  timestamp: toMillis(d.timestamp ?? d.createdAt),
  heartRate: num(d.heartRate),
  spo2: num(d.spo2),
  temperature: num(d.temperature),
  aqi: num(d.aqi),
  bedDistance: num(d.bedDistance),
  bloodPressure: str(d.bloodPressure) || undefined,
  ecgStatus: str(d.ecgStatus) || undefined,
  rssi: num(d.rssi),
  sosPressed: d.sosPressed === true,
  rfidTag: str(d.rfidTag) || undefined,
  source: str(d.source) || undefined,
});
