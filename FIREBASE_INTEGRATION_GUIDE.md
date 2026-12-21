# Firebase Backend Integration Guide

## Complete Integration Overview

This guide covers the complete Firebase backend integration for HospitalOS, including setup, usage, best practices, and troubleshooting.

---

## 1. Quick Start

### 1.1 Environment Setup

Create `.env.local` file in project root:

```env
# Firebase Configuration
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=hospital-os.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=hospital-os-prod
VITE_FIREBASE_STORAGE_BUCKET=hospital-os-prod.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc123...
```

### 1.2 Initial Setup

```bash
# Install dependencies
npm install

# Seed database with initial data
npm run seed:firestore

# Deploy Firestore indexes
firebase deploy --only firestore:indexes
```

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     React Components (UI)                    │
│                  (No changes to existing UI)                 │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────┴──────────────────────────────────────┐
│                 Custom React Hooks (Loading)                 │
│  usePatientData | useAlertsData | useSensorData | etc.       │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────┴──────────────────────────────────────┐
│              FirebaseDataProvider Context                    │
│    (Guarded writes, error handling, no-op on offline)      │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────┴──────────────────────────────────────┐
│                  Firestore Services                          │
│  patientService | alertService | sensorReadingService, etc. │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────┴──────────────────────────────────────┐
│          Firestore SDK + Utilities                          │
│  errors | validation | batch | seedData                    │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────┴──────────────────────────────────────┐
│                  Google Cloud Firestore                      │
│     (6 collections: patients, sensorReadings, alerts, etc)   │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. New Utilities

### 3.1 Error Handling (`src/firebase/errors.ts`)

```typescript
import { classifyFirebaseError, logFirebaseError, withRetry } from '@/firebase/errors';

// Classify Firebase errors
try {
  await someFirebaseOperation();
} catch (err) {
  const context = classifyFirebaseError(err);
  console.log(context.code); // 'PERMISSION_DENIED', 'TIMEOUT', etc.
  console.log(context.isRetryable); // true or false
}

// Automatic retry with exponential backoff
const result = await withRetry(
  () => patientService.getPatient('p1'),
  'get_patient',
  { maxRetries: 3, initialDelayMs: 100 }
);

// View error logs
getErrorLogs(); // Returns last 100 errors
clearErrorLogs();
```

### 3.2 Data Validation (`src/firebase/validation.ts`)

```typescript
import {
  validatePatientDoc,
  validateSensorReadingDoc,
  getValidationReport,
} from '@/firebase/validation';

// Validate before write
const patient = { ...somePatient };
const result = validatePatientDoc(patient);

if (result.isValid) {
  await patientService.upsertPatient(patient);
} else {
  console.error(getValidationReport(result));
}

// Batch validation
const { passed, failed } = validateBatch(
  manyPatients,
  validatePatientDoc
);
console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
```

### 3.3 Batch Operations (`src/services/batchService.ts`)

```typescript
import { executeBatch, batchUpdateDocs } from '@/services/batchService';

// Update multiple patients atomically
const result = await batchUpdateDocs('patients', [
  { doc: 'p1', data: { notes: 'Updated' } },
  { doc: 'p2', data: { notes: 'Updated' } },
]);

if (result.success) {
  console.log(`Updated ${result.operationsCount} documents`);
}

// Atomic field values
import { FirestoreFieldValues } from '@/services/batchService';

await updateDoc(patientRef, {
  vitals: newVitals,
  updatedAt: FirestoreFieldValues.serverTimestamp(),
  alerts: FirestoreFieldValues.arrayUnion(['NEW_ALERT']),
  notes: FirestoreFieldValues.delete(), // Remove field
});
```

### 3.4 Loading State Hooks (`src/hooks/usePatientData.ts`, etc.)

```typescript
import { usePatientDataRealtime } from '@/hooks/usePatientData';
import { useAlertsDataRealtime } from '@/hooks/useAlertsData';
import { useSensorDataRealtime } from '@/hooks/useSensorData';

function MyComponent() {
  // Real-time patient data with loading/error states
  const { patients, isLoading, isError, error, lastUpdated, refresh } = 
    usePatientDataRealtime();

  // Real-time active alerts
  const { alerts, unhandledCount, isLoading: alertsLoading } = 
    useAlertsDataRealtime(activeOnly = true);

  // Sensor readings for specific bed
  const { readings, isLoading: sensorLoading } = 
    useSensorDataRealtime('1', count = 20);

  if (isLoading) return <div>Loading patients...</div>;
  if (isError) return <div>Error: {error}</div>;

  return (
    <div>
      <button onClick={refresh}>Refresh</button>
      <p>Last updated: {lastUpdated?.toLocaleTimeString()}</p>
      {patients.map(p => <PatientCard key={p.id} patient={p} />)}
    </div>
  );
}
```

### 3.5 Connection Monitoring (`src/hooks/useFirebaseStatus.ts`)

```typescript
import { useFirebaseStatus } from '@/hooks/useFirebaseStatus';

function ConnectionStatus() {
  const { 
    status,           // 'unconfigured' | 'connecting' | 'connected' | 'error'
    isConnected,      // boolean
    isConfigured,     // boolean
    latencyMs,        // number (measured)
    lastCheckedAt,    // Date | null
    error,            // string | null
    browserOnline,    // boolean
    firestoreReachable // boolean
  } = useFirebaseStatus();

  return (
    <div className={`status-${status}`}>
      <span>Firestore: {isConnected ? '✓' : '✗'}</span>
      <span>Latency: {latencyMs}ms</span>
      {error && <span className="error">{error}</span>}
    </div>
  );
}
```

### 3.6 Seed Data (`src/firebase/seedData.ts`)

```typescript
import { seedAllCollections, validateSeedData } from '@/firebase/seedData';

// Validate seed data
const { isValid, errors } = validateSeedData();
if (!isValid) {
  console.error('Seed validation failed:', errors);
}

// Seed all collections
await seedAllCollections({
  dryRun: false,      // Set to true to preview without writing
  verbose: true,      // Log progress
});

// Seed with custom data
import { SEED_PATIENTS, SEED_DEVICES } from '@/firebase/seedData';

const customPatients = [
  ...SEED_PATIENTS,
  { id: 'p99', name: 'Custom Patient', ...otherFields }
];

await seedPatients(customPatients);
```

---

## 4. Usage Examples

### 4.1 Reading Patient Data

```typescript
// One-time read
import { getPatient, getAllPatients } from '@/services/patientService';

const patient = await getPatient('p1');
const allPatients = await getAllPatients();

// Real-time subscription
import { subscribePatients } from '@/services/patientService';

const unsubscribe = subscribePatients(
  (patients) => {
    console.log('Patients updated:', patients);
    setState(patients);
  },
  (err) => {
    console.error('Subscription error:', err);
  }
);

// Cleanup
unsubscribe();
```

### 4.2 Writing Patient Data

```typescript
import { upsertPatient } from '@/services/patientService';

const patient: Patient = {
  id: 'p123',
  name: 'John Doe',
  bedId: '5',
  // ... other fields
};

// Upsert (create or update)
await upsertPatient(patient);

// Update only specific fields
import { updatePatientNotes } from '@/services/patientService';
await updatePatientNotes('p123', 'New clinical notes...');
```

### 4.3 Creating Alerts

```typescript
import { createAlert } from '@/services/alertService';

const alert = await createAlert(
  {
    type: 'VITAL',
    title: 'High Heart Rate',
    description: 'HR exceeded 120 BPM',
    bedId: '1',
    handled: false,
  },
  'THRESHOLD' // source
);
```

### 4.4 Recording Staff Activity

```typescript
import { addStaffLog } from '@/services/staffService';

await addStaffLog(
  {
    staffName: 'Dr. Sharma',
    activityType: 'Patient Consultation',
    location: 'Bed 5',
    status: 'COMPLETED',
  },
  { rfidTag: 'CARD001', bedId: '5' }
);
```

### 4.5 Recording Medicine Administration

```typescript
import { createMedicineLog, administerMedicine } from '@/services/medicineService';

// Log a pending medicine
const logId = await createMedicineLog(patient, medication);

// Mark as administered
await administerMedicine(logId, 'Nurse Priya', true);
```

---

## 5. Error Handling Patterns

### 5.1 Try-Catch with Classification

```typescript
import { classifyFirebaseError, logFirebaseError } from '@/firebase/errors';

try {
  await patientService.upsertPatient(patient);
} catch (err) {
  const context = classifyFirebaseError(err);
  logFirebaseError(context, err instanceof Error ? err : undefined);

  // Handle based on error type
  switch (context.code) {
    case 'PERMISSION_DENIED':
      showNotification('You do not have permission to update this patient');
      break;
    case 'UNAVAILABLE':
      showNotification('Firebase is temporarily unavailable. Changes will sync when online.');
      break;
    case 'RESOURCE_EXHAUSTED':
      showNotification('Too many requests. Please try again in a few moments.');
      break;
    default:
      showNotification(`Error: ${context.message}`);
  }
}
```

### 5.2 Retry with Fallback

```typescript
import { withRetry, withFallback } from '@/firebase/errors';

// Retry with timeout
const patients = await withRetry(
  () => getAllPatients(),
  'get_all_patients',
  { maxRetries: 3, initialDelayMs: 100, maxDelayMs: 5000 }
);

// Use fallback on repeated failures
const patients = await withFallback(
  () => getAllPatients(),
  [] // fallback empty array
);
```

---

## 6. Performance Best Practices

### 6.1 Query Optimization

```typescript
// ❌ Bad: Fetches all patients every time
const allPatients = await getAllPatients();
const activeBeds = allPatients.filter(p => p.bedId !== null);

// ✅ Good: Use real-time subscription
usePatientDataRealtime(); // Auto-updates on any change

// ❌ Bad: Multiple queries in loop
for (const patient of patients) {
  const readings = await getSensorReadings(patient.bedId);
  // ...
}

// ✅ Good: Single query with where clause
const readings = await getSensorReadings('1', 20);
```

### 6.2 Batch Operations

```typescript
// ❌ Bad: 100 individual writes (cost: 100 writes)
for (const patient of patients) {
  await upsertPatient(patient);
}

// ✅ Good: Batch write (cost: 100 writes, but faster)
import { batchCreateDocs } from '@/services/batchService';

const documents = patients.map(p => ({
  doc: p.id,
  data: p,
}));
await batchCreateDocs('patients', documents);
```

### 6.3 Subscription Management

```typescript
// ✅ Good: Cleanup subscriptions in useEffect
useEffect(() => {
  const unsubscribe = subscribePatients(
    (patients) => setState(patients),
    (err) => setError(err)
  );

  return () => unsubscribe(); // Cleanup
}, []);
```

---

## 7. Troubleshooting

### 7.1 Firebase Not Configured

**Problem**: `Error: [HospitalOS] Firestore is not initialized`

**Solution**: Check environment variables in `.env.local`:
```bash
echo $VITE_FIREBASE_PROJECT_ID
```

All Firebase env vars must be set.

### 7.2 Permission Denied Errors

**Problem**: `PERMISSION_DENIED: Missing or insufficient permissions`

**Solution**: 
1. Check Firestore security rules (Firebase Console)
2. Ensure user is authenticated (if rules require it)
3. Verify rules allow the operation

### 7.3 Quota Exceeded

**Problem**: `RESOURCE_EXHAUSTED: Quota exceeded`

**Solution**:
1. Check billing is enabled
2. Review usage in Firebase Console
3. Optimize queries to reduce operations
4. Use batch operations

### 7.4 Slow Queries

**Problem**: Queries taking >1 second

**Solution**:
1. Check composite indexes are built (Firebase Console → Indexes)
2. Reduce `limit()` in queries
3. Use pagination for large datasets
4. Enable real-time subscriptions instead of polling

### 7.5 Data Not Updating

**Problem**: UI not reflecting Firestore changes

**Solution**:
1. Ensure using real-time subscriptions (not polling)
2. Check browser console for errors
3. Verify `isConnected` status in useFirebaseStatus
4. Check data validation isn't rejecting updates

---

## 8. Deployment Checklist

Before deploying to production:

- [ ] All environment variables set correctly
- [ ] Firebase security rules reviewed and deployed
- [ ] Firestore indexes created (see FIRESTORE_INDEXES.md)
- [ ] Seed data validated and initialized
- [ ] Error handling working
- [ ] Loading states displaying correctly
- [ ] Connection monitoring functional
- [ ] Batch operations tested
- [ ] Real-time subscriptions tested
- [ ] Offline fallbacks working
- [ ] Monitoring dashboards set up
- [ ] Backup strategy verified
- [ ] Load test completed (>1000 concurrent users)

---

## 9. Resources

- [FIRESTORE_SCHEMA.md](./FIRESTORE_SCHEMA.md) - Complete schema documentation
- [FIRESTORE_INDEXES.md](./FIRESTORE_INDEXES.md) - Index configuration
- [Firebase Documentation](https://firebase.google.com/docs)
- [Firestore Best Practices](https://firebase.google.com/docs/firestore/best-practices)

---

*Last Updated: 2026-06-22*
*Status: Production Ready*
