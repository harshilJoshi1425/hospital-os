# Firestore Index Configuration & Optimization Guide

## Index Setup Instructions

### Option 1: Automatic Index Creation (Recommended)

Firestore automatically suggests creating indexes when you run queries. Click the link in the console to create them automatically.

### Option 2: Manual Index Creation via Firebase Console

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Select your HospitalOS project
3. Navigate to Firestore Database → Indexes
4. Click "Create Index"

---

## Index Configuration JSON

Save this as `firestore.indexes.json` in your project root:

```json
{
  "indexes": [
    {
      "collectionGroup": "patients",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "updatedAt",
          "order": "DESCENDING"
        }
      ]
    },
    {
      "collectionGroup": "patients",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "bedId",
          "order": "ASCENDING"
        }
      ]
    },
    {
      "collectionGroup": "patients",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "bedId",
          "order": "ASCENDING"
        },
        {
          "fieldPath": "updatedAt",
          "order": "DESCENDING"
        }
      ]
    },
    {
      "collectionGroup": "sensorReadings",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "bedId",
          "order": "ASCENDING"
        },
        {
          "fieldPath": "timestamp",
          "order": "DESCENDING"
        }
      ]
    },
    {
      "collectionGroup": "sensorReadings",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "patientId",
          "order": "ASCENDING"
        },
        {
          "fieldPath": "timestamp",
          "order": "DESCENDING"
        }
      ]
    },
    {
      "collectionGroup": "sensorReadings",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "timestamp",
          "order": "DESCENDING"
        }
      ]
    },
    {
      "collectionGroup": "alerts",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "handled",
          "order": "ASCENDING"
        },
        {
          "fieldPath": "createdAt",
          "order": "DESCENDING"
        }
      ]
    },
    {
      "collectionGroup": "alerts",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "bedId",
          "order": "ASCENDING"
        }
      ]
    },
    {
      "collectionGroup": "alerts",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "type",
          "order": "ASCENDING"
        },
        {
          "fieldPath": "createdAt",
          "order": "DESCENDING"
        }
      ]
    },
    {
      "collectionGroup": "staff",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "staffName",
          "order": "ASCENDING"
        },
        {
          "fieldPath": "createdAt",
          "order": "DESCENDING"
        }
      ]
    },
    {
      "collectionGroup": "staff",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "bedId",
          "order": "ASCENDING"
        },
        {
          "fieldPath": "createdAt",
          "order": "DESCENDING"
        }
      ]
    },
    {
      "collectionGroup": "staff",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "createdAt",
          "order": "DESCENDING"
        }
      ]
    },
    {
      "collectionGroup": "medicineLogs",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "patientId",
          "order": "ASCENDING"
        },
        {
          "fieldPath": "createdAt",
          "order": "DESCENDING"
        }
      ]
    },
    {
      "collectionGroup": "medicineLogs",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "status",
          "order": "ASCENDING"
        },
        {
          "fieldPath": "createdAt",
          "order": "ASCENDING"
        }
      ]
    },
    {
      "collectionGroup": "medicineLogs",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "bedId",
          "order": "ASCENDING"
        }
      ]
    },
    {
      "collectionGroup": "devices",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "status",
          "order": "ASCENDING"
        }
      ]
    },
    {
      "collectionGroup": "devices",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "lastSeen",
          "order": "DESCENDING"
        }
      ]
    },
    {
      "collectionGroup": "devices",
      "queryScope": "Collection",
      "fields": [
        {
          "fieldPath": "status",
          "order": "ASCENDING"
        },
        {
          "fieldPath": "lastSeen",
          "order": "DESCENDING"
        }
      ]
    }
  ],
  "fieldOverrides": []
}
```

---

## Deploy Indexes

### Using Firebase CLI

```bash
# Install Firebase CLI (if not already installed)
npm install -g firebase-tools

# Login to Firebase
firebase login

# Deploy indexes
firebase deploy --only firestore:indexes
```

### Manual Deployment

1. Go to Firebase Console
2. Navigate to Firestore Database → Indexes tab
3. Click each index in the JSON above and create manually

---

## Query Performance Tuning

### 1. Denormalization Strategy

For frequently accessed composite data, denormalize instead of joining:

```typescript
// ❌ Avoid: N+1 queries
const patient = await getPatient(patientId);
const readings = await getSensorReadings(patient.bedId);
const staff = await getStaffLogsByBed(patient.bedId);

// ✅ Better: Embed frequently accessed data
const patient = await getPatient(patientId);
// Patient already has latest vitals, medications embedded
```

### 2. Pagination

For large result sets, use cursor-based pagination:

```typescript
const RESULTS_PER_PAGE = 20;

const q = query(
  collection(db, 'sensorReadings'),
  where('bedId', '==', '1'),
  orderBy('timestamp', 'desc'),
  limit(RESULTS_PER_PAGE + 1)
);

const results = await getDocs(q);
const pageItems = results.docs.slice(0, RESULTS_PER_PAGE);
const hasMore = results.docs.length > RESULTS_PER_PAGE;
const nextCursor = pageItems[pageItems.length - 1];
```

### 3. Real-time Subscriptions

Prefer real-time subscriptions over polling:

```typescript
// ❌ Inefficient polling
setInterval(async () => {
  const patients = await getAllPatients();
  setState(patients);
}, 5000);

// ✅ Efficient real-time subscription
const unsubscribe = onSnapshot(
  collection(db, 'patients'),
  (snap) => {
    const patients = snap.docs.map(d => d.data());
    setState(patients);
  }
);
```

### 4. Batch Operations

For bulk writes, use batch operations:

```typescript
// ❌ Inefficient: Multiple individual writes
for (const patient of patients) {
  await setDoc(doc(db, 'patients', patient.id), patient);
}

// ✅ Efficient: Batch write
const batch = writeBatch(db);
patients.forEach(patient => {
  batch.set(doc(db, 'patients', patient.id), patient);
});
await batch.commit();
```

---

## Firestore Pricing Optimization

### Cost Breakdown (per operation)

| Operation | Cost per 100,000 |
|-----------|-----------------|
| Read | $0.06 |
| Write | $0.18 |
| Delete | $0.02 |
| Storage | $0.18/GB/month |

### Optimization Strategies

1. **Reduce Write Operations**
   - Use batch writes (counts as 1 write per doc, not N)
   - Cache local changes before syncing
   - Debounce frequent updates

2. **Reduce Read Operations**
   - Use real-time subscriptions instead of polling
   - Cache query results locally
   - Paginate large datasets

3. **Optimize Storage**
   - Archive old sensor readings to Cloud Storage
   - Compress data before storage
   - Use TTL (Time-To-Live) for automatic cleanup

---

## Production Deployment Checklist

- [ ] All indexes created and building
- [ ] Security rules deployed and tested
- [ ] Data validation implemented
- [ ] Error handling configured
- [ ] Monitoring dashboards set up
- [ ] Backup strategy in place
- [ ] Load testing completed
- [ ] Disaster recovery tested
- [ ] Compliance audit passed

---

## Monitoring & Alerts

### Firebase Monitoring Setup

```bash
# Create monitoring dashboard
gcloud monitoring dashboards create --config-from-file=dashboard.yaml
```

### Key Metrics to Monitor

1. **Query Performance**
   - Query latency (p50, p95, p99)
   - Documents scanned per query
   - Index utilization

2. **Write Performance**
   - Write latency
   - Batch operation success rate
   - Conflicts on concurrent updates

3. **Cost**
   - Daily read/write counts
   - Storage growth rate
   - Projected monthly cost

---

For more information, see [FIRESTORE_SCHEMA.md](./FIRESTORE_SCHEMA.md)
