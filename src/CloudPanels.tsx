import React, { useState } from 'react';
import { Download, Send } from 'lucide-react';
import { ESPNode, HardwareTelemetry, MedicineLog, SensorReading, StaffProfile } from './types';
import { ago, hms } from './normalizers';
import { googleSheetsService } from './services/googleSheetsService';

const Card: React.FC<{
  title: string;
  subtitle: string;
  count: number;
  empty: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, count, empty, action, children }) => (
  <section className="glass-surface rounded-xl">
    <header className="flex items-center justify-between px-4 py-3 border-b border-slate-200/60 gap-2">
      <div>
        <h3 className="text-sm font-bold text-slate-800">{title}</h3>
        <p className="text-[10px] font-mono text-slate-400 mt-0.5">{subtitle}</p>
      </div>
      <div className="flex items-center gap-2">
        {action}
        <span className="text-[10px] font-mono skeuo-well text-slate-600 rounded px-2 py-1">{count} docs</span>
      </div>
    </header>
    {count === 0 ? <p className="p-4 text-xs text-slate-400">{empty}</p> : <div className="overflow-x-auto rounded-b-xl">{children}</div>}
  </section>
);

const Th: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <th className="text-left text-[10px] font-mono font-normal text-slate-400 px-4 py-2 whitespace-nowrap">{children}</th>
);
const Td: React.FC<{ children?: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <td className={`px-4 py-2 text-xs text-slate-600 whitespace-nowrap ${className}`}>{children ?? '-'}</td>
);
const Pill: React.FC<{ tone: 'ok' | 'warn' | 'bad' | 'idle'; children: React.ReactNode }> = ({ tone, children }) => {
  const c = { ok: 'bg-emerald-50 text-emerald-700', warn: 'bg-amber-50 text-amber-700', bad: 'bg-rose-50 text-rose-700', idle: 'bg-slate-100 text-slate-600' }[tone];
  return <span className={`text-[10px] font-mono rounded px-2 py-0.5 ${c}`}>{children}</span>;
};

export const DevicesPanel: React.FC<{ devices: ESPNode[] }> = ({ devices }) => (
  <Card title="Device Registry" subtitle="Firestore · devices" count={devices.length} empty="No documents in `devices` yet.">
    <table className="w-full"><thead><tr><Th>NODE</Th><Th>TYPE</Th><Th>STATUS</Th><Th>IP</Th><Th>RSSI</Th><Th>UPTIME</Th><Th>LAST SEEN</Th></tr></thead>
      <tbody className="divide-y divide-slate-100">{devices.map((d) => (
        <tr key={d.id}><Td className="font-mono font-bold">{d.id}</Td><Td>{d.type}</Td>
          <Td><Pill tone={d.status === 'ONLINE' ? 'ok' : d.status === 'SYNCING' ? 'warn' : 'bad'}>{d.status}</Pill></Td>
          <Td>{d.ip}</Td><Td>{d.rssi} dBm</Td><Td>{d.uptime}</Td><Td>{d.lastSeenMs ? ago(d.lastSeenMs) : d.lastSync}</Td></tr>
      ))}</tbody></table>
  </Card>
);

export const TelemetryPanel: React.FC<{ telemetry: HardwareTelemetry[] }> = ({ telemetry }) => (
  <Card title="Live Node Telemetry (All 7 ESP32 Sensors)" subtitle="Firestore · telemetry (one doc per ESP32 node)" count={telemetry.length} empty="No documents in `telemetry` yet - flash esp32_firmware/esp32_firmware.ino to stream live sensor readings to telemetry/<NODE_ID>.">
    <table className="w-full">
      <thead>
        <tr>
          <Th>NODE</Th><Th>BED</Th><Th>HR</Th><Th>SpO₂</Th><Th>TEMP</Th>
          <Th>DISTANCE</Th><Th>GAS (MQ2)</Th><Th>ECG (AD8232)</Th>
          <Th>TOUCH SOS</Th><Th>RFID UID</Th><Th>WIFI</Th><Th>UPDATED</Th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">{telemetry.map((t) => (
        <tr key={t.nodeId}>
          <Td className="font-mono font-bold">{t.nodeId}</Td>
          <Td className="font-mono">{t.bedId ? `BED ${t.bedId}` : '-'}</Td>
          <Td>{t.heartRateValid && t.heartRateBpm != null ? `${Math.round(t.heartRateBpm)} BPM` : t.fingerDetected ? 'Reading...' : 'No finger'}</Td>
          <Td>{t.spo2Valid && t.spo2 != null ? `${t.spo2.toFixed(1)}%` : '-'}</Td>
          <Td>{t.temperatureValid && t.temperatureC != null ? `${t.temperatureC.toFixed(1)} °C` : '-'}</Td>
          <Td>{t.distanceValid && t.distanceCm != null ? `${t.distanceCm.toFixed(1)} cm` : '-'}</Td>
          <Td>{t.gasDetected ? <Pill tone="bad">GAS ({t.gasAnalog ?? 0})</Pill> : (t.gasAnalog ?? '-')}</Td>
          <Td>{t.ecgLeadsOff ? <Pill tone="warn">LEADS OFF</Pill> : <Pill tone="ok">{t.ecgValue ?? 'ACTIVE'}</Pill>}</Td>
          <Td>{t.touchState ? <Pill tone="bad">SOS PRESSED</Pill> : <Pill tone="idle">IDLE</Pill>}</Td>
          <Td className="font-mono">{t.rfidUid || '-'}</Td>
          <Td>{t.wifiSignalStrength != null ? `${t.wifiSignalStrength} dBm` : '-'}</Td>
          <Td className="font-mono">{t.updatedAt ? ago(Date.parse(t.updatedAt)) : '-'}</Td>
        </tr>
      ))}</tbody>
    </table>
  </Card>
);

export const SensorReadingsPanel: React.FC<{ readings: SensorReading[] }> = ({ readings }) => {
  const exportCsv = () => {
    googleSheetsService.downloadCsv(
      `cancercare-sensor-readings-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Timestamp', 'Bed', 'Node', 'HR (BPM)', 'SpO2 (%)', 'Temp (C)', 'Distance (cm)', 'AQI', 'ECG', 'SOS Pressed', 'RFID', 'Source'],
      readings.map((r) => [
        r.timestamp ? new Date(r.timestamp).toISOString() : '',
        r.bedId, r.nodeId, r.heartRate ?? '', r.spo2 ?? '', r.temperature ?? '',
        r.bedDistance ?? '', r.aqi ?? '', r.ecgStatus ?? '', r.sosPressed ? 'YES' : 'NO',
        r.rfidTag ?? '', r.source ?? 'device',
      ])
    );
  };

  return (
    <Card
      title="Sensor History"
      subtitle="Firestore · sensorReadings (newest 30)"
      count={readings.length}
      empty="No documents in `sensorReadings` yet (ESP32 logs every 60s; simulator logs every 5m)."
      action={readings.length > 0 ? (
        <button
          onClick={exportCsv}
          data-tooltip="Download CSV"
          className="text-[10px] font-mono skeuo-btn-emerald btn-anim-swap rounded px-2.5 py-1 font-bold"
        >
          <span className="btn-swap-viewport">
            <span className="btn-swap-text">Export CSV</span>
            <span className="btn-swap-icon" aria-hidden="true">
              <Download className="w-3.5 h-3.5" />
            </span>
          </span>
        </button>
      ) : null}
    >
      <table className="w-full"><thead><tr><Th>TIME</Th><Th>BED</Th><Th>NODE</Th><Th>HR</Th><Th>SpO₂</Th><Th>TEMP</Th><Th>DIST</Th><Th>AQI</Th><Th>ECG</Th><Th>SOURCE</Th></tr></thead>
        <tbody className="divide-y divide-slate-100">{readings.map((r) => (
          <tr key={r.id}><Td className="font-mono">{hms(r.timestamp)}</Td><Td>{r.bedId}</Td><Td>{r.nodeId}</Td>
            <Td>{r.heartRate != null ? `${r.heartRate}` : '-'}</Td><Td>{r.spo2 != null ? `${r.spo2}%` : '-'}</Td>
            <Td>{r.temperature != null ? `${r.temperature} °C` : '-'}</Td>
            <Td>{r.bedDistance != null ? `${r.bedDistance} cm` : '-'}</Td>
            <Td>{r.aqi != null ? r.aqi : '-'}</Td>
            <Td>{r.ecgStatus}</Td><Td>{r.source ?? 'device'}</Td></tr>
        ))}</tbody></table>
    </Card>
  );
};

export const GoogleSheetsPanel: React.FC<{ telemetry: HardwareTelemetry[] }> = ({ telemetry }) => {
  const [urlInput, setUrlInput] = useState(() => googleSheetsService.getWebhookUrl());
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const configured = googleSheetsService.isConfigured();

  const handleSave = () => {
    googleSheetsService.setWebhookUrl(urlInput);
    setStatusMsg(urlInput.trim() ? 'Webhook saved! New events & telemetry pushes will sync to Google Sheets.' : 'Webhook cleared.');
  };

  const handleTestSync = async () => {
    const first = telemetry[0];
    const ok = await googleSheetsService.appendRow('SensorReadings', {
      event: 'MANUAL_TEST_SYNC',
      nodeId: first?.nodeId ?? 'BED01',
      bedId: first?.bedId ?? '1',
      heartRate: first?.heartRateBpm ?? '',
      spo2: first?.spo2 ?? '',
      temperature: first?.temperatureC ?? '',
      bedDistanceCm: first?.distanceCm ?? '',
      gasAnalog: first?.gasAnalog ?? '',
      gasDetected: first?.gasDetected ?? false,
      ecgStatus: first?.ecgLeadsOff ? 'Lead off' : 'Normal',
      touchSos: first?.touchState ?? false,
      rfidUid: first?.rfidUid ?? '',
      rssi: first?.wifiSignalStrength ?? '',
      note: 'Synced from Cancer Care Foundation Dashboard',
    });
    setStatusMsg(ok ? 'Snapshot sent to Google Sheets! Check your spreadsheet.' : 'Please enter a valid https://script.google.com/.../exec URL first.');
  };

  return (
    <section className="glass-surface rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-800">Google Sheets Sync (Apps Script Webhook)</h3>
          <p className="text-[10px] font-mono text-slate-400 mt-0.5">
            Paste your deployed google_sheets/AppsScript.gs Web App URL to log sensor readings, alerts, RFID & meds directly to Google Sheets.
          </p>
        </div>
        <Pill tone={configured ? 'ok' : 'idle'}>{configured ? 'SHEETS CONNECTED' : 'NOT CONFIGURED'}</Pill>
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          type="url"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="https://script.google.com/macros/s/.../exec"
          className="flex-1 min-w-[260px] text-xs font-mono px-3 py-2 skeuo-input rounded-lg focus:outline-none"
        />
        <button
          onClick={handleSave}
          className="text-xs font-semibold px-3 py-2 rounded-lg skeuo-btn-primary btn-anim-skew-light"
        >
          Save URL
        </button>
        <button
          onClick={handleTestSync}
          disabled={!urlInput.trim()}
          className="text-xs font-semibold px-3.5 py-2 rounded-lg skeuo-btn-emerald btn-anim-orbit btn-orbit-emerald flex items-center gap-1.5 disabled:opacity-50"
        >
          <span className="btn-orbit-rim" aria-hidden="true" />
          <Send className="w-3.5 h-3.5 btn-orbit-icon" />
          <span className="btn-wave-label">
            {'Push Snapshot Now'.split('').map((ch, idx) => (
              <span key={idx} style={{ '--i': idx } as React.CSSProperties}>
                {ch === ' ' ? '\u00A0' : ch}
              </span>
            ))}
          </span>
        </button>
      </div>
      {statusMsg && <p className="text-[11px] font-mono text-emerald-700">{statusMsg}</p>}
    </section>
  );
};

export const StaffProfilesPanel: React.FC<{ profiles: StaffProfile[] }> = ({ profiles }) => (
  <Card title="Staff Directory" subtitle="Firestore · staffProfiles" count={profiles.length} empty="No documents in `staffProfiles` yet.">
    <table className="w-full"><thead><tr><Th>NAME</Th><Th>ROLE</Th><Th>DEPARTMENT</Th><Th>RFID</Th><Th>DUTY</Th></tr></thead>
      <tbody className="divide-y divide-slate-100">{profiles.map((p) => (
        <tr key={p.id}><Td className="font-bold">{p.name}</Td><Td>{p.role}</Td><Td>{p.department}</Td><Td className="font-mono">{p.rfidTag}</Td>
          <Td><Pill tone={p.onDuty ? 'ok' : 'idle'}>{p.onDuty ? 'ON DUTY' : 'OFF DUTY'}</Pill></Td></tr>
      ))}</tbody></table>
  </Card>
);

export const MedicineLogsPanel: React.FC<{ logs: MedicineLog[] }> = ({ logs }) => {
  const exportCsv = () => {
    googleSheetsService.downloadCsv(
      `cancercare-medicine-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      ['When', 'Patient', 'Bed', 'Medication', 'Dosage', 'Schedule', 'Status', 'Administered By'],
      logs.map((l) => [
        hms(l.administeredAt ?? l.createdAt), l.patientName, l.bedId,
        l.medicationName, l.dosage, l.schedule, l.status.toUpperCase(), l.administeredBy,
      ])
    );
  };

  return (
    <Card
      title="Medicine Administration Log"
      subtitle="Firestore · medicineLogs (append-only audit trail)"
      count={logs.length}
      empty="No documents in `medicineLogs` yet - they are created when a dose is marked as given."
      action={logs.length > 0 ? (
        <button
          onClick={exportCsv}
          data-tooltip="Download CSV"
          className="text-[10px] font-mono skeuo-btn-emerald btn-anim-swap rounded px-2.5 py-1 font-bold"
        >
          <span className="btn-swap-viewport">
            <span className="btn-swap-text">Export CSV</span>
            <span className="btn-swap-icon" aria-hidden="true">
              <Download className="w-3.5 h-3.5" />
            </span>
          </span>
        </button>
      ) : null}
    >
      <table className="w-full"><thead><tr><Th>WHEN</Th><Th>PATIENT</Th><Th>BED</Th><Th>MEDICATION</Th><Th>DOSAGE</Th><Th>STATUS</Th><Th>BY</Th></tr></thead>
        <tbody className="divide-y divide-slate-100">{logs.map((l) => (
          <tr key={l.id}><Td className="font-mono">{hms(l.administeredAt ?? l.createdAt)}</Td><Td className="font-bold">{l.patientName}</Td><Td>{l.bedId}</Td>
            <Td>{l.medicationName}</Td><Td>{l.dosage}</Td><Td><Pill tone={l.status === 'given' ? 'ok' : 'warn'}>{l.status.toUpperCase()}</Pill></Td><Td>{l.administeredBy}</Td></tr>
        ))}</tbody></table>
    </Card>
  );
};
