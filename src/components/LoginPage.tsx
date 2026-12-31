import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  HeartHandshake,
  KeyRound,
  Lock,
  Stethoscope,
  User,
} from 'lucide-react';
import { AuthSession, Bed, FacilityScale, Patient, UserRole } from '../types';
import { ThemeToggle } from './ThemeToggle';
import { CcfLogo } from './CcfLogo';
import { authService, normalizeBedToken } from '../services/authService';

interface LoginPageProps {
  beds: Bed[];
  patients: Patient[];
  firebaseSynced: boolean;
  facilityScale: FacilityScale;
  onFacilityScaleChange: (scale: FacilityScale) => void;
  onLogin: (session: AuthSession) => void;
}

const CLINICAL_USERS = [
  { name: 'Dr. Ananya Sharma', title: 'Oncology Palliative Lead' },
  { name: 'Dr. Meena S.', title: 'Hospice Specialist' },
  { name: 'Dr. Rohit Verma', title: 'Comfort Therapy Senior' },
  { name: 'Nurse Rahul K.', title: 'Comfort Nurse Lead' },
  { name: 'Nurse Sunita P.', title: 'Hospice Liaison Nurse' },
];

export const LoginPage: React.FC<LoginPageProps> = ({
  beds,
  patients,
  firebaseSynced,
  facilityScale,
  onFacilityScaleChange,
  onLogin,
}) => {
  const [step, setStep] = useState<'options' | 'form'>('options');
  const [role, setRole] = useState<UserRole>('clinical');
  const [hoveredRole, setHoveredRole] = useState<UserRole | null>(null);
  const [username, setUsername] = useState('doctor');
  const [password, setPassword] = useState('care123');
  const [clinician, setClinician] = useState(CLINICAL_USERS[0].name);
  const [bedInput, setBedInput] = useState('BED 01');
  const [familyPin, setFamilyPin] = useState('1234');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const visibleScaleBeds = beds.slice(0, facilityScale === 'home-clinic' ? 4 : beds.length);
  const occupiedBeds = beds.filter((b) => patients.some((p) => p.bedId === b.id));
  const quickBeds = occupiedBeds.length > 0 ? occupiedBeds : visibleScaleBeds;

  const switchRole = (next: UserRole) => {
    setRole(next);
    setError(null);
    if (next === 'clinical') {
      setUsername('doctor');
      setPassword('care123');
    } else if (next === 'admin') {
      setUsername('admin');
      setPassword('admin123');
    } else {
      setBedInput(occupiedBeds[0]?.label || 'BED 01');
      setFamilyPin('1234');
    }
  };

  const enterPortalForm = (selectedRole: UserRole) => {
    switchRole(selectedRole);
    setStep('form');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const useFirebaseAuth = authService.isAvailable();

    if (role === 'clinical') {
      const picked = CLINICAL_USERS.find((c) => c.name === clinician) || CLINICAL_USERS[0];
      if (!useFirebaseAuth) {
        const u = username.trim().toLowerCase();
        if ((u === 'doctor' || u === 'nurse' || u === 'clinical' || u === 'staff') && password === 'care123') {
          onLogin({ role: 'clinical', displayName: picked.name, staffTitle: picked.title });
          return;
        }
        setError('Invalid credentials. Use ID "doctor" (or "nurse") and passcode "care123".');
        return;
      }

      setSubmitting(true);
      try {
        const session = await authService.signInRole({
          role: 'clinical',
          identifier: username,
          password,
          displayName: picked.name,
          staffTitle: picked.title,
        });
        onLogin(session);
      } catch (err: any) {
        const code = err?.code as string | undefined;
        if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
          setError('Invalid Clinical ID or passcode. Try "doctor" / "care123" (or full email).');
        } else if (code === 'auth/too-many-requests') {
          setError('Too many failed attempts. Please wait a minute before trying again.');
        } else {
          setError(err?.message || 'Unable to sign in to Clinical portal.');
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (role === 'admin') {
      if (!useFirebaseAuth) {
        const u = username.trim().toLowerCase();
        if ((u === 'admin' || u === 'office' || u === 'reception') && password === 'admin123') {
          onLogin({ role: 'admin', displayName: 'Admin Office Desk', staffTitle: 'Operations & Billing' });
          return;
        }
        setError('Invalid credentials. Use ID "admin" and passcode "admin123".');
        return;
      }

      setSubmitting(true);
      try {
        const session = await authService.signInRole({
          role: 'admin',
          identifier: username,
          password,
          displayName: 'Admin Office Desk',
          staffTitle: 'Operations & Billing',
        });
        onLogin(session);
      } catch (err: any) {
        const code = err?.code as string | undefined;
        if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
          setError('Invalid Department ID or passcode. Try "admin" / "admin123".');
        } else if (code === 'auth/too-many-requests') {
          setError('Too many failed attempts. Please wait a minute before trying again.');
        } else {
          setError(err?.message || 'Unable to sign in to Admin Desk.');
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const token = normalizeBedToken(bedInput);
    const matchedBed = beds.find(
      (b) => normalizeBedToken(b.id) === token || normalizeBedToken(b.label) === token
    );
    if (!matchedBed) {
      setError(`Bed "${bedInput}" not found. Enter a bed name such as BED 01 or BED 03.`);
      return;
    }

    if (!useFirebaseAuth) {
      const admittedPatient = patients.find((p) => p.bedId === matchedBed.id);
      if (!admittedPatient) {
        setError(`${matchedBed.label} is currently vacant. Family access activates upon admission.`);
        return;
      }
      const expectedPin = (admittedPatient.familyPin || '1234').trim();
      if (familyPin.trim() !== expectedPin) {
        setError(`Incorrect PIN for ${matchedBed.label}. Check your admission slip or ask Admin Office.`);
        return;
      }
      onLogin({
        role: 'family',
        displayName: `${matchedBed.label} Family`,
        bedId: matchedBed.id,
        staffTitle: admittedPatient.name,
      });
      return;
    }

    setSubmitting(true);
    try {
      const session = await authService.signInRole({
        role: 'family',
        identifier: matchedBed.id,
        password: familyPin,
        displayName: `${matchedBed.label} Family`,
        expectedBedId: matchedBed.id,
      });
      onLogin(session);
    } catch (err: any) {
      const code = err?.code as string | undefined;
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setError(`Incorrect PIN for ${matchedBed.label}. Check your admission slip or ask Admin Office.`);
      } else if (code === 'auth/too-many-requests') {
        setError('Too many failed attempts. Please wait a minute before trying again.');
      } else {
        setError(err?.message || `Unable to verify credentials for ${matchedBed.label}.`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const scaleOptions: { id: FacilityScale; label: string }[] = [
    { id: 'home-clinic', label: 'Home Clinic' },
    { id: 'small-hospital', label: 'Small Hospital' },
    { id: 'multi-ward', label: 'Multi-Ward' },
  ];

  const roleTabs: { id: UserRole; label: string }[] = [
    { id: 'clinical', label: 'Clinical Team' },
    { id: 'admin', label: 'Admin Desk' },
    { id: 'family', label: 'Family Portal' },
  ];

  const selectedIndex = Math.max(
    0,
    roleTabs.findIndex((r) => r.id === role)
  );
  const hoveredIndex = hoveredRole ? roleTabs.findIndex((r) => r.id === hoveredRole) : selectedIndex;
  const showHoverGlass = Boolean(hoveredRole && hoveredRole !== role);

  return (
    <div className="min-h-screen w-screen clinical-backdrop text-slate-800 flex items-center justify-center p-4 pt-16 md:p-8 overflow-y-auto relative">
      {/* Top-Right Theme Toggle Switch */}
      <div className="fixed top-4 right-5 z-50 glass-surface rounded-full px-3 py-1.5 shadow-md">
        <ThemeToggle />
      </div>

      {/* Centered Single-Column Card (Left Panel Removed, Hospital Name Retained) */}
      <div className="w-full max-w-md glass-surface rounded-3xl p-7 md:p-8 space-y-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-teal-100/80">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-white/95 rounded-xl skeuo-socket flex items-center justify-center p-1.5 shrink-0">
              <CcfLogo className="w-full h-full" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">Cancer Care Foundation</h1>
              <p className="text-xs text-teal-700 font-medium">Rajkot · Hopes &amp; Happiness</p>
            </div>
          </div>

          {step === 'form' && (
            <button
              type="button"
              onClick={() => {
                setStep('options');
                setError(null);
              }}
              className="skeuo-btn btn-anim-jello px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-slate-700 flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Options</span>
            </button>
          )}
        </div>

        {step === 'options' ? (
          /* STEP 1: Initial Sign-In / Login Options Gate */
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Sign In Options</h2>
              <p className="text-xs text-slate-500 mt-1">
                Choose your portal to continue to login
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => enterPortalForm('clinical')}
                className="w-full text-left glass-surface portal-option-card rounded-2xl p-3.5 flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl skeuo-socket bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                    <Stethoscope className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">Doctor &amp; Nurse Sign In</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      ECG telemetry, SpO₂, medications &amp; triage
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 group-hover:text-teal-500 transition-all shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => enterPortalForm('admin')}
                className="w-full text-left glass-surface portal-option-card rounded-2xl p-3.5 flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl skeuo-socket bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">Admin Desk Sign In</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      Admissions, bed allocation &amp; billing
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 group-hover:text-teal-500 transition-all shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => enterPortalForm('family')}
                className="w-full text-left glass-surface portal-option-card rounded-2xl p-3.5 flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl skeuo-socket bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <HeartHandshake className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">Family Portal Login</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      Use Bed Name (e.g. BED 01) for care status
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 group-hover:text-teal-500 transition-all shrink-0" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => enterPortalForm('clinical')}
              className="w-full py-2.5 rounded-full text-xs font-semibold skeuo-btn-primary login-glow-btn btn-anim-curtain"
            >
              <span className="btn-curtain-face rounded-full">Continue to Login</span>
              <span className="btn-curtain-letters" aria-hidden="true">
                {'SIGN IN NOW'.split('').map((ch, idx) => (
                  <span key={idx} style={{ transitionDelay: `${Math.min(idx * 28, 340)}ms` }}>
                    {ch === ' ' ? '\u00A0' : ch}
                  </span>
                ))}
              </span>
            </button>
          </div>
        ) : (
          /* STEP 2: Role-Scoped Login Form */
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Sign in to your portal</h2>
              <p className="text-xs text-slate-500 mt-1">Select your role to continue</p>
            </div>

            {/* Dual-layer Glider: Transparent glass moves on hover; Teal color moves on selection */}
            <div
              className="relative grid grid-cols-3 skeuo-tray p-1.5 rounded-2xl overflow-hidden"
              onMouseLeave={() => setHoveredRole(null)}
            >
              {/* Layer 1: Transparent Glass Preview (moves on cursor hover BEFORE selection) */}
              <div
                aria-hidden="true"
                className="role-hover-glass absolute top-1.5 bottom-1.5 left-1.5 rounded-xl pointer-events-none z-0"
                style={{
                  width: 'calc((100% - 12px) / 3)',
                  transform: `translateX(${hoveredIndex * 100}%)`,
                  opacity: showHoverGlass ? 1 : 0,
                  transition:
                    'transform 320ms cubic-bezier(0.34, 1.38, 0.64, 1), opacity 180ms ease',
                }}
              />

              {/* Layer 2: Colored Active Pill (moves ONLY after user clicks/selects a role) */}
              <div
                aria-hidden="true"
                className="role-active-color absolute top-1.5 bottom-1.5 left-1.5 rounded-xl pointer-events-none z-[1]"
                style={{
                  width: 'calc((100% - 12px) / 3)',
                  transform: `translateX(${selectedIndex * 100}%)`,
                  transition: 'transform 360ms cubic-bezier(0.34, 1.38, 0.64, 1)',
                }}
              />

              {roleTabs.map((item) => {
                const isSelected = role === item.id;
                const isHovered = hoveredRole === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setHoveredRole(item.id)}
                    onClick={() => switchRole(item.id)}
                    className={`relative z-10 py-2 px-2 rounded-xl text-xs transition-colors ${
                      isSelected
                        ? 'text-white font-semibold'
                        : isHovered
                          ? 'text-slate-900 font-semibold'
                          : 'text-slate-500 font-medium'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {role === 'clinical' && (
                <>
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1.5">
                      Attending Staff Member
                    </label>
                    <select
                      value={clinician}
                      onChange={(e) => setClinician(e.target.value)}
                      className="w-full text-xs px-4 py-2.5 skeuo-input rounded-full text-slate-800 outline-none"
                    >
                      {CLINICAL_USERS.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name} — {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1.5">Login ID</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="doctor or nurse"
                        className="w-full text-xs pl-10 pr-4 py-2.5 skeuo-input rounded-full outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1.5">Passcode</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full text-xs pl-10 pr-4 py-2.5 skeuo-input rounded-full outline-none"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Demo access: <span className="font-mono text-slate-600">doctor</span> /{' '}
                    <span className="font-mono text-slate-600">care123</span>
                  </p>
                </>
              )}

              {role === 'admin' && (
                <>
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-xs text-slate-600">
                    Manage bed admissions, addressing, billing &amp; payments, SOS alerts, and med schedules.
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1.5">
                      Department ID
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="admin"
                        className="w-full text-xs pl-10 pr-4 py-2.5 skeuo-input rounded-full outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1.5">Passcode</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full text-xs pl-10 pr-4 py-2.5 skeuo-input rounded-full outline-none"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Demo access: <span className="font-mono text-slate-600">admin</span> /{' '}
                    <span className="font-mono text-slate-600">admin123</span>
                  </p>
                </>
              )}

              {role === 'family' && (
                <>
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-xs text-slate-600">
                    Sign in using your assigned <strong>Bed Name</strong> (e.g.{' '}
                    <code className="font-mono">BED 01</code>) and admission slip PIN.
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1.5">Bed Name</label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
                      <input
                        type="text"
                        required
                        value={bedInput}
                        onChange={(e) => setBedInput(e.target.value)}
                        placeholder="BED 01"
                        className="w-full text-xs font-mono uppercase pl-10 pr-4 py-2.5 skeuo-input rounded-full outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1.5">Bed PIN</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
                      <input
                        type="password"
                        required
                        value={familyPin}
                        onChange={(e) => setFamilyPin(e.target.value)}
                        placeholder="1234"
                        className="w-full text-xs font-mono pl-10 pr-4 py-2.5 skeuo-input rounded-full outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400 mb-1.5">Select Bed (Default Admission PIN: 1234)</p>
                    <div className="flex flex-wrap gap-1.5">
                      {quickBeds.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setBedInput(b.label)}
                          className={`text-[11px] font-mono px-2.5 py-1 rounded-md transition-all btn-anim-jello ${
                            normalizeBedToken(bedInput) === normalizeBedToken(b.label)
                              ? 'skeuo-btn-primary'
                              : 'skeuo-btn text-slate-600'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-2.5">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-full text-xs font-semibold skeuo-btn-primary login-glow-btn btn-anim-curtain disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <span className="btn-curtain-face rounded-full">
                  {submitting
                    ? 'Verifying Firebase Auth...'
                    : role === 'clinical'
                      ? 'Open Clinical Surveillance'
                      : role === 'admin'
                        ? 'Open Admin Operations'
                        : `View ${bedInput.toUpperCase() || 'Bed'} Care Portal`}
                </span>
                <span className="btn-curtain-letters" aria-hidden="true">
                  {(role === 'clinical'
                    ? 'ENTER CLINICAL'
                    : role === 'admin'
                      ? 'ENTER ADMIN'
                      : 'OPEN CARE VIEW'
                  )
                    .split('')
                    .map((ch, idx) => (
                      <span key={idx} style={{ transitionDelay: `${Math.min(idx * 28, 360)}ms` }}>
                        {ch === ' ' ? '\u00A0' : ch}
                      </span>
                    ))}
                </span>
              </button>
            </form>
          </div>
        )}

        {/* Compact Facility Mode + Sync Footer */}
        <div className="pt-3 border-t border-teal-100/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-1">
            {scaleOptions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onFacilityScaleChange(s.id)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-all ${
                  facilityScale === s.id
                    ? 'skeuo-btn-primary'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <span className="flex items-center gap-1.5 font-medium text-slate-600">
            <span
              className={`w-2 h-2 rounded-full ${
                firebaseSynced || authService.isAvailable() ? 'skeuo-led-green' : 'skeuo-led-amber'
              }`}
            />
            {firebaseSynced ? 'Cloud Synced' : authService.isAvailable() ? 'Auth Protected' : 'Offline Mode'}
          </span>
        </div>
      </div>
    </div>
  );
};
