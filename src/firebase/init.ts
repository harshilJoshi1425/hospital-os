import {
  collection,
  doc,
  getCountFromServer,
  getDocs,
  getDocsFromServer,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { config as dotenvConfig } from 'dotenv';
import { join } from 'path';
import { initialBeds, initialPatients, initialAlerts, initialESPNodes, initialStaffLogs, staffMembers } from '../data';

// Load .env.local BEFORE dynamically importing config/authService so Node env vars exist first
dotenvConfig({ path: join(process.cwd(), '.env.local') });

const args = process.argv.slice(2);
const force = args.includes('--force');
const confirm = args.includes('--confirm');

const COLLECTIONS = [
  'patients', 'alerts', 'telemetry', 'beds', 'devices',
  'medicineLogs', 'sensorReadings', 'staff', 'staffProfiles', 'userRoles',
];

const AUTH_DOMAIN = 'cancercarefoundationrajkot.org';
const CLINICAL_EMAIL = `clinical@${AUTH_DOMAIN}`;
const CLINICAL_PASSWORD = process.env.HOSPITAL_CLINICAL_PASSWORD || 'care123';
const ADMIN_EMAIL = `admin@${AUTH_DOMAIN}`;
const ADMIN_PASSWORD = process.env.HOSPITAL_ADMIN_PASSWORD || 'admin123';
const DEVICE_PASSWORD = process.env.HOSPITAL_DEVICE_PASSWORD || '';

async function ensureUserCredential(email: string, password: string): Promise<string> {
  const { getSecondaryAuth } = await import('./config');
  const secAuth = getSecondaryAuth();
  if (!secAuth) throw new Error('Secondary Auth unavailable');

  try {
    const created = await createUserWithEmailAndPassword(secAuth, email, password);
    const uid = created.user.uid;
    await signOut(secAuth);
    return uid;
  } catch (err: any) {
    if (err?.code !== 'auth/email-already-in-use') {
      throw new Error(`createUser failed for ${email}: ${err?.code || err?.message}`);
    }
    try {
      const signed = await signInWithEmailAndPassword(secAuth, email, password);
      const uid = signed.user.uid;
      await signOut(secAuth);
      return uid;
    } catch (signErr: any) {
      throw new Error(`signIn failed for ${email}: ${signErr?.code || signErr?.message}`);
    }
  }
}

async function signInAsAdmin() {
  const { auth } = await import('./config');
  if (!auth) throw new Error('Firebase Auth unavailable');
  await signInWithEmailAndPassword(auth, ADMIN_EMAIL, ADMIN_PASSWORD);
}

async function trySignInAsAdmin() {
  try {
    await signInAsAdmin();
    return true;
  } catch {
    return false;
  }
}

async function commitDeletes(refs: DocumentReference[]) {
  const { db } = await import('./config');
  if (!db || refs.length === 0) return 0;
  let deleted = 0;
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    const slice = refs.slice(i, i + 400);
    slice.forEach((r) => batch.delete(r));
    await batch.commit();
    deleted += slice.length;
  }
  return deleted;
}

async function verify() {
  const { isFirebaseConfigured, db } = await import('./config');
  if (!isFirebaseConfigured() || !db) {
    console.error('[Firebase Init] Firebase is not configured.');
    process.exit(1);
  }
  await trySignInAsAdmin();
  try {
    console.log('[Firebase Init] Document counts (free aggregation query):');
    for (const name of COLLECTIONS) {
      try {
        const snap = await getCountFromServer(collection(db, name));
        console.log(`  ${name.padEnd(15)} ${snap.data().count}`);
      } catch (colErr: any) {
        if (name === 'userRoles' && colErr?.code === 'permission-denied') {
          console.log(`  ${name.padEnd(15)} (run npm run setup:auth & deploy:rules)`);
        } else {
          throw colErr;
        }
      }
    }
    process.exit(0);
  } catch (err) {
    console.error('[Firebase Init] Verification failed (run npm run setup:auth before deploying strict rules):', err);
    process.exit(1);
  }
}

async function setupAuth() {
  const { isFirebaseConfigured, db, auth } = await import('./config');
  const { bedEmail, deviceEmail, toFirebaseBedPassword } = await import('../services/authService');
  if (!isFirebaseConfigured() || !db || !auth) {
    console.error('[Firebase Auth] Firebase is not configured.');
    process.exit(1);
  }
  if (!DEVICE_PASSWORD || DEVICE_PASSWORD.length < 6) {
    console.error('[Firebase Auth] Set HOSPITAL_DEVICE_PASSWORD (>= 6 chars) in .env.local before running setup:auth.');
    process.exit(1);
  }

  try {
    console.log('[Firebase Auth] Provisioning production accounts and userRoles mappings...');

    const adminUid = await ensureUserCredential(ADMIN_EMAIL, ADMIN_PASSWORD);
    const clinicalUid = await ensureUserCredential(CLINICAL_EMAIL, CLINICAL_PASSWORD);
    const espEmail = deviceEmail('BED01');
    const espUid = await ensureUserCredential(espEmail, DEVICE_PASSWORD);

    // Sign in primary client as admin so subsequent userRoles writes succeed even under strict rules
    try {
      await signInWithEmailAndPassword(auth, ADMIN_EMAIL, ADMIN_PASSWORD);
    } catch {
      // Fallback: when rules are still open, unauthenticated bootstrap writes userRoles/{adminUid} first
    }

    const writeRole = (uid: string, payload: Record<string, unknown>) =>
      setDoc(doc(db, 'userRoles', uid), { ...payload, updatedAt: serverTimestamp() }, { merge: true });

    await writeRole(adminUid, { role: 'admin', email: ADMIN_EMAIL });
    console.log(`  [OK] Admin    ${ADMIN_EMAIL} -> uid=${adminUid}`);

    // Re-authenticate primary client as admin if bootstrap write succeeded after initial failure
    if (!auth.currentUser) {
      await signInWithEmailAndPassword(auth, ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    await writeRole(clinicalUid, { role: 'clinical', email: CLINICAL_EMAIL });
    console.log(`  [OK] Clinical ${CLINICAL_EMAIL} -> uid=${clinicalUid}`);

    await writeRole(espUid, { role: 'device', nodeId: 'BED01', bedId: '1', email: espEmail });
    console.log(`  [OK] Device   ${espEmail} -> uid=${espUid} (BED01)`);

    // Map any active patients' custom family PINs if readable, else default '1234'
    const pinByBed: Record<string, string> = {};
    try {
      const patientSnap = await getDocs(collection(db, 'patients'));
      patientSnap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        if (typeof data.bedId === 'string' && typeof data.familyPin === 'string' && data.familyPin.trim()) {
          pinByBed[data.bedId] = data.familyPin.trim();
        }
      });
    } catch {
      // Ignore if collection unreadable
    }

    for (const bed of initialBeds) {
      const email = bedEmail(bed.id);
      const pass = toFirebaseBedPassword(pinByBed[bed.id] || '1234');
      try {
        const uid = await ensureUserCredential(email, pass);
        await writeRole(uid, { role: 'family', bedId: bed.id, email });
        console.log(`  [OK] Family   ${email.padEnd(46)} (BED ${bed.id.padStart(2, '0')})`);
      } catch (bedErr: any) {
        console.warn(`  [WARN] ${email}: ${bedErr?.code || bedErr?.message}`);
      }
    }

    await signOut(auth);
    console.log('[Firebase Auth] Setup complete! You can now run: firebase deploy --only firestore');
    process.exit(0);
  } catch (err: any) {
    console.error('[Firebase Auth] Setup failed:', err?.code || err?.message || err);
    if (String(err?.code).includes('operation-not-allowed') || String(err?.code).includes('configuration-not-found')) {
      console.error('  -> Enable Email/Password provider in Firebase Console -> Authentication -> Sign-in method.');
    }
    process.exit(1);
  }
}

async function cleanDatabase() {
  const { isFirebaseConfigured, db, auth } = await import('./config');
  if (!isFirebaseConfigured() || !db || !auth) {
    console.error('[Firebase Clean] Firebase is not configured.');
    process.exit(1);
  }

  await trySignInAsAdmin();

  try {
    console.log(`[Firebase Clean] Scanning Firestore clutter (${confirm ? 'LIVE DELETE MODE' : 'DRY RUN - pass --confirm to delete'})...`);

    const readingsSnap = await getDocsFromServer(collection(db, 'sensorReadings'));
    const sortedReadings = readingsSnap.docs
      .map((d) => ({
        doc: d,
        source: String((d.data() as any).source || ''),
        ts: (d.data() as any).timestamp?.toMillis?.() ?? Date.parse((d.data() as any).timestamp) ?? 0,
      }))
      .sort((a, b) => b.ts - a.ts);

    const realHardwareKept = new Set<string>();
    const staleReadings: DocumentReference[] = [];
    for (const r of sortedReadings) {
      if (r.source === 'esp32' && realHardwareKept.size < 30) {
        realHardwareKept.add(r.doc.id);
      } else {
        staleReadings.push(r.doc.ref);
      }
    }

    const alertsSnap = await getDocsFromServer(collection(db, 'alerts'));
    const handledOrOldAlerts: DocumentReference[] = [];
    const unhandledSorted = alertsSnap.docs
      .filter((d) => (d.data() as any).handled !== true)
      .sort((a, b) => ((b.data() as any).createdAt ?? 0) - ((a.data() as any).createdAt ?? 0));
    const keepAlertIds = new Set(unhandledSorted.slice(0, 10).map((d) => d.id));
    alertsSnap.docs.forEach((d) => {
      if (!keepAlertIds.has(d.id)) handledOrOldAlerts.push(d.ref);
    });

    const staffSnap = await getDocsFromServer(collection(db, 'staff'));
    const staffSorted = staffSnap.docs.sort((a, b) => {
      const am = (a.data() as any).createdAt?.toMillis?.() ?? (a.data() as any).createdAt ?? 0;
      const bm = (b.data() as any).createdAt?.toMillis?.() ?? (b.data() as any).createdAt ?? 0;
      return bm - am;
    });
    const excessStaffLogs = staffSorted.slice(20).map((d) => d.ref);

    console.log(`  sensorReadings : ${readingsSnap.size} total -> ${staleReadings.length} simulator/excess to remove (${realHardwareKept.size} newest ESP32 kept)`);
    console.log(`  alerts         : ${alertsSnap.size} total -> ${handledOrOldAlerts.length} handled/stale to remove (${keepAlertIds.size} latest active kept)`);
    console.log(`  staff          : ${staffSnap.size} total -> ${excessStaffLogs.length} old logs to remove (20 newest kept)`);

    if (!confirm) {
      console.log('\n[Firebase Clean] Dry run complete. No documents were modified.');
      console.log('To actually clean these documents, run: npm run clean:firestore -- --confirm');
      process.exit(0);
    }

    const delReadings = await commitDeletes(staleReadings);
    const delAlerts = await commitDeletes(handledOrOldAlerts);
    const delStaff = await commitDeletes(excessStaffLogs);
    console.log(`[Firebase Clean] Deleted ${delReadings} sensorReadings, ${delAlerts} alerts, ${delStaff} staff logs.`);
    process.exit(0);
  } catch (err) {
    console.error('[Firebase Clean] Cleanup failed:', err);
    process.exit(1);
  }
}

async function seed() {
  const { isFirebaseConfigured, db } = await import('./config');
  if (!isFirebaseConfigured() || !db) {
    console.error('[Firebase Init] Firebase is not configured.');
    process.exit(1);
  }
  await trySignInAsAdmin();
  try {
    const base = Date.now();
    const stamp = new Date(base).toISOString();
    const at = (offsetMs = 0) => Timestamp.fromMillis(base - offsetMs);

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
    console.log('[Firebase Init] telemetry and sensorReadings are filled by hardware devices.');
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
} else if (args.includes('--setup-auth')) {
  setupAuth();
} else if (args.includes('--clean')) {
  cleanDatabase();
} else {
  console.log('Usage: tsx src/firebase/init.ts [--verify | --setup-auth | --clean [--confirm] | --seed [--force]]');
  process.exit(0);
}
