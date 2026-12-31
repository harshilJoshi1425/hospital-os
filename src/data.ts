import { Bed, Patient, StaffLog, ESPNode, EmergencyAlert, BedStatus } from './types';

export const initialBeds: Bed[] = [
  { id: '1', label: 'BED 01', ward: 'Palliative Wing A', status: 'alert', patientId: 'p1' },
  { id: '2', label: 'BED 02', ward: 'Palliative Wing A', status: 'vacant' },
  { id: '3', label: 'BED 03', ward: 'Palliative Wing A', status: 'stable', patientId: 'p3' },
  { id: '4', label: 'BED 04', ward: 'Palliative Wing A', status: 'stable', patientId: 'p4' },
  { id: '5', label: 'BED 05', ward: 'Palliative Wing A', status: 'vacant' },
  { id: '6', label: 'BED 06', ward: 'Palliative Wing A', status: 'routine', patientId: 'p6' },
  { id: '7', label: 'BED 07', ward: 'Palliative Wing B', status: 'stable', patientId: 'p7' },
  { id: '8', label: 'BED 08', ward: 'Palliative Wing B', status: 'vacant' },
  { id: '9', label: 'BED 09', ward: 'Palliative Wing B', status: 'vacant' },
  { id: '10', label: 'BED 10', ward: 'Palliative Wing B', status: 'routine', patientId: 'p10' },
  { id: '11', label: 'BED 11', ward: 'Palliative Wing B', status: 'vacant' },
  { id: '12', label: 'BED 12', ward: 'Palliative Wing B', status: 'vacant' },
];

export const initialPatients: Patient[] = [
  {
    id: 'p1',
    name: 'Nikhil Deshmukh',
    age: 64,
    gender: 'Male',
    bedId: '1',
    condition: 'Stage IV Bronchogenic Carcinoma (Lung Cancer) – Severe Dyspnea',
    vitals: { heartRate: 112, spo2: 91, temperature: 38.6, aqi: 42, bloodPressure: '145/95', bedDistance: 15, ecgStatus: 'Arrhythmia' },
    vitalsHistory: [
      { timestamp: '14:00', heartRate: 98, spo2: 95, temperature: 38.1, bloodPressure: '135/88', bedDistance: 15 },
      { timestamp: '14:05', heartRate: 102, spo2: 94, temperature: 38.3, bloodPressure: '140/90', bedDistance: 15 },
      { timestamp: '14:10', heartRate: 108, spo2: 92, temperature: 38.5, bloodPressure: '142/92', bedDistance: 15 },
      { timestamp: '14:15', heartRate: 112, spo2: 91, temperature: 38.6, bloodPressure: '145/95', bedDistance: 15 },
    ],
    weightKg: 58, // cachexia typical
    admittedAt: '2026-06-18 09:30 AM',
    address: '42 Shivaji Nagar, Pune, MH 411005',
    emergencyContactName: 'Sunita Deshmukh (Spouse)',
    emergencyContactPhone: '+91 98201 44120',
    familyPin: '1234',
    notes: 'Severe neoplastic chest pain and dyspnea. Watch for respiratory panic. Morphine PCA pump active. Supplemental oxygen 2L/min via low-profile cannula.',
    medications: [
      { name: 'Morphine Sulfate Injection (Titrated)', dosage: '5.0mg IV', schedule: 'Continuous Infusion + PCA bolus (14:00)', status: 'pending' },
      { name: 'Fentanyl Transdermal Patch', dosage: '75mcg/hr', schedule: 'Every 72 Hrs (Applied 08:00)', status: 'given', administeredAt: '08:00 AM' },
      { name: 'Midazolam (Terminal Anxiety)', dosage: '2.5mg Subcutaneous', schedule: 'As Needed (Every 4h)', status: 'pending' },
    ],
    billing: {
      totalBilled: 24500,
      amountPaid: 15000,
      insuranceProvider: 'Star Health Care',
      items: [
        { id: 'bi-1', description: 'ICU / Palliative Bed Charges (3 Days)', category: 'Bed & Nursing', amount: 12000, addedAt: '2026-06-18' },
        { id: 'bi-2', description: 'Morphine PCA & Fentanyl Regimen', category: 'Medication', amount: 7500, addedAt: '2026-06-19' },
        { id: 'bi-3', description: 'Continuous Telemetry & Oxygen Support', category: 'Diagnostics', amount: 5000, addedAt: '2026-06-20' },
      ],
      payments: [
        { id: 'pay-1', amount: 10000, method: 'UPI', reference: 'UPI-882410', paidAt: '2026-06-18 10:15 AM', recordedBy: 'Admin Desk' },
        { id: 'pay-2', amount: 5000, method: 'Card', reference: 'POS-4419', paidAt: '2026-06-19 04:20 PM', recordedBy: 'Admin Desk' },
      ],
    },
  },
  {
    id: 'p3',
    name: 'Priya Sharma',
    age: 42,
    gender: 'Female',
    bedId: '3',
    condition: 'Metastatic Breast Carcinoma (Bone Met Pain Control Plan)',
    vitals: { heartRate: 72, spo2: 98, temperature: 36.9, aqi: 42, bloodPressure: '118/76', bedDistance: 18, ecgStatus: 'Normal' },
    vitalsHistory: [
      { timestamp: '14:00', heartRate: 70, spo2: 98, temperature: 36.8, bloodPressure: '115/75', bedDistance: 18 },
      { timestamp: '14:05', heartRate: 71, spo2: 98, temperature: 36.9, bloodPressure: '118/76', bedDistance: 18 },
      { timestamp: '14:10', heartRate: 73, spo2: 99, temperature: 36.9, bloodPressure: '120/78', bedDistance: 18 },
      { timestamp: '14:15', heartRate: 72, spo2: 98, temperature: 36.9, bloodPressure: '118/76', bedDistance: 18 },
    ],
    weightKg: 51,
    admittedAt: '2026-06-19 02:45 PM',
    address: '18 Indiranagar 2nd Stage, Bengaluru, KA 560038',
    emergencyContactName: 'Vikram Sharma (Brother)',
    emergencyContactPhone: '+91 98450 22914',
    familyPin: '1234',
    notes: 'Bone metastases in hips/femur. Pain controlled. Patient requests low illumination levels and side rail support.',
    medications: [
      { name: 'Dexamethasone Sodium Phosphate', dosage: '4mg IV', schedule: 'Once Daily (12:00)', status: 'given', administeredAt: '12:15 PM' },
      { name: 'Zoledronic Acid (Fosamax support)', dosage: '4mg IV', schedule: 'Monthly infusion', status: 'given', administeredAt: '01:30 PM' },
    ],
    billing: {
      totalBilled: 16800,
      amountPaid: 16800,
      items: [
        { id: 'bi-31', description: 'Ward Bed & Nursing Care (2 Days)', category: 'Bed & Nursing', amount: 8000, addedAt: '2026-06-19' },
        { id: 'bi-32', description: 'IV Infusion & Bone Support Meds', category: 'Medication', amount: 8800, addedAt: '2026-06-19' },
      ],
      payments: [
        { id: 'pay-31', amount: 16800, method: 'UPI', reference: 'UPI-552103', paidAt: '2026-06-19 03:10 PM', recordedBy: 'Admin Desk' },
      ],
    },
  },
  {
    id: 'p4',
    name: 'Aarav Johnston',
    age: 29,
    gender: 'Male',
    bedId: '4',
    condition: 'Refractory Hodgkin Lymphoma – Intractable Nausea Management',
    vitals: { heartRate: 78, spo2: 97, temperature: 37.1, aqi: 42, bloodPressure: '122/80', bedDistance: 14, ecgStatus: 'Normal' },
    vitalsHistory: [
      { timestamp: '14:00', heartRate: 82, spo2: 94, temperature: 37.0, bloodPressure: '124/82', bedDistance: 14 },
      { timestamp: '14:05', heartRate: 80, spo2: 95, temperature: 37.0, bloodPressure: '122/80', bedDistance: 14 },
      { timestamp: '14:10', heartRate: 79, spo2: 96, temperature: 37.1, bloodPressure: '120/80', bedDistance: 14 },
      { timestamp: '14:15', heartRate: 78, spo2: 97, temperature: 37.1, bloodPressure: '122/80', bedDistance: 14 },
    ],
    weightKg: 60,
    admittedAt: '2026-06-19 11:00 AM',
    address: '7B Sector 14, Gurugram, HR 122001',
    emergencyContactName: 'Meera Johnston (Mother)',
    emergencyContactPhone: '+91 98112 77031',
    familyPin: '1234',
    notes: 'Severe chemotherapy-induced nausea/emesis refractory to simple meds. Managed on continuous subcutaneous pump infusion.',
    medications: [
      { name: 'Haloperidol Subcutaneous (Antiemetic)', dosage: '1.5mg', schedule: 'Every 8h', status: 'given', administeredAt: '02:00 PM' },
      { name: 'Metoclopramide HCl', dosage: '10mg Oral', schedule: 'Thrice Daily', status: 'given', administeredAt: '08:15 AM' },
    ],
    billing: {
      totalBilled: 14200,
      amountPaid: 10000,
      items: [
        { id: 'bi-41', description: 'Ward Room & Pump Supervision', category: 'Bed & Nursing', amount: 9000, addedAt: '2026-06-19' },
        { id: 'bi-42', description: 'Antiemetic Infusion Kit', category: 'Medication', amount: 5200, addedAt: '2026-06-19' },
      ],
      payments: [
        { id: 'pay-41', amount: 10000, method: 'Cash', paidAt: '2026-06-19 11:45 AM', recordedBy: 'Admin Desk' },
      ],
    },
  },
  {
    id: 'p6',
    name: 'Kavita Nair',
    age: 55,
    gender: 'Female',
    bedId: '6',
    condition: 'Advanced Pancreatic Adenocarcinoma – Visceral Neuropathy Control',
    vitals: { heartRate: 85, spo2: 96, temperature: 37.0, aqi: 40, bloodPressure: '130/84', bedDistance: 16, ecgStatus: 'Normal' },
    vitalsHistory: [
      { timestamp: '14:00', heartRate: 83, spo2: 96, temperature: 37.0, bloodPressure: '132/85', bedDistance: 16 },
      { timestamp: '14:05', heartRate: 86, spo2: 96, temperature: 37.0, bloodPressure: '130/84', bedDistance: 16 },
      { timestamp: '14:10', heartRate: 85, spo2: 96, temperature: 37.0, bloodPressure: '128/82', bedDistance: 16 },
      { timestamp: '14:15', heartRate: 85, spo2: 96, temperature: 37.0, bloodPressure: '130/84', bedDistance: 16 },
    ],
    weightKg: 46,
    admittedAt: '2026-06-17 04:00 PM',
    address: '214 Panampilly Nagar, Kochi, KL 682036',
    emergencyContactName: 'Arjun Nair (Son)',
    emergencyContactPhone: '+91 94471 55392',
    familyPin: '1234',
    notes: 'Underwent celiac plexus block previously. Experiencing breakthrough pancreatic pain. Infusion rate calibrated.',
    medications: [
      { name: 'Gabapentin (Neuropathic relief)', dosage: '300mg', schedule: 'Thrice Daily', status: 'given', administeredAt: '08:00 AM' },
      { name: 'Breakthrough Liquid Morphine', dosage: '5mg Oral', schedule: 'Prn breakthrough pain', status: 'pending' },
    ],
    billing: {
      totalBilled: 28900,
      amountPaid: 20000,
      insuranceProvider: 'HDFC Ergo Health',
      items: [
        { id: 'bi-61', description: 'Wing A Care Bed (4 Days)', category: 'Bed & Nursing', amount: 16000, addedAt: '2026-06-17' },
        { id: 'bi-62', description: 'Neuropathic Analgesia Protocol', category: 'Medication', amount: 12900, addedAt: '2026-06-18' },
      ],
      payments: [
        { id: 'pay-61', amount: 20000, method: 'Insurance', reference: 'CLM-99104', paidAt: '2026-06-18 01:00 PM', recordedBy: 'Admin Desk' },
      ],
    },
  },
  {
    id: 'p7',
    name: 'Rajesh Patel',
    age: 72,
    gender: 'Male',
    bedId: '7',
    condition: 'Stage IV Glioblastoma Multiforme – End-of-life Comfort Care',
    vitals: { heartRate: 82, spo2: 94, temperature: 36.8, aqi: 45, bloodPressure: '125/82', bedDistance: 20, ecgStatus: 'Normal' },
    vitalsHistory: [
      { timestamp: '14:00', heartRate: 84, spo2: 93, temperature: 36.8, bloodPressure: '125/82', bedDistance: 20 },
      { timestamp: '14:05', heartRate: 83, spo2: 94, temperature: 36.8, bloodPressure: '125/82', bedDistance: 20 },
      { timestamp: '14:10', heartRate: 82, spo2: 94, temperature: 36.8, bloodPressure: '125/82', bedDistance: 20 },
      { timestamp: '14:15', heartRate: 82, spo2: 94, temperature: 36.8, bloodPressure: '125/82', bedDistance: 20 },
    ],
    weightKg: 65,
    admittedAt: '2026-06-15 11:20 AM',
    address: '88 Satellite Road, Ahmedabad, GJ 380015',
    emergencyContactName: 'Kiran Patel (Daughter)',
    emergencyContactPhone: '+91 98250 11890',
    familyPin: '1234',
    notes: 'Terminal agitation and intracranial pressure management. Focus entirely on comfort, hydration, and mouth hygiene.',
    medications: [
      { name: 'Levetiracetam (Antiseizure liquid)', dosage: '500mg IV', schedule: 'Every 12h', status: 'given', administeredAt: '01:10 PM' },
    ],
    billing: {
      totalBilled: 32000,
      amountPaid: 25000,
      items: [
        { id: 'bi-71', description: 'Wing B Comfort Suite (6 Days)', category: 'Bed & Nursing', amount: 24000, addedAt: '2026-06-15' },
        { id: 'bi-72', description: 'IV Support & Antiseizure Care', category: 'Medication', amount: 8000, addedAt: '2026-06-16' },
      ],
      payments: [
        { id: 'pay-71', amount: 15000, method: 'UPI', reference: 'UPI-301190', paidAt: '2026-06-15 12:30 PM', recordedBy: 'Admin Desk' },
        { id: 'pay-72', amount: 10000, method: 'Cash', paidAt: '2026-06-18 05:00 PM', recordedBy: 'Admin Desk' },
      ],
    },
  },
  {
    id: 'p10',
    name: 'Sarah Al-Ahmadi',
    age: 38,
    gender: 'Female',
    bedId: '10',
    condition: 'Stage IV Serous Ovarian Papillary Carcinoma – Ascites Comfort',
    vitals: { heartRate: 74, spo2: 99, temperature: 37.2, aqi: 42, bloodPressure: '112/70', bedDistance: 13, ecgStatus: 'Normal' },
    vitalsHistory: [
      { timestamp: '14:00', heartRate: 78, spo2: 99, temperature: 37.3, bloodPressure: '110/70', bedDistance: 13 },
      { timestamp: '14:05', heartRate: 76, spo2: 99, temperature: 37.2, bloodPressure: '112/70', bedDistance: 13 },
      { timestamp: '14:10', heartRate: 75, spo2: 99, temperature: 37.2, bloodPressure: '112/70', bedDistance: 13 },
      { timestamp: '14:15', heartRate: 74, spo2: 99, temperature: 37.2, bloodPressure: '112/70', bedDistance: 13 },
    ],
    weightKg: 49,
    admittedAt: '2026-06-20 08:15 AM',
    address: '12 Jubilee Hills Rd 4, Hyderabad, TS 500033',
    emergencyContactName: 'Zaid Al-Ahmadi (Husband)',
    emergencyContactPhone: '+91 99890 66210',
    familyPin: '1234',
    notes: 'Post-therapeutic paracentesis draining 3.5L abdominal fluid. Monitoring bed weight, pressure relief, and fluid output.',
    medications: [
      { name: 'Ondansetron (Antiemetic)', dosage: '4mg ODT', schedule: 'As Needed', status: 'given', administeredAt: '09:00 AM' },
    ],
    billing: {
      totalBilled: 19500,
      amountPaid: 12000,
      items: [
        { id: 'bi-101', description: 'Paracentesis Procedure & Monitoring', category: 'Procedure', amount: 11500, addedAt: '2026-06-20' },
        { id: 'bi-102', description: 'Wing B Bed & Nursing (2 Days)', category: 'Bed & Nursing', amount: 8000, addedAt: '2026-06-20' },
      ],
      payments: [
        { id: 'pay-101', amount: 12000, method: 'Card', reference: 'POS-9102', paidAt: '2026-06-20 09:30 AM', recordedBy: 'Admin Desk' },
      ],
    },
  }
];

export const initialStaffLogs: StaffLog[] = [
  {
    id: 'sl1',
    timestamp: '14:22:10',
    staffName: 'Oncology Nurse Rahul K.',
    activityType: 'Morphine Infusion Recalibrated',
    location: 'Palliative Wing A - Bed 01',
    status: 'COMPLETED',
  },
  {
    id: 'sl2',
    timestamp: '14:18:45',
    staffName: 'Palliative Lead Dr. Meena S.',
    activityType: 'Comfort Round & Consultation',
    location: 'Palliative Wing A - Bed 03',
    status: 'IN PROGRESS',
  },
  {
    id: 'sl3',
    timestamp: '14:10:02',
    staffName: 'Oncology Nurse Rahul K.',
    activityType: 'Palliative Distress Score check',
    location: 'Palliative Wing A - Bed 01',
    status: 'COMPLETED',
  },
  {
    id: 'sl4',
    timestamp: '13:58:30',
    staffName: 'Dr. Ananya Sharma',
    activityType: 'Hospice Patient Review',
    location: 'Palliative Wing A - All Beds',
    status: 'COMPLETED',
  },
  {
    id: 'sl5',
    timestamp: '13:45:15',
    staffName: 'Technician Alex G.',
    activityType: 'MFRC522 RFID Calibration',
    location: 'B4-HUB-01 Mainframe',
    status: 'COMPLETED',
  }
];

export const initialESPNodes: ESPNode[] = [
  {
    id: 'B4-HUB-01',
    status: 'ONLINE',
    uptime: '14h 22m',
    uptimeSeconds: 51720,
    rssi: -64,
    ip: '192.168.1.104',
    sensorMesh: 'Active',
    lastSync: '1s ago',
    meshDevices: 6
  },
  {
    id: 'MESH-NODE-A',
    status: 'ONLINE',
    uptime: '12h 08m',
    uptimeSeconds: 43680,
    rssi: -72,
    ip: '192.168.1.109',
    sensorMesh: 'Synced',
    lastSync: '3s ago',
    meshDevices: 5
  }
];

export const initialAlerts: EmergencyAlert[] = [
  {
    id: 'a1',
    timestamp: '02:20 PM',
    type: 'SOS',
    title: 'CAPACITIVE TOUCH SOS: BED COMFORT REQUEST',
    description: 'Palliative Wing A - Bed 01 | Breakthrough Lung Carcinoma Pain Flareup',
    bedId: '1',
    handled: false,
  },
  {
    id: 'a2',
    timestamp: '01:15 PM',
    type: 'RSP',
    title: 'Routine Morphine Cycle Alert',
    description: 'Palliative Wing A - Bed 06 | Schedule checking confirmation due',
    handled: true,
  }
];

export const medicalPhrases = [
  "Neoplastic distress managed, morphine infusion rate stabilized.",
  "Administered breakthrough comfort medication oral liquid.",
  "MFRC522 Card round: Nurse checklist updated successfully.",
  "Terminal agitation settled. Sinus rate returned to nominal comfort.",
  "Aspirated and cleaned suction catheter; quiet respiration.",
  "Subcutaneous infusion line inspected; no subcutaneous edema found."
];

export const staffMembers = [
  "Dr. Ananya Sharma (Lead Oncologist)",
  "Dr. Meena S. (Palliative Care)",
  "Nurse Rahul K. (Comfort Lead)",
  "Nurse Sunita P. (Hospice Liaison)",
  "Technician Alex G. (IoT Devices)"
];

export const randomBedVitals = (status: BedStatus) => {
  if (status === 'alert') {
    return {
      heartRate: Math.floor(Math.random() * 30) + 105, // 105-135
      spo2: Math.floor(Math.random() * 5) + 88,       // 88-92
      temperature: parseFloat((Math.random() * 1.5 + 38.0).toFixed(1)), // oncology high/low temp spike
      aqi: Math.floor(Math.random() * 15) + 40,
      bloodPressure: `${Math.floor(Math.random() * 20) + 135}/${Math.floor(Math.random() * 10) + 85}`,
      bedDistance: Math.floor(Math.random() * 8) + 12,
      ecgStatus: 'Arrhythmia' as const,
    };
  } else if (status === 'routine') {
    return {
      heartRate: Math.floor(Math.random() * 15) + 80,  // 80-95
      spo2: Math.floor(Math.random() * 3) + 94,        // 94-96
      temperature: parseFloat((Math.random() * 0.6 + 36.8).toFixed(1)),
      aqi: Math.floor(Math.random() * 5) + 40,
      bloodPressure: '126/82',
      bedDistance: Math.floor(Math.random() * 8) + 14,
      ecgStatus: 'Normal' as const,
    };
  } else { // stable / vacant
    return {
      heartRate: Math.floor(Math.random() * 15) + 68,  // 68-82
      spo2: Math.floor(Math.random() * 3) + 96,        // 96-99
      temperature: parseFloat((Math.random() * 0.5 + 36.5).toFixed(1)),
      aqi: Math.floor(Math.random() * 5) + 40,
      bloodPressure: '120/80',
      bedDistance: Math.floor(Math.random() * 8) + 15,
      ecgStatus: 'Normal' as const,
    };
  }
};
