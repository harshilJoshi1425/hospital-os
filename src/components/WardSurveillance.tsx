import React, { useMemo, useState } from 'react';
import { ArrowUpRight, BedDouble, Cpu, Radio, ShieldAlert, UserPlus } from 'lucide-react';
import { Bed, EmergencyAlert, HardwareTelemetry, Patient } from '../types';

interface WardSurveillanceProps {
  beds: Bed[];
  patients: Patient[];
  alerts: EmergencyAlert[];
  telemetry: HardwareTelemetry[];
  onFocusInDashboard: (bedId: string) => void;
  onOpenBedModal: (bed: Bed) => void;
}

export const WardSurveillance: React.FC<WardSurveillanceProps> = ({
  beds,
  patients,
  alerts,
  telemetry,
  onFocusInDashboard,
  onOpenBedModal,
}) => {
  const [filter, setFilter] = useState<'all' | 'occupied' | 'vacant' | 'alert'>('all');

  const isHardwareLive = (bedId: string) =>
    telemetry.some(
      (t) =>
        (t.bedId === bedId || t.nodeId === `BED${bedId.padStart(2, '0')}` || (bedId === '1' && t.nodeId === 'NODE-01')) &&
        t.updatedAt &&
        Date.now() - Date.parse(t.updatedAt) < 35_000
    );

  const filteredBeds = useMemo(() => {
    if (filter === 'occupied') return beds.filter((b) => Boolean(b.patientId));
    if (filter === 'vacant') return beds.filter((b) => !b.patientId);
    if (filter === 'alert') return beds.filter((b) => b.status === 'alert');
    return beds;
  }, [beds, filter]);

  const wards = useMemo(() => {
    const names = Array.from(new Set(filteredBeds.map((b) => b.ward)));
    return names.map((ward) => ({
      ward,
      items: filteredBeds.filter((b) => b.ward === ward),
    }));
  }, [filteredBeds]);

  const occupiedCount = beds.filter((b) => Boolean(b.patientId)).length;
  const alertCount = beds.filter((b) => b.status === 'alert').length;
  const liveNodeCount = beds.filter((b) => isHardwareLive(b.id)).length;

  return (
    <div className="p-5 space-y-5 h-full overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Ward Surveillance &amp; Bed Matrix</h2>
          <p className="text-xs text-slate-500">
            Floor-wide occupancy across every wing. Jump to any bed telemetry or admit to a vacant bed.
          </p>
        </div>

        <div className="flex items-center gap-1.5 skeuo-tray rounded-xl p-1">
          {(
            [
              { id: 'all', label: `All (${beds.length})` },
              { id: 'occupied', label: `Occupied (${occupiedCount})` },
              { id: 'vacant', label: `Vacant (${beds.length - occupiedCount})` },
              { id: 'alert', label: `Alerts (${alertCount})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all btn-anim-jello ${
                filter === f.id ? 'skeuo-btn-primary' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ward Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="glass-surface rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">Bed Occupancy</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">
              {occupiedCount} / {beds.length}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg skeuo-socket bg-teal-50 text-teal-700 flex items-center justify-center">
            <BedDouble className="w-4 h-4" />
          </div>
        </div>
        <div className="glass-surface rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">Available Beds</p>
            <p className="text-lg font-bold text-emerald-700 mt-0.5">{beds.length - occupiedCount}</p>
          </div>
          <div className="w-9 h-9 rounded-lg skeuo-socket bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <UserPlus className="w-4 h-4" />
          </div>
        </div>
        <div className="glass-surface rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">Active Bed Alerts</p>
            <p className="text-lg font-bold text-rose-600 mt-0.5">{alertCount}</p>
          </div>
          <div className="w-9 h-9 rounded-lg skeuo-socket bg-rose-50 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="w-4 h-4" />
          </div>
        </div>
        <div className="glass-surface rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">ESP32 Nodes Live</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">{liveNodeCount}</p>
          </div>
          <div className="w-9 h-9 rounded-lg skeuo-socket bg-sky-50 text-sky-700 flex items-center justify-center">
            <Cpu className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Wing Groups */}
      {wards.map(({ ward, items }) => (
        <section key={ward} className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">{ward}</h3>
            <span className="text-xs text-slate-400">{items.length} beds shown</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {items.map((bed) => {
              const patient = patients.find((p) => p.id === bed.patientId);
              const hwLive = isHardwareLive(bed.id);
              const bedAlert = alerts.find((a) => !a.handled && a.bedId === bed.id);

              return (
                <div
                  key={bed.id}
                  className={`glass-surface rounded-xl p-4 flex flex-col justify-between gap-3 ${
                    bed.status === 'alert'
                      ? 'ring-2 ring-rose-300/80'
                      : hwLive
                        ? 'ring-1 ring-emerald-300/80'
                        : ''
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900">{bed.label}</span>
                        {hwLive && (
                          <span className="text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded">
                            ESP32
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                          bed.status === 'alert'
                            ? 'bg-rose-50 text-rose-700'
                            : patient
                              ? bed.status === 'routine'
                                ? 'bg-sky-50 text-sky-700'
                                : 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {bed.status === 'alert' ? 'Alert' : patient ? (bed.status === 'routine' ? 'Routine' : 'Stable') : 'Vacant'}
                      </span>
                    </div>

                    {patient ? (
                      <>
                        <div>
                          <p className="text-sm font-bold text-slate-900 truncate">{patient.name}</p>
                          <p className="text-[11px] text-slate-500 line-clamp-1">{patient.condition}</p>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-200/60 text-center">
                          <div className="skeuo-well rounded-md py-1.5">
                            <span className="block text-[10px] text-slate-400">HR</span>
                            <span className="text-xs font-mono font-semibold text-slate-800">
                              {patient.vitals.heartRate > 0 ? patient.vitals.heartRate : '--'}
                            </span>
                          </div>
                          <div className="skeuo-well rounded-md py-1.5">
                            <span className="block text-[10px] text-slate-400">SpO₂</span>
                            <span className="text-xs font-mono font-semibold text-emerald-700">
                              {patient.vitals.spo2 > 0 ? `${patient.vitals.spo2}%` : '--'}
                            </span>
                          </div>
                          <div className="skeuo-well rounded-md py-1.5">
                            <span className="block text-[10px] text-slate-400">Temp</span>
                            <span className="text-xs font-mono font-semibold text-slate-800">
                              {patient.vitals.temperature > 0 ? `${patient.vitals.temperature}°` : '--'}
                            </span>
                          </div>
                        </div>

                        {bedAlert && (
                          <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-100 rounded-md px-2 py-1 truncate">
                            {bedAlert.title}
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="py-5 text-center text-xs text-slate-400">
                        Ready for patient intake
                      </div>
                    )}
                  </div>

                  {patient ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onFocusInDashboard(bed.id)}
                        className="py-1.5 px-2 rounded-lg text-xs font-medium skeuo-btn-primary btn-anim-fly flex items-center justify-center gap-1.5"
                      >
                        <span className="btn-fly-circle">
                          <ArrowUpRight className="w-3 h-3 btn-fly-icon" />
                          <ArrowUpRight className="w-3 h-3 btn-fly-icon btn-fly-icon-copy" />
                        </span>
                        <span>Live Feed</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenBedModal(bed)}
                        className="py-1.5 px-2 rounded-lg text-xs font-medium skeuo-btn btn-anim-skew text-slate-700"
                      >
                        EMR Chart
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenBedModal(bed)}
                      className="w-full py-1.5 px-2 rounded-lg text-xs font-medium skeuo-btn btn-anim-skew text-slate-700 flex items-center justify-center gap-1.5"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Admit Patient
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};
