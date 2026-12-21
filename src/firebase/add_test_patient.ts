import { config as dotenvConfig } from 'dotenv';
import { join } from 'path';
import { collection, addDoc } from 'firebase/firestore';

dotenvConfig({ path: join(process.cwd(), '.env.local') });

async function addPatient() {
  const { isFirebaseConfigured, db } = await import('./config');
  if (!isFirebaseConfigured() || !db) {
    console.error('Firebase not configured');
    process.exit(1);
  }
  const patientsCol = collection(db, 'patients');
  const patient = {
    name: `Connectivity Test Patient ${new Date().toISOString().slice(0, 10)}`,
    age: 68,
    condition: 'Advanced Cancer',
    gender: 'Female',
    bedId: '12',
    vitals: {
      heartRate: 78,
      spo2: 96,
      temperature: 36.9,
      aqi: 45,
      bloodPressure: '118/76',
      bedDistance: 12,
      ecgStatus: 'Normal' as const,
      updatedAt: new Date().toISOString(),
    },
    vitalsHistory: [],
    weightKg: 62,
    medications: [],
    notes: 'Test patient added by Antigravity.',
    admittedAt: new Date().toISOString(),
  };
  const docRef = await addDoc(patientsCol, patient);
  console.log('Added patient with ID:', docRef.id);
}

addPatient();
