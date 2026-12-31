import React, { useState } from 'react';
import { Activity, ArrowUpRight, BedDouble, Check, ChevronRight, Heart, Pill, Radio, Thermometer, Wind } from 'lucide-react';
import { Bed, EmergencyAlert, HardwareTelemetry, Patient } from '../types';
import { LiveEcgMonitor, StabilityDonut, VitalsTrendChart } from './VitalsTelemetry';

interface ClinicalDashboardProps {
  beds: Bed[];
  patients: Patient[];
  alerts: EmergencyAlert[];
  telemetry: HardwareTelemetry[];
  focusedBedId: string;
  focusedHardware?: HardwareTelemetry;
  focusedHardwareLive: boolean;
  systemHealth: number;
  onFocusBed: (bedId: string) => void;
  onOpenBedModal: (bed: Bed) => void;
  onAcknowledgeAlert: (alertId: string) => void;
  onAdministerMed: (patientId: string, medIndex: number) => void;
}

const calcStability = (patient: Patient, hasAlert: boolean): number => {
  let score = 96;
  if (hasAlert) score -= 22;
  if (patient.vitals.heartRate > 105 || (patient.vitals.heartRate > 0 && patient.vitals.heartRate < 55)) score -= 12;
  if (patient.vitals.spo2 > 0 && patient.vitals.spo2 < 93) score -= 14;
  if (patient.vitals.temperature > 37.8) score -= 8;
  if (patient.vitals.ecgStatus === 'Arrhythmia') score -= 10;
  return Math.max(42, Math.min(99, score));
};

export const ClinicalDashboard: React.FC<ClinicalDashboardProps> = ({
  beds,
  patients,
  alerts,
  telemetry,
  focusedBedId,
  focusedHardware,
  focusedHardwareLive,
  systemHealth,
  onFocusBed,
  onOpenBedModal,
  onAcknowledgeAlert,
  onAdministerMed,
}) => {
  const [chartWindow, setChartWindow] = useState<'ALL' | 'RECENT'>('ALL');

  const activeAlerts = alerts.filter((a) => !a.handled);
  const focusedBed = beds.find((b) => b.id === focusedBedId) || beds[0];
  const focusedPatient = patients.find((p) => p.bedId === focusedBedId) || patients[0];

  // Put focused patient + next highest-priority patient (e.g. alert bed) in the left surveillance stack
  const priorityPatients = (() => {
    const list: { bed: Bed; patient: Patient }[] = [];
    if (focusedBed && focusedPatient) {
      list.push({ bed: focusedBed, patient: focusedPatient });
    }
    beds.forEach((b) => {
      if (list.length >= 2) return;
      if (b.id === focusedBed?.id) return;
      const p = patients.find((pt) => pt.id === b.patientId);
      if (p) list.push({ bed: b, patient: p });
    });
    return list;
  })();

  const chartData = (focusedPatient?.vitalsHistory || []).slice(chartWindow === 'RECENT' ? -6 : -12).map((v) => ({
    time: v.timestamp,
    hr: v.heartRate,
    spo2: v.spo2,
  }));

  const pendingMeds = focusedPatient
    ? focusedPatient.medications
        .map((med, idx) => ({ med, idx }))
        .filter((item) => item.med.status === 'pending')
    : [];

  return (
    <div className="space-y-4">
      {/* Top Heading & Bed Selector Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">Acute Care Surveillance</h2>
          <p className="text-xs text-slate-500">
            Select any bed below to inspect real-time ECG, sensor history, or open patient chart.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium skeuo-well text-slate-700 px-3 py-1.5 rounded-full">
            System Health <strong className="text-emerald-700 ml-1">{systemHealth}%</strong>
          </span>
        </div>
      </div>

      {/* Compact Ward Bed Strip */}
      <div className="glass-surface rounded-xl p-2.5 flex items-center gap-2 overflow-x-auto">
        {beds.map((bed) => {
          const patient = patients.find((p) => p.id === bed.patientId);
          const isFocused = bed.id === focusedBedId;
          const isHardwareNode = telemetry.some(
            (t) =>
              (t.bedId === bed.id || t.nodeId === `BED${bed.id.padStart(2, '0')}` || (bed.id === '1' && t.nodeId === 'NODE-01')) &&
              t.updatedAt &&
              Date.now() - Date.parse(t.updatedAt) < 35_000
          );

          return (
            <button
              key={bed.id}
              type="button"
              onClick={() => (patient ? onFocusBed(bed.id) : onOpenBedModal(bed))}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-left transition-all flex items-center gap-2 btn-anim-jello ${
                isFocused
                  ? 'skeuo-btn-primary'
                  : bed.status === 'alert'
                    ? 'skeuo-btn border-rose-300 text-rose-800'
                    : patient
                      ? 'skeuo-btn text-slate-700'
                      : 'skeuo-well text-slate-400 hover:text-slate-600'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  bed.status === 'alert'
                    ? 'skeuo-led-red'
                    : patient
                      ? isHardwareNode
                        ? 'skeuo-led-green'
                        : 'skeuo-led-green'
                      : 'bg-slate-300 shadow-inner'
                }`}
              />
              <div>
                <div className="text-[11px] font-semibold leading-tight flex items-center gap-1">
                  <span>{bed.label}</span>
                  {isHardwareNode && (
                    <span
                      className={`text-[9px] px-1 rounded ${
                        isFocused ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      ESP32
                    </span>
                  )}
                </div>
                <div className={`text-[10px] truncate max-w-[92px] ${isFocused ? 'text-teal-100' : 'text-slate-400'}`}>
                  {patient ? patient.name.split(' ')[0] : 'Vacant'}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main 3-Column Vitalsis Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN: Priority Patient Surveillance */}
        <div className="xl:col-span-3 space-y-3">
          <div className="text-xs font-semibold text-slate-700 px-0.5">Priority Patient Surveillance</div>

          {priorityPatients.map(({ bed, patient }) => {
            const hasAlert = activeAlerts.some((a) => a.bedId === bed.id);
            const stability = calcStability(patient, hasAlert);
            const isFocused = bed.id === focusedBedId;
            const initials = patient.name
              .split(' ')
              .map((n) => n[0])
              .slice(0, 2)
              .join('')
              .toUpperCase();

            return (
              <div
                key={patient.id}
                className={`glass-surface rounded-xl p-4 space-y-3.5 transition-all ${
                  isFocused ? 'ring-2 ring-teal-500/35' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full skeuo-socket bg-teal-50 flex items-center justify-center text-xs font-bold text-teal-700 shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{patient.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {bed.label} · {bed.ward}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                      hasAlert ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {hasAlert ? 'Alert' : 'Monitored'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 py-1">
                  <div className="space-y-1">
                    <p className="text-[11px] text-slate-400">Primary Vitals</p>
                    <p className="text-sm font-bold text-slate-900">
                      {patient.vitals.heartRate > 0 ? `${patient.vitals.heartRate} bpm` : '-- bpm'}
                    </p>
                    <p className="text-xs text-slate-500">
                      SpO₂ {patient.vitals.spo2 > 0 ? `${patient.vitals.spo2}%` : '--%'} ·{' '}
                      {patient.vitals.temperature > 0 ? `${patient.vitals.temperature}°C` : '--°C'}
                    </p>
                  </div>
                  <StabilityDonut score={stability} size={66} label="Stability Index" />
                </div>

                <p className="text-[11px] text-slate-500 line-clamp-2 border-t border-slate-100 pt-2.5">
                  {patient.condition}
                </p>

                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onFocusBed(bed.id)}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-medium btn-anim-fly flex items-center justify-center gap-1.5 ${
                      isFocused ? 'skeuo-btn-primary' : 'skeuo-btn text-slate-700'
                    }`}
                  >
                    <span className="btn-fly-circle">
                      <ArrowUpRight className="w-3 h-3 btn-fly-icon" />
                      <ArrowUpRight className="w-3 h-3 btn-fly-icon btn-fly-icon-copy" />
                    </span>
                    <span>Telemetry</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenBedModal(bed)}
                    className="py-1.5 px-2.5 rounded-lg text-xs font-medium skeuo-btn btn-anim-skew text-slate-700"
                  >
                    EMR File
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* CENTER COLUMN: Live ECG + HRV/SpO2 Chart + Vitals Summary Table */}
        <div className="xl:col-span-6 space-y-4">
          {focusedPatient ? (
            <>
              {/* ECG Live Feed Card */}
              <div className="glass-surface rounded-xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-800">
                      ECG Live Feed — {focusedBed?.label} ({focusedPatient.name})
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {focusedHardwareLive
                        ? `Live AD8232 telemetry from ${focusedHardware?.nodeId}`
                        : 'Simulated clinical waveform · Connect ESP32 for live trace'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700">
                      {focusedPatient.vitals.heartRate > 0 ? `${focusedPatient.vitals.heartRate} bpm` : '-- bpm'}
                    </span>
                    <span
                      className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                        focusedPatient.vitals.ecgStatus === 'Lead off'
                          ? 'bg-amber-50 text-amber-700'
                          : focusedPatient.vitals.ecgStatus === 'Arrhythmia'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {focusedPatient.vitals.ecgStatus}
                    </span>
                  </div>
                </div>

                <div className="h-32 w-full">
                  <LiveEcgMonitor
                    theme="clinical"
                    color={
                      focusedPatient.vitals.ecgStatus === 'Lead off'
                        ? '#dc2626'
                        : focusedPatient.vitals.ecgStatus === 'Arrhythmia'
                          ? '#e11d48'
                          : '#0d9488'
                    }
                    amplitude={18}
                    height={116}
                    isFlat={focusedPatient.vitals.ecgStatus === 'Lead off'}
                    samples={focusedHardwareLive ? focusedHardware?.ecgSamples : undefined}
                  />
                </div>
              </div>

              {/* Recharts Vitals Trend Card */}
              <div className="glass-surface rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-800">Heart Rate &amp; Oxygen Trend</h3>
                    <p className="text-[11px] text-slate-400">Rolling bedside telemetry history</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-rose-500" /> Heart Rate
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-teal-600" /> SpO₂ %
                      </span>
                    </div>
                    <div className="flex skeuo-tray rounded-lg p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setChartWindow('RECENT')}
                        className={`px-2 py-0.5 rounded-md btn-anim-jello ${
                          chartWindow === 'RECENT' ? 'skeuo-btn text-slate-800 font-medium' : 'text-slate-500'
                        }`}
                      >
                        Last 6
                      </button>
                      <button
                        type="button"
                        onClick={() => setChartWindow('ALL')}
                        className={`px-2 py-0.5 rounded-md btn-anim-jello ${
                          chartWindow === 'ALL' ? 'skeuo-btn text-slate-800 font-medium' : 'text-slate-500'
                        }`}
                      >
                        All
                      </button>
                    </div>
                  </div>
                </div>

                <div className="h-44 w-full skeuo-well rounded-xl p-2 bg-white/60 overflow-hidden">
                  <VitalsTrendChart data={chartData} height={156} filled={true} />
                </div>
              </div>

              {/* Patient Vitals Summary Table */}
              <div className="glass-surface rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-800">Patient Vitals Summary</h3>
                  <button
                    type="button"
                    onClick={() => focusedBed && onOpenBedModal(focusedBed)}
                    className="text-xs text-teal-700 skeuo-btn btn-anim-fly px-2.5 py-1 rounded-lg font-medium flex items-center gap-1.5"
                  >
                    <span>Open Full Chart</span>
                    <span className="btn-fly-circle">
                      <ChevronRight className="w-3 h-3 btn-fly-icon" />
                      <ChevronRight className="w-3 h-3 btn-fly-icon btn-fly-icon-copy" />
                    </span>
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[11px] font-medium text-slate-400 border-b border-slate-100">
                        <th className="px-4 py-2.5">Vital Sign</th>
                        <th className="px-4 py-2.5">Measurement</th>
                        <th className="px-4 py-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      <tr>
                        <td className="px-4 py-2.5 font-medium text-slate-800 flex items-center gap-2">
                          <Activity className="w-3.5 h-3.5 text-teal-600" /> SpO₂ (MAX30102)
                        </td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-slate-700">
                          {focusedPatient.vitals.spo2 > 0 ? `${focusedPatient.vitals.spo2}%` : 'Place finger'}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                              focusedPatient.vitals.spo2 > 0 && focusedPatient.vitals.spo2 < 93
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {focusedPatient.vitals.spo2 === 0
                              ? 'Standby'
                              : focusedPatient.vitals.spo2 < 93
                                ? 'Low'
                                : 'Stable'}
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-medium text-slate-800 flex items-center gap-2">
                          <Heart className="w-3.5 h-3.5 text-rose-500" /> Heart Rate
                        </td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-slate-700">
                          {focusedPatient.vitals.heartRate > 0 ? `${focusedPatient.vitals.heartRate} bpm` : 'Place finger'}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                              focusedPatient.vitals.heartRate > 100
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {focusedPatient.vitals.heartRate === 0
                              ? 'Standby'
                              : focusedPatient.vitals.heartRate > 100
                                ? 'Elevated'
                                : 'Normal'}
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-medium text-slate-800 flex items-center gap-2">
                          <Thermometer className="w-3.5 h-3.5 text-amber-500" /> Temp (DS18B20)
                        </td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-slate-700">
                          {focusedPatient.vitals.temperature > 0 ? `${focusedPatient.vitals.temperature} °C` : '-- °C'}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                              focusedPatient.vitals.temperature > 37.8
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {focusedPatient.vitals.temperature > 37.8 ? 'High' : 'Normal'}
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-medium text-slate-800 flex items-center gap-2">
                          <BedDouble className="w-3.5 h-3.5 text-indigo-500" /> Bed Presence (HC-SR04)
                        </td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-slate-700">
                          {focusedPatient.vitals.bedDistance > 0 ? `${focusedPatient.vitals.bedDistance} cm` : '-- cm'}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-slate-100 text-slate-700">
                            {focusedPatient.vitals.bedDistance > 0 && focusedPatient.vitals.bedDistance < 50 ? 'In Bed' : 'Absent'}
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-medium text-slate-800 flex items-center gap-2">
                          <Wind className="w-3.5 h-3.5 text-teal-600" /> Air Quality (MQ2)
                        </td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-slate-700">
                          {focusedPatient.vitals.aqi} AQI
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                              focusedHardwareLive && focusedHardware?.gasDetected
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {focusedHardwareLive && focusedHardware?.gasDetected ? 'Gas Alert' : 'Normal'}
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
              No active patients admitted yet. Click any vacant bed above to admit a patient.
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Care Pathway + Pending Actions + Incident Registry */}
        <div className="xl:col-span-3 space-y-4">
          {/* Care Pathway / Med Progress */}
          <div className="glass-surface rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-semibold text-slate-800">Care Pathway Status</h3>
            <div className="space-y-2.5">
              {focusedPatient?.medications.map((med, i) => (
                <div key={i} className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="font-medium text-slate-700 truncate pr-2">{med.name}</span>
                    <span className="text-slate-400 shrink-0">{med.status === 'given' ? 'Given' : 'Pending'}</span>
                  </div>
                  <div className="h-2 skeuo-well rounded-full overflow-hidden p-0.5">
                    <div
                      className={`h-full rounded-full ${med.status === 'given' ? 'bg-emerald-500 w-full' : 'bg-amber-400 w-2/5'}`}
                    />
                  </div>
                </div>
              ))}
              {(!focusedPatient || focusedPatient.medications.length === 0) && (
                <p className="text-xs text-slate-400">No active medications scheduled.</p>
              )}
            </div>
          </div>

          {/* Pending Clinician Actions */}
          <div className="glass-surface rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-800">Pending Clinician Actions</h3>
              <span className="text-[11px] text-slate-400">{pendingMeds.length}</span>
            </div>

            {pendingMeds.length > 0 && focusedPatient ? (
              <div className="divide-y divide-slate-100">
                {pendingMeds.map(({ med, idx }) => (
                  <div key={idx} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-800 truncate flex items-center gap-1.5">
                        <Pill className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{med.name}</span>
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {med.dosage} · {med.schedule}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAdministerMed(focusedPatient.id, idx)}
                      className="shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-lg skeuo-btn-primary btn-anim-skew-light"
                    >
                      Give
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">All scheduled doses for {focusedBed?.label} are signed off.</p>
            )}
          </div>

          {/* Incident Registry */}
          <div className="glass-surface rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-800">Incident Registry</h3>
              <span className="text-[11px] font-medium text-rose-600">{activeAlerts.length} active</span>
            </div>

            {activeAlerts.length > 0 ? (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {activeAlerts.map((alert) => (
                  <div key={alert.id} className="border border-rose-200/80 bg-rose-50/40 rounded-lg p-2.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-rose-900 leading-snug">
                          {alert.bedId ? `Bed ${alert.bedId.padStart(2, '0')} · ` : ''}
                          {alert.title}
                        </p>
                        <p className="text-[11px] text-rose-700/80 mt-0.5">{alert.description}</p>
                      </div>
                      <span className="text-[10px] font-semibold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full shrink-0">
                        {alert.type}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">{alert.timestamp}</span>
                      <button
                        type="button"
                        onClick={() => onAcknowledgeAlert(alert.id)}
                        className="text-[11px] font-medium text-emerald-700 skeuo-btn btn-anim-skew-emerald px-2.5 py-1 rounded-md flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" /> Acknowledge
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-4 text-center text-xs text-slate-400 flex flex-col items-center gap-1">
                <Radio className="w-4 h-4 text-emerald-500" />
                <span>No unresolved SOS or vital incidents.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
