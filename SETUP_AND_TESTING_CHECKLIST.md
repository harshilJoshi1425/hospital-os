# Firebase Integration Setup & Testing Checklist

## 1. FIREBASE PROJECT SETUP

### 1.1 Create Firebase Project
- [ ] Go to https://console.firebase.google.com
- [ ] Click "Create a new project"
- [ ] Project name: `hospital-os-prod`
- [ ] Disable "Enable Google Analytics" (optional)
- [ ] Click "Create project"
- [ ] Wait for project to initialize (~2 minutes)

### 1.2 Enable Firestore Database
- [ ] In Firebase Console, click "Firestore Database" (left sidebar)
- [ ] Click "Create database"
- [ ] Select region: `us-central1` (or closest to your location)
- [ ] Select "Start in production mode"
- [ ] Click "Create"
- [ ] Database is now created (may take ~1 minute)

### 1.3 Create Web App
- [ ] In Firebase Console, go to Project Overview (home icon)
- [ ] Click "Add app"
- [ ] Select "Web" platform
- [ ] App nickname: `hospital-os-app`
- [ ] Check "Also set up Firebase Hosting for this app" (optional)
- [ ] Click "Register app"
- [ ] Copy the `firebaseConfig` object
- [ ] Click "Continue to console"

### 1.4 Save Firebase Configuration
- [ ] In project root, copy `.env.example` to `.env.local`:
  ```bash
  cp .env.example .env.local
  ```
- [ ] Open `.env.local` in editor
- [ ] From Firebase Console, get these values:
  - Go to Settings (gear icon) → Project Settings → General tab
  - Under "Your apps" section, find your web app
  - Click the `</>` icon to see config
- [ ] Fill in .env.local with:
  ```
  VITE_FIREBASE_API_KEY=YOUR_VALUE
  VITE_FIREBASE_AUTH_DOMAIN=YOUR_VALUE
  VITE_FIREBASE_PROJECT_ID=YOUR_VALUE
  VITE_FIREBASE_STORAGE_BUCKET=YOUR_VALUE
  VITE_FIREBASE_MESSAGING_SENDER_ID=YOUR_VALUE
  VITE_FIREBASE_APP_ID=YOUR_VALUE
  ```
- [ ] Save .env.local
- [ ] Verify .env.local is in .gitignore

---

## 2. FIRESTORE SECURITY & INDEXES SETUP

### 2.1 Deploy Security Rules
- [ ] In Firebase Console, go to Firestore Database
- [ ] Click "Rules" tab
- [ ] Replace rules with content from [FIRESTORE_SCHEMA.md](./FIRESTORE_SCHEMA.md) section 3.1
- [ ] Click "Publish"
- [ ] Wait for rules to deploy (~30 seconds)

### 2.2 Create Firestore Indexes
**Option A: Using Firebase CLI (Recommended)**
- [ ] Install Firebase CLI if not already installed:
  ```bash
  npm install -g firebase-tools
  ```
- [ ] Authenticate with Firebase:
  ```bash
  firebase login
  ```
- [ ] Deploy indexes:
  ```bash
  firebase deploy --only firestore:indexes
  ```
- [ ] Wait for indexes to build (can take 5-10 minutes for first time)

**Option B: Manual Creation in Console**
- [ ] In Firebase Console, go to Firestore Database
- [ ] Click "Indexes" tab
- [ ] For each index in [FIRESTORE_INDEXES.md](./FIRESTORE_INDEXES.md), click "Create Index"
- [ ] Add fields as specified
- [ ] Wait for each index to build

### 2.3 Verify Collections Exist
- [ ] In Firebase Console, go to Firestore Database
- [ ] Click "Data" tab
- [ ] You should see collection names (may be empty initially)

---

## 3. APPLICATION SETUP

### 3.1 Install Dependencies
```bash
npm install
```
- [ ] All dependencies installed successfully
- [ ] No errors in installation output

### 3.2 Verify Firebase Connection
```bash
npm run verify:firestore
```
Expected output:
```
✓ Firebase environment variables loaded
✓ Firestore is configured and accessible
✓ Firestore connection tests passed
```

If this fails:
- [ ] Check .env.local file exists in project root
- [ ] Check all environment variables are filled in
- [ ] Check Firebase project ID matches
- [ ] Check Firestore Database is enabled in Firebase Console

### 3.3 Seed Initial Data
```bash
npm run seed:firestore
```
Expected output:
```
✓ Firestore is configured and accessible
✓ Seeding 6 patients...
✓ Seeding 4 devices...
✓ Seeding alerts and staff logs...
✓ Database seeding completed successfully
```

If this fails:
- [ ] Check Firebase security rules are deployed
- [ ] Check Firestore Database has write permissions
- [ ] Check no "Quota exceeded" errors in Firebase Console

### 3.4 Verify Data Was Seeded
```bash
npm run verify:firestore
```
Expected output:
```
INTEGRATION REPORT
✓ patients: 6 documents
✓ sensorReadings: [sample readings]
✓ alerts: [sample alerts]
✓ staff: [sample staff logs]
✓ medicineLogs: [sample medicine logs]
✓ devices: 4 devices
```

---

## 4. APPLICATION STARTUP

### 4.1 Start Development Server
```bash
npm run dev
```
- [ ] Server starts on http://localhost:3000
- [ ] No "Firestore is not initialized" errors in console
- [ ] Console shows Firebase initialization messages

### 4.2 Verify Connection Status
- [ ] Check top-right corner for connection indicator
- [ ] Should show "Connected" with green indicator
- [ ] Should show latency (e.g., "18ms")

### 4.3 Verify Data Loading
- [ ] Dashboard page loads without errors
- [ ] Patient cards display with data from Firestore
- [ ] Bed status shows patient names and vitals
- [ ] Alerts section shows at least 1 alert
- [ ] Staff logs display with recent entries

---

## 5. REAL-TIME SYNCHRONIZATION TESTING

### 5.1 Test Patient Data Updates
- [ ] Navigate to a patient card
- [ ] In Firebase Console, manually update a patient's vitals
  - Go to Firestore Database → patients collection → click a patient doc
  - Edit vitals.heartRate to a new value
  - Save
- [ ] Verify UI updates within 2 seconds (no page refresh needed)
- [ ] Check console for subscription update messages

### 5.2 Test Alert Creation
- [ ] Go to Firebase Console → Firestore → alerts collection
- [ ] Click "Add document"
- [ ] Add test alert:
  ```
  type: VITAL
  title: Test Alert
  description: Testing real-time update
  handled: false
  createdAt: [current timestamp]
  ```
- [ ] Verify alert appears in UI Alerts section within 2 seconds

### 5.3 Test Alert Acknowledgment
- [ ] In UI, click "Acknowledge" on any alert
- [ ] In Firebase Console, verify alert.handled changed to true
- [ ] Verify alert is removed from active alerts list

### 5.4 Test Offline Mode
- [ ] In browser DevTools, go to Network tab
- [ ] Click the throttle dropdown, select "Offline"
- [ ] Try to update patient notes
- [ ] Verify graceful error message appears
- [ ] Go back online
- [ ] Verify data syncs when connection restored

---

## 6. CRUD OPERATIONS VERIFICATION

### 6.1 CREATE Operations
```typescript
// Test patient creation
await upsertPatient({
  id: 'p_test_001',
  name: 'Test Patient',
  // ... other fields
});
```
- [ ] New patient appears in Firestore
- [ ] Patient appears in UI instantly

### 6.2 READ Operations
```typescript
// Test patient read
const patient = await getPatient('p1');
expect(patient).toBeDefined();
expect(patient.name).toBe('Nikhil Deshmukh');
```
- [ ] Can read existing patient data
- [ ] Vitals data is complete
- [ ] Medications array populated

### 6.3 UPDATE Operations
```typescript
// Test patient update
await updatePatientNotes('p1', 'Updated notes');
```
- [ ] Notes update in Firestore
- [ ] UI reflects changes within 2 seconds
- [ ] Updated timestamp is set

### 6.4 DELETE Operations
```typescript
// Test patient discharge (soft delete)
await dischargePatient('p_test_001');
```
- [ ] Patient document is removed from Firestore
- [ ] Patient disappears from UI
- [ ] No errors in console

### CRUD Test Checklist
- [ ] CREATE: Patient creation works end-to-end
- [ ] READ: All collection queries return correct data
- [ ] UPDATE: Firestore → UI sync works
- [ ] UPDATE: UI → Firestore sync works
- [ ] DELETE: Discharge removes patient from system
- [ ] Batch operations work correctly
- [ ] Real-time subscriptions update instantly

---

## 7. ERROR HANDLING VERIFICATION

### 7.1 Firebase Offline Error
- [ ] In browser DevTools, set Offline mode
- [ ] Try to update patient
- [ ] Verify error message: "Firebase is temporarily unavailable"
- [ ] No unhandled exceptions in console
- [ ] Go back online and verify recovery

### 7.2 Permission Denied Error
- [ ] In Firebase Console, temporarily restrict write access
- [ ] Try to create a new patient
- [ ] Verify error message: "Permission denied"
- [ ] Restore security rules

### 7.3 Invalid Data Error
- [ ] Try to create patient with invalid vitals (e.g., SpO2 > 100)
- [ ] Verify validation error appears
- [ ] No data written to Firestore

### 7.4 Network Timeout Error
- [ ] Throttle network in DevTools (Very Slow 3G)
- [ ] Try to fetch all patients
- [ ] Verify appropriate loading indicator appears
- [ ] Verify automatic retry logic engages
- [ ] Restore normal network speed

---

## 8. PERFORMANCE TESTING

### 8.1 Query Performance
- [ ] Dashboard loads in < 3 seconds with 6 patients
- [ ] Sensor readings load in < 2 seconds
- [ ] No N+1 query problems (check Network tab in DevTools)

### 8.2 Real-Time Subscription Performance
- [ ] Memory usage remains stable over 10 minutes
- [ ] No "Warning: max listeners exceeded" errors
- [ ] Subscriptions automatically unsubscribe on unmount

### 8.3 Rendering Performance
- [ ] Updating a patient vital doesn't cause full app re-render
- [ ] React DevTools shows only affected components re-render
- [ ] No unnecessary re-renders in console logs

### 8.4 Network Performance
- [ ] Each subscription uses < 10KB/second
- [ ] Real-time updates arrive within 500ms
- [ ] No duplicate network requests

---

## 9. INTEGRATION VERIFICATION REPORT

### 9.1 Collection Population
- [ ] Patients: 6 documents with complete data
- [ ] Devices: 4 ESP32 nodes with status
- [ ] Alerts: Sample alerts present
- [ ] Staff: Staff logs recorded
- [ ] Medicine: Medicine logs recorded
- [ ] Sensor Readings: Sample readings present

### 9.2 Firebase Status
- [ ] Firebase SDK initialized
- [ ] Firestore connected and reachable
- [ ] Security rules deployed
- [ ] Indexes created and built
- [ ] No quota warnings in Firebase Console

### 9.3 Application Status
- [ ] No errors in browser console
- [ ] No errors in terminal output
- [ ] All data loads from Firestore (not hardcoded)
- [ ] Real-time updates working
- [ ] Connection indicator shows healthy status

### 9.4 CRUD Functionality
- [ ] ✓ CREATE: All collections support creation
- [ ] ✓ READ: All collections can be queried
- [ ] ✓ UPDATE: Patient updates reflect in real-time
- [ ] ✓ UPDATE: Alert acknowledgment works
- [ ] ✓ DELETE: Patient discharge works
- [ ] ✓ BATCH: Bulk operations work

### 9.5 Error Handling
- [ ] ✓ Offline errors handled gracefully
- [ ] ✓ Permission errors displayed
- [ ] ✓ Validation errors prevent invalid writes
- [ ] ✓ Network failures trigger automatic retry
- [ ] ✓ Timeouts managed with appropriate UX

---

## 10. DEPLOYMENT VERIFICATION

### 10.1 Pre-Production Checklist
- [ ] .env.local file NOT committed to git
- [ ] .gitignore includes .env.local
- [ ] All environment variables documented
- [ ] Security rules are in production mode
- [ ] Indexes fully built (no "building" status)
- [ ] Billing enabled on Firebase project
- [ ] Backup strategy documented

### 10.2 Staging Environment
- [ ] Deploy to staging with production Firebase project
- [ ] All tests pass in staging
- [ ] Monitor Firebase Console for quota usage
- [ ] Load test with 100+ concurrent users
- [ ] No performance degradation observed

### 10.3 Production Deployment
- [ ] All staging tests pass
- [ ] Database backed up
- [ ] Monitoring alerts configured
- [ ] Error tracking enabled (Sentry, etc.)
- [ ] Deployment successful
- [ ] Health check passes

---

## 11. TROUBLESHOOTING GUIDE

### Issue: "Firestore is not initialized"
**Root Causes:**
- Environment variables not set
- .env.local file not created
- Wrong values in .env.local

**Solution:**
```bash
# 1. Check .env.local exists
ls -la .env.local

# 2. Verify all values are filled in (not empty)
grep VITE_FIREBASE .env.local

# 3. Restart dev server
npm run dev
```

### Issue: "Permission denied" errors in Firebase Console
**Root Causes:**
- Security rules not deployed
- Incorrect security rules
- User not authenticated

**Solution:**
1. Go to Firestore Rules tab
2. Deploy rules from FIRESTORE_SCHEMA.md
3. Click "Publish"
4. Wait for deployment to complete

### Issue: "Quota exceeded" errors
**Root Causes:**
- Firestore database not linked to billing
- Too many concurrent users
- Inefficient queries

**Solution:**
1. In Firebase Console, enable billing
2. Review quota usage in Dashboard
3. Optimize queries (see FIRESTORE_SCHEMA.md)
4. Enable real-time subscriptions instead of polling

### Issue: "Collection not found" errors
**Root Causes:**
- Seed data not executed
- Collections deleted
- Wrong collection name

**Solution:**
```bash
npm run seed:firestore
npm run verify:firestore
```

### Issue: Real-time updates not showing
**Root Causes:**
- Subscription not active
- Component not using hook
- Firebase offline

**Solution:**
1. Check useFirestoreAppData hook is imported
2. Verify subscriptions in React DevTools
3. Check Firebase connection status indicator
4. Review browser console for subscription errors

---

## 12. ROLLBACK PROCEDURES

### If Firestore Data Is Corrupted
1. **Option A: Re-seed from backup**
   ```bash
   npm run clean:firestore
   npm run seed:firestore
   ```

2. **Option B: Point-in-time recovery**
   - In Firebase Console, use automated backups
   - Go to Datastore → Backups
   - Restore from latest healthy backup

3. **Option C: Manual recovery**
   - Export collections to JSON
   - Fix data manually
   - Re-import to Firestore

### If Security Rules Broken Production
1. Temporarily restore previous rules from version control
2. Test in staging first
3. Deploy corrected rules
4. Monitor Firebase Console for errors

---

## 13. NEXT STEPS

After completing all checklists:

1. **Monitor Production**
   - Set up monitoring dashboard in Firebase Console
   - Enable Cloud Logging
   - Configure alerts for quota thresholds

2. **Scale Application**
   - Review FIRESTORE_SCHEMA.md section 10 (Scaling)
   - Implement sharding if needed (>500 patients)
   - Consider read replicas for high traffic

3. **Optimize Performance**
   - Review slow queries in Firebase Console
   - Add composite indexes as suggested
   - Implement caching layer for static data

4. **Compliance & Audit**
   - Enable Firestore audit logs
   - Set up backup retention policy
   - Document data lifecycle

5. **Team Onboarding**
   - Share this checklist with team
   - Document environment setup
   - Create team Firebase project

---

## Quick Reference Commands

```bash
# Verify Firebase connection
npm run verify:firestore

# Seed database with initial data
npm run seed:firestore

# Clean all Firestore data (DESTRUCTIVE)
npm run clean:firestore

# Start development server
npm run dev

# Build for production
npm run build

# Type check
npm run lint

# Deploy to Firebase Hosting (if configured)
firebase deploy
```

---

**Last Updated**: 2026-06-22
**Status**: Production Ready
**Maintained By**: HospitalOS Development Team
