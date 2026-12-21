export type BedStatus = 'vacant' | 'stable' | 'routine' | 'alert';

export interface Medication {
  name: string;
  dosage: string;
  schedule: string;
  administeredAt?: string;
  status: 'pending' | 'given';
}

export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: string;
  bedId: string;
  condition: string;
  vitals: {
    heartRate: number; // BPM
    spo2: number;      // %
    temperature: number; // °C
    aqi: number;       // Environment AQI
    bloodPressure: string; // mmHg
    bedDistance: number; // HC-SR04 cm
    ecgStatus: 'Normal' | 'Arrhythmia' | 'Lead off'; // AD8232
    updatedAt?: string;
  };
  vitalsHistory: {
    timestamp: string;
    heartRate: number;
    spo2: number;
    temperature: number;
    bloodPressure?: string;
    bedDistance?: number;
  }[];
  weightKg: number; // kg
  admittedAt: string;
  notes: string;
  medications: Medication[];
}

export interface Bed {
  id: string;
  label: string;
  ward: string;
  status: BedStatus;
  patientId?: string;
}

export interface StaffLog {
  id: string;
  timestamp: string;
  staffName: string;
  activityType: string;
  location: string;
  status: 'COMPLETED' | 'IN PROGRESS' | 'ALERT' | 'PENDING';
  bedId?: string;
  rfidTag?: string;
  createdAt?: number; // epoch ms, for ordering
}

export interface ESPNode {
  id: string;
  status: 'ONLINE' | 'OFFLINE' | 'SYNCING';
  uptime: string;
  uptimeSeconds: number;
  rssi: number; // dBM
  ip: string;
  sensorMesh: string;
  lastSync: string;
  meshDevices: number;
  type?: string;       // 'HUB' | 'BED_NODE' | 'MESH_NODE'
  bedId?: string;
  firmware?: string;
  lastSeenMs?: number;
}

export interface EmergencyAlert {
  id: string;
  timestamp: string;
  type: 'SOS' | 'RSP' | 'TEMP' | 'VITAL';
  title: string;
  description: string;
  bedId?: string;
  handled: boolean;
  createdAt?: number; // epoch ms, used for sorting (timestamp is only HH:MM:SS text)
}

export interface HardwareTelemetry {
  nodeId: string;
  bedId?: string;
  distanceCm?: number;
  distanceValid: boolean;
  gasAnalog?: number;
  gasValid: boolean;
  gasDetected?: boolean;
  touchState?: boolean;
  rfidUid?: string;
  temperatureC?: number;
  temperatureValid: boolean;
  ecgValue?: number;
  ecgValid: boolean;
  ecgLeadsOff?: boolean;
  ecgSamples?: number[];
  fingerDetected?: boolean;
  pulseIr?: number;
  pulseValid: boolean;
  heartRateBpm?: number;
  heartRateValid: boolean;
  spo2?: number;
  spo2Valid?: boolean;
  wifiSignalStrength?: number;
  uptimeMs?: number;
  updatedAt?: string;
}

export interface StaffProfile {
  id: string;
  name: string;
  role: string;
  department: string;
  rfidTag: string;
  onDuty: boolean;
}

export interface MedicineLog {
  id: string;
  patientId: string;
  bedId: string;
  patientName: string;
  medicationName: string;
  dosage: string;
  schedule: string;
  status: 'pending' | 'given';
  administeredBy: string;
  administeredAt?: number;
  createdAt?: number;
  rfidVerified: boolean;
}

export interface SensorReading {
  id: string;
  bedId: string;
  patientId: string;
  nodeId: string;
  timestamp?: number;
  heartRate?: number;
  spo2?: number;
  temperature?: number;
  aqi?: number;
  bedDistance?: number;
  bloodPressure?: string;
  ecgStatus?: string;
  rssi?: number;
  sosPressed?: boolean;
  rfidTag?: string;
  source?: string;
}
