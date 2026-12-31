import React, { useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  Clock,
  Cpu,
  CreditCard,
  Heart,
  HeartHandshake,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  MapPin,
  Phone,
  Pill,
  Send,
  ShieldAlert,
  Thermometer,
  UserCheck,
} from 'lucide-react';
import { Bed, EmergencyAlert, FacilityScale, HardwareTelemetry, Patient, StaffLog } from '../types';
import { VitalsTrendChart } from './VitalsTelemetry';
import { ThemeToggle } from './ThemeToggle';
import { CcfLogo } from './CcfLogo';

interface FamilyPortalProps {
  bed: Bed | undefined;
  patient: Patient | undefined;
  alerts: EmergencyAlert[];
  staffLogs: StaffLog[];
  hardwareTelemetry?: HardwareTelemetry;
  isHardwareLive: boolean;
  facilityScale: FacilityScale;
  firebaseSynced: boolean;
  onRequestCallback: (bedId: string, patientName: string) => void;
  onLogout: () => void;
}

const formatInr = (val: number) => `₹${Math.max(0, Math.round(val)).toLocaleString('en-IN')}`;

export const FamilyPortal: React.FC<FamilyPortalProps> = ({
  bed,
  patient,
  alerts,
  staffLogs,
  hardwareTelemetry,
  isHardwareLive,
  facilityScale,
  firebaseSynced,
  onRequestCallback,
  onLogout,
}) => {
  const [tab, setTab] = useState<'overview' | 'medications' | 'billing' | 'updates'>('overview');
  const [callbackSent, setCallbackSent] = useState(false);

  if (!bed || !patient) {
    return (
      <div className="min-h-screen clinical-backdrop flex items-center justify-center p-6">
        <div className="glass-surface rounded-2xl p-6 max-w-md w-full text-center space-y-4">
          <HeartHandshake className="w-10 h-10 text-teal-600 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">Bed Session Ended</h2>
          <p className="text-xs text-slate-500">
            The patient previously assigned to {bed?.label || 'this bed'} has been discharged. Please check with hospital reception for updated bed credentials.
          </p>
          <button
            onClick={onLogout}
            className="w-full py-2.5 skeuo-btn-primary btn-anim-curtain text-xs font-semibold rounded-xl"
          >
            <span className="btn-curtain-face">Return to Login</span>
            <span className="btn-curtain-letters" aria-hidden="true">
              {'BACK TO LOGIN'.split('').map((ch, idx) => (
                <span key={idx} style={{ transitionDelay: `${Math.min(idx * 28, 360)}ms` }}>
                  {ch === ' ' ? '\u00A0' : ch}
                </span>
              ))}
            </span>
          </button>
        </div>
      </div>
    );
  }

  const bedAlerts = alerts.filter((a) => a.bedId === bed.id);
  const activeAlert = bedAlerts.find((a) => !a.handled);
  const bedLogs = staffLogs.filter(
    (l) =>
      l.bedId === bed.id ||
      l.location.toLowerCase().includes(bed.label.toLowerCase()) ||
      l.location.toLowerCase().includes(`bed ${bed.id}`.toLowerCase())
  );

  const billing = patient.billing ?? { totalBilled: 0, amountPaid: 0, items: [], payments: [] };
  const balanceDue = Math.max(0, billing.totalBilled - billing.amountPaid);
  const paidPct =
    billing.totalBilled > 0 ? Math.min(100, Math.round((billing.amountPaid / billing.totalBilled) * 100)) : 100;

  const chartData = (patient.vitalsHistory || []).slice(-10).map((v) => ({
    time: v.timestamp,
    hr: v.heartRate,
    spo2: v.spo2,
  }));

  const handleCallback = () => {
    onRequestCallback(bed.id, patient.name);
    setCallbackSent(true);
    window.setTimeout(() => setCallbackSent(false), 6000);
  };

  const navItems: { id: typeof tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'medications', label: 'Medications', icon: Pill },
    { id: 'billing', label: 'Billing & Payments', icon: CreditCard },
    { id: 'updates', label: 'Care Updates', icon: UserCheck },
  ];

  const renderBillingSection = () => (
    <div className="glass-surface rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Billing &amp; Payment Summary</h3>
          <p className="text-xs text-slate-500">Updated live by Hospital Admin Office</p>
        </div>
        {billing.insuranceProvider && (
          <span className="text-xs skeuo-well text-slate-700 px-2.5 py-1 rounded-full font-medium">
            Insurance: {billing.insuranceProvider}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="skeuo-well rounded-xl p-3.5">
          <p className="text-xs text-slate-500">Total Hospital Bill</p>
          <p className="text-xl font-bold text-slate-900 mt-1">{formatInr(billing.totalBilled)}</p>
        </div>
        <div className="skeuo-well rounded-xl p-3.5 bg-emerald-50/50">
          <p className="text-xs text-emerald-700">Paid So Far</p>
          <p className="text-xl font-bold text-emerald-700 mt-1">{formatInr(billing.amountPaid)}</p>
        </div>
        <div className={`skeuo-well rounded-xl p-3.5 ${balanceDue > 0 ? 'bg-amber-50/50' : 'bg-emerald-50/50'}`}>
          <p className="text-xs text-slate-600">Remaining Balance</p>
          <p className={`text-xl font-bold mt-1 ${balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
            {balanceDue > 0 ? formatInr(balanceDue) : 'Paid in Full'}
          </p>
        </div>
      </div>

      <div>
        <div className="flex justify-between text-xs text-slate-500 mb-1.5">
          <span>Payment progress</span>
          <span className="font-medium text-slate-700">{paidPct}% settled</span>
        </div>
        <div className="h-2.5 skeuo-well rounded-full overflow-hidden p-0.5">
          <div className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full transition-all" style={{ width: `${paidPct}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        <div>
          <p className="text-xs font-semibold text-slate-700 mb-2">Itemized Charges</p>
          <div className="divide-y divide-slate-100 text-xs max-h-52 overflow-y-auto">
            {billing.items.length > 0 ? (
              billing.items.map((item) => (
                <div key={item.id} className="py-2.5 flex justify-between gap-2">
                  <div>
                    <p className="font-medium text-slate-800">{item.description}</p>
                    <p className="text-[11px] text-slate-400">
                      {item.category} · {item.addedAt}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-slate-700 shrink-0">{formatInr(item.amount)}</span>
                </div>
              ))
            ) : (
              <p className="text-slate-400 py-3">No itemized charges posted yet.</p>
            )}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-700 mb-2">Payments Received</p>
          <div className="divide-y divide-slate-100 text-xs max-h-52 overflow-y-auto">
            {billing.payments.length > 0 ? (
              billing.payments.map((pay) => (
                <div key={pay.id} className="py-2.5 flex justify-between gap-2">
                  <div>
                    <p className="font-medium text-emerald-700">
                      {pay.method} {pay.reference ? `· ${pay.reference}` : ''}
                    </p>
                    <p className="text-[11px] text-slate-400">{pay.paidAt}</p>
                  </div>
                  <span className="font-mono font-semibold text-emerald-700 shrink-0">+{formatInr(pay.amount)}</span>
                </div>
              ))
            ) : (
              <p className="text-slate-400 py-3">No payments recorded yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-screen overflow-hidden clinical-backdrop text-slate-800">
      {/* Left Cancer Care Foundation Sidebar */}
      <aside className="hidden md:flex w-56 glass-sidebar flex-col shrink-0">
        <div className="px-3.5 h-14 flex items-center gap-2.5 border-b border-slate-200/60">
          <div className="w-9 h-9 rounded-xl bg-white/95 skeuo-socket flex items-center justify-center p-1 shrink-0">
            <CcfLogo className="w-full h-full" />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-slate-900 leading-tight truncate">Cancer Care</div>
            <div className="text-[11px] text-slate-400 truncate">Family Portal · {bed.label}</div>
          </div>
        </div>

        <div className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-all text-left btn-anim-nav ${
                  active
                    ? 'skeuo-btn-primary font-medium'
                    : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-3 border-t border-slate-200/60 space-y-2">
          <div className="px-3 py-1.5 rounded-lg skeuo-well text-xs flex items-center justify-between">
            <span className="text-slate-500">Status</span>
            <span className="font-medium text-emerald-700 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full skeuo-led-green" />
              {isHardwareLive ? 'ESP32 Live' : firebaseSynced ? 'Cloud Live' : 'Active'}
            </span>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-[13px] text-slate-700 skeuo-btn btn-anim-fly font-medium"
          >
            <span className="btn-fly-circle">
              <LogOut className="w-3 h-3 btn-fly-icon" />
              <LogOut className="w-3 h-3 btn-fly-icon btn-fly-icon-copy" />
            </span>
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Frosted Topbar */}
        <header className="h-14 glass-topbar px-4 sm:px-6 flex items-center justify-between shrink-0">
          <div>
            <h1 className="text-sm sm:text-base font-bold text-slate-900">
              {tab === 'overview'
                ? 'Patient Dashboard'
                : tab === 'medications'
                  ? 'Medication Schedule'
                  : tab === 'billing'
                    ? 'Billing & Receipts'
                    : 'Care Updates'}
            </h1>
            <p className="text-[11px] text-slate-500 hidden sm:block">
              Monitoring {patient.name} · {bed.label} ({bed.ward}) · {facilityScale.replace('-', ' ')}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {isHardwareLive && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-2.5 py-1 rounded-full">
                <Cpu className="w-3.5 h-3.5" /> Live Sensors
              </span>
            )}
            <button
              type="button"
              onClick={handleCallback}
              disabled={callbackSent}
              className="px-3.5 py-1.5 rounded-lg skeuo-btn-primary btn-anim-orbit text-xs font-medium flex items-center gap-1.5 disabled:opacity-75"
            >
              <span className="btn-orbit-rim" aria-hidden="true" />
              {callbackSent ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
              ) : (
                <Send className="w-3.5 h-3.5 btn-orbit-icon" />
              )}
              <span className="btn-wave-label">
                {(callbackSent ? 'Callback Sent' : '+ Request Nurse Call').split('').map((ch, idx) => (
                  <span key={idx} style={{ '--i': idx } as React.CSSProperties}>
                    {ch === ' ' ? '\u00A0' : ch}
                  </span>
                ))}
              </span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="md:hidden p-1.5 rounded-lg skeuo-btn btn-anim-icon-pop text-slate-600"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <div className="pl-1 border-l border-teal-100/80 flex items-center">
              <ThemeToggle />
            </div>
          </div>
        </header>

        {/* Mobile Tab Strip */}
        <div className="md:hidden bg-white border-b border-slate-200 px-3 py-2 flex gap-1.5 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1 rounded-lg text-xs font-medium shrink-0 btn-anim-jello ${
                tab === item.id ? 'skeuo-btn-primary' : 'skeuo-btn text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Calm Status Banner */}
          <div
            className={`rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
              activeAlert
                ? 'glass-surface ring-1 ring-rose-300'
                : 'glass-surface border-l-4 border-l-emerald-400'
            }`}
          >
            <div className="flex items-center gap-3">
              {activeAlert ? (
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
              )}
              <div>
                <p className={`text-xs font-semibold ${activeAlert ? 'text-rose-900' : 'text-slate-900'}`}>
                  {activeAlert
                    ? `Attention Requested: ${activeAlert.title}`
                    : `${patient.name} is resting comfortably & showing steady progress`}
                </p>
                <p className="text-[11px] text-slate-500">
                  {activeAlert
                    ? `Logged at ${activeAlert.timestamp} — Care team notified`
                    : `Admitted ${patient.admittedAt} · ${patient.condition}`}
                </p>
              </div>
            </div>
            <span className="text-[11px] text-slate-400">
              {patient.vitals.updatedAt ? `Last synced ${new Date(patient.vitals.updatedAt).toLocaleTimeString()}` : 'Live sync active'}
            </span>
          </div>

          {tab === 'overview' && (
            <>
              {/* 4 HealthCare+ Style Top Stat Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="glass-surface rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500">Heart Rate</p>
                    <p className="text-xl font-bold text-slate-900 mt-1">
                      {patient.vitals.heartRate > 0 ? `${patient.vitals.heartRate} bpm` : '--'}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {patient.vitals.heartRate === 0 ? 'Sensor resting' : patient.vitals.heartRate > 100 ? 'Elevated' : 'Steady rhythm'}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl skeuo-socket bg-teal-50 text-teal-600 flex items-center justify-center">
                    <Heart className="w-5 h-5" />
                  </div>
                </div>

                <div className="glass-surface rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500">Oxygen (SpO₂)</p>
                    <p className="text-xl font-bold text-slate-900 mt-1">
                      {patient.vitals.spo2 > 0 ? `${patient.vitals.spo2}%` : '--'}
                    </p>
                    <p className="text-[11px] text-emerald-600 mt-0.5">
                      {patient.vitals.spo2 === 0 ? 'Sensor resting' : patient.vitals.spo2 >= 94 ? 'Healthy range' : 'Monitored closely'}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl skeuo-socket bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Activity className="w-5 h-5" />
                  </div>
                </div>

                <div className="glass-surface rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500">Body Temp</p>
                    <p className="text-xl font-bold text-slate-900 mt-1">
                      {patient.vitals.temperature > 0 ? `${patient.vitals.temperature} °C` : '--'}
                    </p>
                    <p className="text-[11px] text-amber-600 mt-0.5">
                      {patient.vitals.temperature > 37.8 ? 'Mild fever noted' : 'Normal range'}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl skeuo-socket bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Thermometer className="w-5 h-5" />
                  </div>
                </div>

                <div
                  onClick={() => setTab('billing')}
                  className="glass-surface rounded-xl p-4 flex items-center justify-between cursor-pointer hover:ring-1 hover:ring-slate-300 transition-all"
                >
                  <div>
                    <p className="text-xs text-slate-500">Balance Due</p>
                    <p className="text-xl font-bold text-slate-900 mt-1">
                      {balanceDue > 0 ? formatInr(balanceDue) : 'Paid'}
                    </p>
                    <p className="text-[11px] text-sky-700 mt-0.5">
                      Paid {formatInr(billing.amountPaid)} of {formatInr(billing.totalBilled)}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl skeuo-socket bg-sky-50 text-sky-700 flex items-center justify-center">
                    <IndianRupee className="w-5 h-5" />
                  </div>
                </div>
              </div>

              {/* Middle Row: Medications & Quick Actions */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 glass-surface rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Medication Schedule</h3>
                    <button type="button" onClick={() => setTab('medications')} className="text-xs text-teal-700 skeuo-btn btn-anim-jello px-2.5 py-1 rounded-lg font-medium">
                      View All
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {patient.medications.map((med, i) => (
                      <div key={i} className="skeuo-well rounded-xl p-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-lg skeuo-socket flex items-center justify-center shrink-0 ${
                              med.status === 'given' ? 'bg-emerald-50 text-emerald-700' : 'bg-teal-50 text-teal-700'
                            }`}
                          >
                            <Pill className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800 truncate">
                              {med.name} <span className="font-normal text-slate-400">({med.dosage})</span>
                            </p>
                            <p className="text-[11px] text-slate-500 flex items-center gap-1">
                              <Clock className="w-3 h-3 text-slate-400" /> {med.schedule}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-medium px-2.5 py-1 rounded-lg border shrink-0 ${
                            med.status === 'given'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-white/80 border-slate-200 text-slate-600'
                          }`}
                        >
                          {med.status === 'given' ? `Given ${med.administeredAt || ''}` : 'Scheduled'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-4">
                  <div className="glass-surface rounded-xl p-5 space-y-2.5">
                    <h3 className="text-sm font-bold text-slate-900 mb-1">Quick Actions</h3>
                    <button
                      type="button"
                      onClick={handleCallback}
                      className="w-full text-left px-3.5 py-2.5 rounded-lg skeuo-btn btn-anim-orbit text-xs font-medium text-slate-700 flex items-center justify-between gap-2.5"
                    >
                      <span className="btn-orbit-rim" aria-hidden="true" />
                      <span className="flex items-center gap-2.5">
                        <Bell className="w-4 h-4 text-slate-500 btn-orbit-icon" />
                        <span>{callbackSent ? 'Nurse Callback Requested' : 'Request Nurse Callback'}</span>
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('billing')}
                      className="w-full text-left px-3.5 py-2.5 rounded-lg skeuo-btn btn-anim-fly text-xs font-medium text-slate-700 flex items-center justify-between gap-2.5"
                    >
                      <span className="flex items-center gap-2.5">
                        <CreditCard className="w-4 h-4 text-slate-500" />
                        <span>View Billing &amp; Payment Receipts</span>
                      </span>
                      <span className="btn-fly-circle">
                        <ArrowUpRight className="w-3 h-3 btn-fly-icon" />
                        <ArrowUpRight className="w-3 h-3 btn-fly-icon btn-fly-icon-copy" />
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('updates')}
                      className="w-full text-left px-3.5 py-2.5 rounded-lg skeuo-btn btn-anim-skew text-xs font-medium text-slate-700 flex items-center gap-2.5 group"
                    >
                      <UserCheck className="w-4 h-4 text-slate-500 group-hover:text-white transition-colors" />
                      <span>
                        Recent Nurse Rounds &amp; Presence ({isHardwareLive && !hardwareTelemetry?.distanceValid ? 'Monitored' : patient.vitals.bedDistance < 50 ? 'In Bed' : 'Up'})
                      </span>
                    </button>
                  </div>

                  <div className="glass-surface rounded-xl p-5 space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">Registration Details</h3>
                    <p className="text-xs text-slate-600 flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" /> {patient.address || 'Registered at hospital desk'}
                    </p>
                    <p className="text-xs text-slate-600 flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" /> {patient.emergencyContactName || 'Guardian'} · {patient.emergencyContactPhone || '-'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottom Health Metrics Chart */}
              <div className="glass-surface rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">Health Metrics</h3>
                  <div className="flex items-center gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-teal-600" /> Heart Rate (BPM)
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-600" /> Oxygen (SpO₂ %)
                    </span>
                  </div>
                </div>
                <div className="h-48 w-full skeuo-well rounded-xl p-2 bg-white/70">
                  <VitalsTrendChart data={chartData} height={176} filled={true} hrColor="#0d9488" spo2Color="#059669" />
                </div>
              </div>
            </>
          )}

          {tab === 'medications' && (
            <div className="glass-surface rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Prescribed Medications &amp; Timings</h3>
              <div className="divide-y divide-slate-100">
                {patient.medications.map((med, i) => (
                  <div key={i} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-800">{med.name} ({med.dosage})</p>
                      <p className="text-slate-500 mt-0.5">{med.schedule}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${
                        med.status === 'given' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {med.status === 'given' ? `Given ${med.administeredAt || ''}` : 'Scheduled'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'billing' && renderBillingSection()}

          {tab === 'updates' && (
            <div className="glass-surface rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Care Team Rounds &amp; Visits ({bed.label})</h3>
              <div className="divide-y divide-slate-100">
                {bedLogs.length > 0 ? (
                  bedLogs.map((log) => (
                    <div key={log.id} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-slate-800">{log.staffName}</p>
                        <p className="text-slate-500">{log.activityType}</p>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400">{log.timestamp}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 py-4">Routine nurse rounds are active for this bed.</p>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
