# Firebase Backend - Production Deployment Checklist

**Purpose**: Ensure HospitalOS Firebase backend is properly configured for production  
**Audience**: DevOps, System Admins, Platform Engineers  
**Estimated Time**: 60-90 minutes  
**Risk Level**: Medium (database configuration changes)  

---

## Phase 1: Pre-Deployment Review (10 min)

### Code Review
- [ ] All environment variables documented in .env.example
- [ ] No hardcoded credentials in source code
- [ ] No .env.local file committed to git
- [ ] .gitignore includes .env.local
- [ ] Firebase config follows OAuth 2.0 best practices

### Architecture Review
- [ ] Data models match FIRESTORE_SCHEMA.md
- [ ] Error handling implemented (errors.ts)
- [ ] Data validation in place (validation.ts)
- [ ] Batch operations for bulk writes (batchService.ts)
- [ ] Real-time subscriptions properly cleaned up

### Documentation Review
- [ ] FIRESTORE_SCHEMA.md reviewed for accuracy
- [ ] Security rules reviewed by security team
- [ ] Index strategy reviewed for performance
- [ ] Cost analysis reviewed and approved

---

## Phase 2: Firebase Project Setup (15 min)

### Create Production Project
- [ ] Go to https://console.firebase.google.com
- [ ] Create new project: "hospital-os-prod"
- [ ] Disable Google Analytics
- [ ] Wait for project to initialize
- [ ] Note Project ID: ________________

### Enable Required Services
- [ ] Enable Firestore Database
  - Region: us-central1 (or closest to users)
  - Mode: Production
- [ ] Enable Cloud Storage (for backups)
- [ ] Enable Cloud Logging
- [ ] Enable Cloud Monitoring

### Create Web App
- [ ] In Firebase Console, click "Add app"
- [ ] Select "Web" platform
- [ ] App nickname: "hospital-os-app"
- [ ] Copy firebase config
- [ ] Enable Firebase Hosting (optional)

### Note Credentials
```
API_KEY: ________________
AUTH_DOMAIN: ________________
PROJECT_ID: ________________
STORAGE_BUCKET: ________________
MESSAGING_SENDER_ID: ________________
APP_ID: ________________
```

---

## Phase 3: Security & Access Control (10 min)

### Enable Authentication (if needed)
- [ ] In Firebase Console, go to Authentication
- [ ] Choose sign-in method:
  - Option A: Anonymous (development/demo only)
  - Option B: Email/Password
  - Option C: Service account (backend)
- [ ] Test authentication flow

### Configure IAM Roles
- [ ] In Google Cloud Console, go to IAM
- [ ] Add team members with appropriate roles:
  - Project Admin: Project leads (full access)
  - Editor: Developers (create/edit resources)
  - Viewer: QA/Support (read-only)
  - Custom: See roles below

### Restrict API Access
- [ ] Restrict Firebase key to your app domain only
- [ ] Go to Google Cloud Console → APIs & Services
- [ ] Click API restrictions on your API key
- [ ] Add your app domain to allowlist

---

## Phase 4: Security Rules Deployment (10 min)

### Review Security Rules
- [ ] Read FIRESTORE_SCHEMA.md section 3.1
- [ ] Review all collection rules:
  - [ ] patients - Read: verified, Write: verified
  - [ ] alerts - Read: everyone, Write: backend only
  - [ ] staff - Read: verified, Write: verified
  - [ ] medicineLogs - Read: staff, Write: verified
  - [ ] devices - Read: everyone, Write: backend
  - [ ] sensorReadings - Read: everyone, Write: backend

### Deploy Rules
- [ ] In Firebase Console, go to Firestore → Rules
- [ ] Clear default rules
- [ ] Paste security rules from FIRESTORE_SCHEMA.md section 3.1
- [ ] Click "Publish"
- [ ] Wait for rules to deploy (30 seconds)
- [ ] Verify no errors in deployment log

### Test Rules
- [ ] Test read access from frontend
- [ ] Test write access (should fail without auth)
- [ ] Test collection-specific access

---

## Phase 5: Firestore Index Configuration (20 min)

### Review Indexes
- [ ] Read FIRESTORE_INDEXES.md
- [ ] Confirm 18 indexes match production needs

### Deploy Indexes (Option A: Firebase CLI)
```bash
# Install Firebase CLI
npm install -g firebase-tools

# Authenticate
firebase login

# Set project
firebase use --add
# Select: hospital-os-prod

# Deploy indexes
firebase deploy --only firestore:indexes
```
- [ ] CLI outputs: "indexes deployed successfully"
- [ ] Wait for indexes to build (5-10 min for first deployment)

### Deploy Indexes (Option B: Manual Console)
- [ ] In Firebase Console, go to Firestore → Indexes
- [ ] Create each index from FIRESTORE_INDEXES.md:
  - [ ] patients.updatedAt (Descending)
  - [ ] patients.bedId (Ascending)
  - [ ] alerts.createdAt (Descending)
  - [ ] alerts.handled (Ascending)
  - [ ] ... (see FIRESTORE_INDEXES.md for full list)
- [ ] Wait for each index to show "Enabled" status

### Verify Indexes
- [ ] All 18 indexes show "Enabled" status
- [ ] No indexes show "Building" status
- [ ] No errors in index logs

---

## Phase 6: Backup & Disaster Recovery Setup (15 min)

### Enable Automated Backups
- [ ] In Google Cloud Console, go to Datastore Backups
- [ ] Create backup policy:
  - [ ] Recurrence: Daily
  - [ ] Retention: 30 days
  - [ ] Time: 2 AM UTC (off-peak)
- [ ] Enable backup notifications

### Test Backup
- [ ] Trigger manual backup
- [ ] Wait for backup to complete
- [ ] Verify backup appears in backup list
- [ ] Note backup location: ________________

### Document Recovery Procedure
- [ ] Document restore process in runbook
- [ ] Test restore (in staging environment only)
- [ ] Confirm restore successfully recovers data
- [ ] Document RTO (Recovery Time Objective): 30 min
- [ ] Document RPO (Recovery Point Objective): 24 hours

---

## Phase 7: Monitoring & Alerting Setup (10 min)

### Enable Cloud Monitoring
- [ ] In Google Cloud Console, go to Monitoring
- [ ] Create dashboard "HospitalOS Firestore"
- [ ] Add metrics:
  - [ ] Firestore read operations (target: < 50M/month)
  - [ ] Firestore write operations (target: < 130M/month)
  - [ ] Firestore document count by collection
  - [ ] Firestore storage usage (target: < 10GB)

### Set Up Alerts
- [ ] Alert if writes exceed 150M/month
- [ ] Alert if storage exceeds 15GB
- [ ] Alert if quota exceeded
- [ ] Alert if errors exceed 1% of operations
- [ ] Email recipients: ________________, ________________

### Enable Error Tracking
- [ ] In Google Cloud Console, go to Error Reporting
- [ ] Configure to track Firestore errors
- [ ] Set threshold: 5+ errors in 5 minutes
- [ ] Alert channel: ________________

---

## Phase 8: Environment Configuration (5 min)

### Production Secrets
- [ ] Store credentials in secure location:
  - [ ] GitHub Secrets (for CI/CD)
  - [ ] AWS Secrets Manager (if AWS deployed)
  - [ ] HashiCorp Vault (if using Vault)
  - [ ] Kubernetes Secrets (if Kubernetes deployed)
- [ ] Document secret rotation schedule (every 90 days)
- [ ] Document secret access procedures

### Production .env Configuration
- [ ] Create .env.production on deployment server
- [ ] Fill in VITE_FIREBASE_* variables
- [ ] Verify all 6 variables are set
- [ ] Ensure .env.production is NOT in version control
- [ ] Ensure deployment script loads .env.production

### SSL/TLS Configuration
- [ ] Verify all Firebase API calls use HTTPS
- [ ] Enable HTTP→HTTPS redirect on app server
- [ ] Update security headers in app
- [ ] Add HSTS header: `Strict-Transport-Security: max-age=31536000`

---

## Phase 9: Data Seeding & Initial Setup (10 min)

### Prepare Seed Data
- [ ] Review seedData.ts for sample data
- [ ] Confirm 6 sample patients are appropriate
- [ ] Confirm 4 sample devices are appropriate
- [ ] Review sample alerts and staff logs

### Seed Production Database
```bash
# Set environment to production
export NODE_ENV=production

# Load production credentials
source .env.production

# Run seed script
npm run seed:firestore
```
- [ ] Script completes without errors
- [ ] Confirms 6 patients seeded
- [ ] Confirms 4 devices seeded
- [ ] Confirms alerts and staff logs seeded

### Verify Seeded Data
```bash
npm run verify:firestore
```
- [ ] All collections show correct document counts
- [ ] Sample data displays correctly
- [ ] No validation errors reported

---

## Phase 10: Integration Testing (15 min)

### Connection Testing
- [ ] App starts: `npm run dev`
- [ ] Connection status shows "Connected"
- [ ] No "Firestore not initialized" errors
- [ ] Firebase console shows connection activity

### CRUD Testing
- [ ] CREATE: Add new patient → appears in Firestore
- [ ] READ: Load patients → all 6 appear in UI
- [ ] UPDATE: Edit patient vitals → Firestore updates
- [ ] DELETE: Discharge patient → removed from Firestore
- [ ] Batch: Create 5 patients → all appear

### Real-Time Testing
- [ ] Edit patient in Firebase Console
- [ ] UI updates automatically within 2 seconds
- [ ] No page refresh needed
- [ ] No errors in browser console

### Error Handling Testing
- [ ] Offline mode: Graceful error message appears
- [ ] Online again: Automatic recovery happens
- [ ] Invalid data: Validation error prevents write
- [ ] Quota exceeded: Appropriate error message
- [ ] Timeout: Retry logic engages

---

## Phase 11: Performance Validation (10 min)

### Load Testing
- [ ] Simulate 100+ concurrent users
- [ ] Monitor Firebase metrics during load test:
  - [ ] Read latency < 100ms
  - [ ] Write latency < 200ms
  - [ ] No quota exceeded errors
  - [ ] Memory stable on app servers

### Performance Benchmarks
- [ ] Dashboard loads in < 3 seconds
- [ ] Real-time updates < 500ms
- [ ] Queries complete < 100ms
- [ ] Memory usage < 100MB per app instance

### Optimization Actions
- [ ] Review slow queries in Firebase Console
- [ ] Add missing indexes if suggested
- [ ] Enable caching for static data if needed
- [ ] Consider read replicas for high-traffic regions

---

## Phase 12: Compliance & Audit Prep (10 min)

### Data Classification
- [ ] Classify data as PII (personally identifiable info)
- [ ] Classify data as PHI (protected health info - HIPAA)
- [ ] Document data retention policy: ________________

### Security Audit Trail
- [ ] Enable Cloud Audit Logs:
  - [ ] Admin Activity (automatic)
  - [ ] Data Access (log all reads/writes)
  - [ ] System Events (log infrastructure changes)
- [ ] Configure log retention: 90 days

### Compliance Documentation
- [ ] Document HIPAA compliance measures
- [ ] Document FDA 21 CFR Part 11 patterns
- [ ] Document data breach notification process
- [ ] Document incident response plan
- [ ] Create SOC 2 Type II readiness assessment

### Regular Audits
- [ ] Schedule monthly security audit
- [ ] Schedule quarterly penetration test
- [ ] Schedule annual compliance review
- [ ] Document audit results

---

## Phase 13: Deployment & Rollout (20 min)

### Pre-Production Testing
- [ ] Run full integration test suite
- [ ] Verify all monitoring dashboards working
- [ ] Confirm backup/restore tested
- [ ] Verify disaster recovery procedure documented

### Production Deployment
- [ ] Deploy application code to production
- [ ] Set environment variables
- [ ] Run database verification: `npm run verify:firestore`
- [ ] Monitor Firebase Console for errors
- [ ] Verify all collections accessible
- [ ] Confirm real-time subscriptions active

### Smoke Testing
- [ ] Test critical user journeys:
  - [ ] View patient list
  - [ ] Update patient vitals
  - [ ] Acknowledge alert
  - [ ] Discharge patient
  - [ ] View staff activity
  - [ ] View device status

### Rollout Strategy
- [ ] Option 1: Big bang (all users at once)
- [ ] Option 2: Staged rollout (10% → 50% → 100%)
- [ ] Option 3: Blue-green deployment
- [ ] Option 4: Canary deployment (5% users, monitor 24h)
- [ ] Selected rollout strategy: ________________
- [ ] Rollback plan if issues detected

---

## Phase 14: Production Operations Setup (10 min)

### On-Call Runbook
- [ ] Document on-call procedures
- [ ] List critical Firebase metrics to monitor
- [ ] Document common issues and resolution steps
- [ ] List escalation contacts:
  - [ ] Level 1 (Firebase issues): ________________
  - [ ] Level 2 (Data issues): ________________
  - [ ] Level 3 (Emergency): ________________

### Maintenance Windows
- [ ] Schedule monthly maintenance window
- [ ] Time: ________________ (off-peak hours)
- [ ] Planned activities: security patches, index optimization
- [ ] Communication: notify users 24 hours in advance

### Update Process
- [ ] Document dependency update process
- [ ] Test Firebase SDK updates in staging first
- [ ] Document rollback procedure
- [ ] Schedule quarterly dependency updates

---

## Phase 15: Post-Deployment Verification (15 min)

### Production Verification Checklist
- [ ] Dashboard accessible and responsive
- [ ] Patient data displays correctly
- [ ] Real-time updates working
- [ ] No errors in application logs
- [ ] No errors in Firebase console
- [ ] All monitoring dashboards showing green
- [ ] Backup completed successfully
- [ ] Email alerts working

### 24-Hour Observation Period
- [ ] Monitor error logs continuously
- [ ] Check database quota usage hourly
- [ ] Review database latency metrics
- [ ] Verify no unexpected errors
- [ ] Confirm backups running on schedule

### Weekly Verification (First Month)
- [ ] [ ] Week 1: Monitor performance metrics
- [ ] [ ] Week 2: Review user feedback
- [ ] [ ] Week 3: Analyze error trends
- [ ] [ ] Week 4: Full system health review

---

## Phase 16: Documentation Handoff (10 min)

### Create Operational Documentation
- [ ] Copy SETUP_AND_TESTING_CHECKLIST.md to operations wiki
- [ ] Copy FIREBASE_INTEGRATION_GUIDE.md to documentation site
- [ ] Create runbook with:
  - [ ] Common issues and solutions
  - [ ] Emergency procedures
  - [ ] Escalation contacts
  - [ ] Backup/restore procedures

### Team Training
- [ ] Train DevOps team on Firebase management
- [ ] Train support team on common issues
- [ ] Train developers on integration patterns
- [ ] Schedule monthly knowledge-sharing session

### Documentation Sign-Off
- [ ] [ ] Documentation reviewed by DevOps lead
- [ ] [ ] Documentation reviewed by Security team
- [ ] [ ] Documentation approved by Operations manager
- [ ] [ ] Operations team confirms readiness

---

## Final Checklist Before Go-Live

### Critical Items
- [ ] Firebase project fully configured
- [ ] Security rules deployed and tested
- [ ] All indexes created and enabled
- [ ] Backups automated and tested
- [ ] Monitoring and alerts configured
- [ ] On-call procedures documented
- [ ] Disaster recovery plan tested
- [ ] All team members trained

### Sign-Off
- [ ] [ ] Technical Lead: _________________ Date: _______
- [ ] [ ] DevOps Lead: _________________ Date: _______
- [ ] [ ] Security Lead: _________________ Date: _______
- [ ] [ ] Operations Manager: _________________ Date: _______

---

## Rollback Procedures

### If Critical Issues Detected (First 24 Hours)
1. **Stop new deployments** - Prevent additional issues
2. **Isolate problem** - Is it code or data?
3. **Assess impact** - How many users affected?
4. **Notify stakeholders** - Keep everyone informed
5. **Execute rollback**:
   - Option A: Revert code to previous version
   - Option B: Restore database from backup
   - Option C: Redirect to staging environment
6. **Verify rollback** - Confirm system stable
7. **Post-mortem** - Document what happened

### Database Rollback
```bash
# If Firestore data corrupted:
1. Stop all writes to database
2. In Google Cloud Console → Datastore Backups
3. Select latest healthy backup
4. Click "Restore"
5. Verify restore successful
6. Resume normal operations
```

---

## Monthly Operations Checklist

### First of Every Month
- [ ] Review Firebase metrics dashboard
- [ ] Check quota usage trends
- [ ] Review error logs from past month
- [ ] Test backup restore procedure
- [ ] Verify all indexes still building properly
- [ ] Review cost estimate vs actual spending
- [ ] Check for Firebase SDK updates
- [ ] Review security audit logs

### Quarterly
- [ ] Full system performance review
- [ ] Security audit (internal)
- [ ] Penetration testing (external)
- [ ] Disaster recovery drill
- [ ] Dependency security scan
- [ ] Compliance review

### Annually
- [ ] SOC 2 Type II audit
- [ ] HIPAA compliance audit
- [ ] Data classification review
- [ ] Architecture review
- [ ] Capacity planning for next year

---

**Deployment Status**: Ready for production ✅  
**Last Updated**: 2026-06-22  
**Next Review Date**: ________________  

For questions or issues, reference:
- [FIREBASE_INTEGRATION_GUIDE.md](./FIREBASE_INTEGRATION_GUIDE.md)
- [FIRESTORE_SCHEMA.md](./FIRESTORE_SCHEMA.md)
- [SETUP_AND_TESTING_CHECKLIST.md](./SETUP_AND_TESTING_CHECKLIST.md)
