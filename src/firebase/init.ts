import { collection, doc, getCountFromServer, getDocs, limit, query, Timestamp, writeBatch } from 'firebase/firestore';
import { config as dotenvConfig } from 'dotenv';
import { join } from 'path';
import { initialBeds, initialPatients, initialAlerts, initialESPNodes, initialStaffLogs, staffMembers } from '../data';

// Load .env.local if present
dotenvConfig({ path: join(process.cwd(), '.env.local') });

const args = process.argv.slice(2);
const force = args.includes('--force');

const COLLECTIONS = [
  'patients', 'alerts', 'telemetry', 'beds', 'devices',
  'medicineLogs', 'sensorReadings', 'staff', 'staffProfiles',
];

async function verify() {
  const { isFirebaseConfigured, db } = await import('./config');
  if (!isFirebaseConfigured() || !db) {
    console.error('[Firebase Init] Firebase is not configured.');
    process.exit(1);
  }
  try {
    console.log('[Firebase Init] Document counts (read with the free aggregation query):');
    for (const name of COLLECTIONS) {
      const snap = await getCountFromServer(collection(db, name));
      console.log(`  ${name.padEnd(15)} ${snap.data().count}`);
    }
    process.exit(0);
  } catch (err) {
    console.error('[Firebase Init] Verification failed (permission-denied = rules not published):', err);
    process.exit(1);
  }
}

async function seed() {
  const { isFirebaseConfigured, db } = await import('./config');
  if (!isFirebaseConfigured() || !db) {
    console.error('[Firebase Init] Firebase is not configured.');
    process.exit(1);
  }
  try {
    const base = Date.now();
    const stamp = new Date(base).toISOString();
    const at = (offsetMs = 0) => Timestamp.fromMillis(base - offsetMs);

    // Existing data is never touched: a collection is seeded only if it is empty (or you pass --force).
    const groups: { name: string; rows: { id?: string; data: Record<string, unknown> }[] }[] = [
      { name: 'patients', rows: initialPatients.map((p) => ({ id: p.id, data: { ...p, vitals: { ...p.vitals, updatedAt: stamp } } })) },
      { name: 'alerts', rows: initialAlerts.map((a, i) => ({ id: a.id, data: { ...a, createdAt: base - i } })) },
      { name: 'beds', rows: initialBeds.map((b) => ({ id: b.id, data: { ...b } })) },
      {
        name: 'devices',
        rows: initialESPNodes.map((n) => ({
          id: n.id,
          data: {
            nodeId: n.id, type: n.id.includes('HUB') ? 'HUB' : 'MESH_NODE', status: n.status, ip: n.ip, rssi: n.rssi,
            uptimeSeconds: n.uptimeSeconds, firmware: 'ESP32-v4.4.2-RTOS', meshDevices: n.meshDevices, sensorMesh: n.sensorMesh,
            lastSeen: at(), lastSync: at(), createdAt: at(), updatedAt: at(),
          },
        })),
      },
      {
        name: 'staffProfiles',
        rows: staffMembers.map((s, i) => {
          const m = s.match(/^(.*?)\s*\((.*)\)$/);
          return { id: `staff-${i + 1}`, data: { name: m ? m[1] : s, role: m ? m[2] : '', department: 'Palliative Care', onDuty: true } };
        }),
      },
      {
        name: 'staff',
        rows: initialStaffLogs.map((l, i) => ({ id: l.id, data: { ...l, createdAt: at(i * 60_000), updatedAt: at(i * 60_000) } })),
      },
      {
        name: 'medicineLogs',
        rows: initialPatients.flatMap((p, pi) => p.medications.map((m, mi) => ({
          data: {
            patientId: p.id, bedId: p.bedId, patientName: p.name, medicationName: m.name, dosage: m.dosage, schedule: m.schedule,
            status: m.status, administeredBy: '', rfidVerified: false, createdAt: at((pi * 10 + mi) * 1000), updatedAt: at((pi * 10 + mi) * 1000),
          },
        }))),
      },
    ];

    for (const { name, rows } of groups) {
      const empty = (await getDocs(query(collection(db, name), limit(1)))).empty;
      if (!empty && !force) {
        console.log(`[Firebase Init] ${name}: already has data, skipped (use --force to overwrite by id).`);
        continue;
      }
      const batch = writeBatch(db);
      rows.forEach((r) => batch.set(r.id ? doc(db, name, r.id) : doc(collection(db, name)), r.data));
      await batch.commit();
      console.log(`[Firebase Init] ${name}: wrote ${rows.length} documents.`);
    }
    console.log('[Firebase Init] telemetry and sensorReadings are filled by devices / the simulator, not seeded.');
    process.exit(0);
  } catch (err) {
    console.error('[Firebase Init] Seed failed:', err);
    process.exit(1);
  }
}

if (args.includes('--verify')) {
  verify();
} else if (args.includes('--seed')) {
  seed();
} else {
  console.log('Usage: tsx src/firebase/init.ts [--verify | --seed [--force]]');
  process.exit(0);
}
