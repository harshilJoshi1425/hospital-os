import React, { useMemo, useState } from 'react';
import { Bed, BillingItem, EmergencyAlert, FacilityScale, MedicineLog, Patient, PaymentRecord } from '../types';
import { googleSheetsService } from '../services/googleSheetsService';
import { MedicineLogsPanel } from '../CloudPanels';
import {
  BedDouble,
  Check,
  CreditCard,
  Download,
  IndianRupee,
  LogOut,
  MapPin,
  Phone,
  Pill,
  Plus,
  ShieldAlert,
  UserPlus,
  X,
} from 'lucide-react';

interface AdminPortalProps {
  activeTab: string;
  facilityScale: FacilityScale;
  beds: Bed[];
  patients: Patient[];
  alerts: EmergencyAlert[];
  medicineLogs: MedicineLog[];
  onSelectBedForAdmit: (bed: Bed) => void;
  onUpdatePatient: (patientId: string, updates: Partial<Patient>) => void;
  onDischargePatient: (patientId: string, bedId: string) => void;
  onAcknowledgeAlert: (alertId: string) => void;
}

const formatInr = (val: number) => `₹${Math.max(0, Math.round(val)).toLocaleString('en-IN')}`;

export const AdminPortal: React.FC<AdminPortalProps> = ({
  activeTab,
  facilityScale,
  beds,
  patients,
  alerts,
  medicineLogs,
  onSelectBedForAdmit,
  onUpdatePatient,
  onDischargePatient,
  onAcknowledgeAlert,
}) => {
  const [editingPatientId, setEditingPatientId] = useState<string | null>(null);
  const [chargeDesc, setChargeDesc] = useState('');
  const [chargeCat, setChargeCat] = useState<BillingItem['category']>('Bed & Nursing');
  const [chargeAmt, setChargeAmt] = useState<number>(1500);
  const [payAmt, setPayAmt] = useState<number>(2000);
  const [payMethod, setPayMethod] = useState<PaymentRecord['method']>('UPI');
  const [payRef, setPayRef] = useState('');

  const [savedNotice, setSavedNotice] = useState(false);
  const [editAddress, setEditAddress] = useState('');
  const [editContactName, setEditContactName] = useState('');
  const [editContactPhone, setEditContactPhone] = useState('');
  const [editPin, setEditPin] = useState('');
  const [editInsurance, setEditInsurance] = useState('');

  const visibleBeds = useMemo(
    () => (facilityScale === 'home-clinic' ? beds.slice(0, 4) : beds),
    [beds, facilityScale]
  );

  const visiblePatients = useMemo(
    () => patients.filter((p) => visibleBeds.some((b) => b.id === p.bedId)),
    [patients, visibleBeds]
  );

  const activeAlerts = alerts.filter((a) => !a.handled);

  const financialTotals = useMemo(() => {
    return visiblePatients.reduce(
      (acc, p) => {
        const billed = p.billing?.totalBilled ?? 0;
        const paid = p.billing?.amountPaid ?? 0;
        acc.billed += billed;
        acc.paid += paid;
        acc.due += Math.max(0, billed - paid);
        return acc;
      },
      { billed: 0, paid: 0, due: 0 }
    );
  }, [visiblePatients]);

  const editingPatient = patients.find((p) => p.id === editingPatientId) || null;
  const editingBed = editingPatient ? beds.find((b) => b.id === editingPatient.bedId) : undefined;

  const openPatientEditor = (p: Patient) => {
    setEditingPatientId(p.id);
    setEditAddress(p.address || '');
    setEditContactName(p.emergencyContactName || '');
    setEditContactPhone(p.emergencyContactPhone || '');
    setEditPin(p.familyPin || '1234');
    setEditInsurance(p.billing?.insuranceProvider || '');
    setChargeDesc('');
    setChargeAmt(1500);
    setPayAmt(Math.max(500, (p.billing?.totalBilled ?? 0) - (p.billing?.amountPaid ?? 0)));
    setPayRef('');
  };

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPatient) return;
    const prevBilling = editingPatient.billing ?? { totalBilled: 0, amountPaid: 0, items: [], payments: [] };
    onUpdatePatient(editingPatient.id, {
      address: editAddress.trim(),
      emergencyContactName: editContactName.trim(),
      emergencyContactPhone: editContactPhone.trim(),
      familyPin: editPin.trim() || '1234',
      billing: {
        ...prevBilling,
        insuranceProvider: editInsurance.trim() || undefined,
      },
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleAddCharge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPatient || !chargeDesc.trim() || chargeAmt <= 0) return;
    const prev = editingPatient.billing ?? { totalBilled: 0, amountPaid: 0, items: [], payments: [] };
    const newItem: BillingItem = {
      id: `bi-${Date.now()}`,
      description: chargeDesc.trim(),
      category: chargeCat,
      amount: Number(chargeAmt),
      addedAt: new Date().toISOString().slice(0, 10),
    };
    onUpdatePatient(editingPatient.id, {
      billing: {
        ...prev,
        totalBilled: prev.totalBilled + newItem.amount,
        items: [newItem, ...prev.items],
      },
    });
    setChargeDesc('');
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPatient || payAmt <= 0) return;
    const prev = editingPatient.billing ?? { totalBilled: 0, amountPaid: 0, items: [], payments: [] };
    const newPay: PaymentRecord = {
      id: `pay-${Date.now()}`,
      amount: Number(payAmt),
      method: payMethod,
      reference: payRef.trim() || undefined,
      paidAt: new Date().toLocaleString(),
      recordedBy: 'Admin Office',
    };
    onUpdatePatient(editingPatient.id, {
      billing: {
        ...prev,
        amountPaid: prev.amountPaid + newPay.amount,
        payments: [newPay, ...prev.payments],
      },
    });
    setPayRef('');
  };

  const exportBillingCsv = () => {
    googleSheetsService.downloadCsv(
      `hospitalos-billing-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Bed', 'Patient', 'Condition', 'Address', 'Emergency Contact', 'Phone', 'Family PIN', 'Total Billed', 'Amount Paid', 'Balance Due'],
      visiblePatients.map((p) => {
        const billed = p.billing?.totalBilled ?? 0;
        const paid = p.billing?.amountPaid ?? 0;
        return [
          `BED ${p.bedId.padStart(2, '0')}`,
          p.name,
          p.condition,
          p.address ?? '',
          p.emergencyContactName ?? '',
          p.emergencyContactPhone ?? '',
          p.familyPin ?? '1234',
          billed,
          paid,
          Math.max(0, billed - paid),
        ];
      })
    );
  };

  const renderEditModal = () => {
    if (!editingPatient) return null;
    const billing = editingPatient.billing ?? { totalBilled: 0, amountPaid: 0, items: [], payments: [] };
    const due = Math.max(0, billing.totalBilled - billing.amountPaid);

    return (
      <div className="fixed inset-0 bg-teal-950/20 backdrop-blur-md flex items-center justify-center z-50 p-4" onClick={() => setEditingPatientId(null)}>
        <div
          className="glass-surface rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="bg-gradient-to-r from-[#0f766e] via-[#0d9488] to-[#0284c7] text-white px-5 py-4 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono bg-white/15 px-2 py-0.5 rounded font-semibold">
                  {editingBed?.label || `BED ${editingPatient.bedId}`}
                </span>
                <span className="text-[11px] font-mono text-emerald-200">
                  Family Login: {editingBed?.label || `BED ${editingPatient.bedId}`} · PIN {editingPatient.familyPin || '1234'}
                </span>
              </div>
              <h3 className="text-base font-bold mt-1">{editingPatient.name} — Admin &amp; Billing Desk</h3>
            </div>
            <button onClick={() => setEditingPatientId(null)} className="p-1.5 hover:bg-white/10 rounded-lg btn-anim-icon-pop hover:rotate-90">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 bg-white/40 grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Address, Contact, PIN & Discharge */}
            <div className="lg:col-span-5 space-y-4">
              <form onSubmit={handleSaveDetails} className="glass-surface rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-200/60 pb-2">
                  Patient Addressing & Family Login
                </h4>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Residential Address</label>
                  <textarea
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full text-xs p-2 skeuo-input rounded-lg h-16 resize-none outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Emergency Contact</label>
                    <input
                      type="text"
                      value={editContactName}
                      onChange={(e) => setEditContactName(e.target.value)}
                      className="w-full text-xs p-2 skeuo-input rounded-lg outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Contact Phone</label>
                    <input
                      type="text"
                      value={editContactPhone}
                      onChange={(e) => setEditContactPhone(e.target.value)}
                      className="w-full text-xs p-2 skeuo-input rounded-lg outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Family Bed PIN</label>
                    <input
                      type="text"
                      value={editPin}
                      onChange={(e) => setEditPin(e.target.value)}
                      className="w-full text-xs font-mono p-2 skeuo-input rounded-lg outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Insurance (Optional)</label>
                    <input
                      type="text"
                      value={editInsurance}
                      onChange={(e) => setEditInsurance(e.target.value)}
                      placeholder="Self-Pay / Star Health"
                      className="w-full text-xs p-2 skeuo-input rounded-lg outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 skeuo-btn-primary btn-anim-orbit text-xs font-semibold rounded-lg"
                >
                  <span className="btn-orbit-rim" aria-hidden="true" />
                  <span>{savedNotice ? 'Saved to Cloud!' : 'Save Addressing & PIN Changes'}</span>
                </button>
              </form>

              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Discharge ${editingPatient.name} and vacate ${editingBed?.label}?`)) {
                    onDischargePatient(editingPatient.id, editingPatient.bedId);
                    setEditingPatientId(null);
                  }
                }}
                className="w-full py-2.5 skeuo-btn btn-anim-skew-rose text-rose-700 rounded-xl text-xs font-bold flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Discharge Patient & Reset {editingBed?.label}
              </button>
            </div>

            {/* Right: Billing & Payments */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="skeuo-well rounded-xl p-3">
                  <p className="text-[9px] font-mono text-slate-400">TOTAL BILLED</p>
                  <p className="text-lg font-bold text-slate-800">{formatInr(billing.totalBilled)}</p>
                </div>
                <div className="skeuo-well rounded-xl p-3">
                  <p className="text-[9px] font-mono text-emerald-600">AMOUNT PAID</p>
                  <p className="text-lg font-bold text-emerald-700">{formatInr(billing.amountPaid)}</p>
                </div>
                <div className="skeuo-well rounded-xl p-3">
                  <p className="text-[9px] font-mono text-slate-400">BALANCE DUE</p>
                  <p className={`text-lg font-bold ${due > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {due > 0 ? formatInr(due) : 'SETTLED'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Add Charge */}
                <form onSubmit={handleAddCharge} className="glass-surface rounded-xl p-3.5 space-y-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-600 flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5 text-blue-600" /> Add Billable Charge
                  </p>
                  <input
                    type="text"
                    required
                    value={chargeDesc}
                    onChange={(e) => setChargeDesc(e.target.value)}
                    placeholder="e.g. Daily Bed & Nursing, Lab Test"
                    className="w-full text-xs p-2 skeuo-input rounded-lg outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={chargeCat}
                      onChange={(e) => setChargeCat(e.target.value as BillingItem['category'])}
                      className="text-xs p-2 skeuo-input rounded-lg outline-none"
                    >
                      <option value="Bed & Nursing">Bed & Nursing</option>
                      <option value="Medication">Medication</option>
                      <option value="Diagnostics">Diagnostics</option>
                      <option value="Procedure">Procedure</option>
                      <option value="Misc">Misc</option>
                    </select>
                    <input
                      type="number"
                      min="1"
                      required
                      value={chargeAmt}
                      onChange={(e) => setChargeAmt(Number(e.target.value))}
                      className="text-xs font-mono p-2 skeuo-input rounded-lg outline-none"
                    />
                  </div>
                  <button type="submit" className="w-full py-1.5 skeuo-btn-primary btn-anim-skew-light text-xs font-semibold rounded-lg">
                    + Add Charge to Bill
                  </button>
                </form>

                {/* Record Payment */}
                <form onSubmit={handleRecordPayment} className="glass-surface rounded-xl p-3.5 space-y-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-600 flex items-center gap-1">
                    <CreditCard className="w-3.5 h-3.5 text-emerald-600" /> Record Payment (Updates Family View)
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min="1"
                      required
                      value={payAmt}
                      onChange={(e) => setPayAmt(Number(e.target.value))}
                      placeholder="Amount ₹"
                      className="text-xs font-mono p-2 skeuo-input rounded-lg outline-none"
                    />
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as PaymentRecord['method'])}
                      className="text-xs p-2 skeuo-input rounded-lg outline-none"
                    >
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                      <option value="Card">Card</option>
                      <option value="Insurance">Insurance</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="Receipt / UPI Ref (optional)"
                    className="w-full text-xs p-2 skeuo-input rounded-lg outline-none"
                  />
                  <button type="submit" className="w-full py-1.5 skeuo-btn-emerald btn-anim-jello text-xs font-bold rounded-lg">
                    ✓ Confirm Payment
                  </button>
                </form>
              </div>

              {/* Ledger History */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-3 max-h-44 overflow-y-auto">
                  <p className="text-[10px] font-mono uppercase text-slate-400 mb-2">Itemized Charges ({billing.items.length})</p>
                  <div className="divide-y divide-slate-100 text-xs">
                    {billing.items.map((item) => (
                      <div key={item.id} className="py-1.5 flex justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-700">{item.description}</p>
                          <p className="text-[10px] text-slate-400">{item.category} · {item.addedAt}</p>
                        </div>
                        <span className="font-mono font-bold text-slate-700 shrink-0">{formatInr(item.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-3 max-h-44 overflow-y-auto">
                  <p className="text-[10px] font-mono uppercase text-slate-400 mb-2">Payments Received ({billing.payments.length})</p>
                  <div className="divide-y divide-slate-100 text-xs">
                    {billing.payments.map((pay) => (
                      <div key={pay.id} className="py-1.5 flex justify-between gap-2">
                        <div>
                          <p className="font-semibold text-emerald-700">{pay.method} {pay.reference ? `(${pay.reference})` : ''}</p>
                          <p className="text-[10px] text-slate-400">{pay.paidAt}</p>
                        </div>
                        <span className="font-mono font-bold text-emerald-700 shrink-0">+{formatInr(pay.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (activeTab === 'admin-billing') {
    return (
      <div className="p-5 space-y-4 h-full overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-slate-800">Billing & Payment Desk</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes sync immediately to Firestore and the Family Bed Portal.
            </p>
          </div>
          <button
            onClick={exportBillingCsv}
            data-tooltip="Download CSV"
            className="text-xs font-semibold skeuo-btn-emerald btn-anim-swap px-3.5 py-2 rounded-lg"
          >
            <span className="btn-swap-viewport">
              <span className="btn-swap-text">
                <Download className="w-3.5 h-3.5" /> Export Billing CSV
              </span>
              <span className="btn-swap-icon" aria-hidden="true">
                <Download className="w-4 h-4" />
              </span>
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="glass-surface rounded-xl p-4">
            <p className="text-[10px] font-mono text-slate-400">TOTAL HOSPITAL BILLED</p>
            <p className="text-2xl font-bold text-slate-800 mt-1">{formatInr(financialTotals.billed)}</p>
          </div>
          <div className="glass-surface rounded-xl p-4">
            <p className="text-[10px] font-mono text-emerald-600">COLLECTED PAYMENTS</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">{formatInr(financialTotals.paid)}</p>
          </div>
          <div className="glass-surface rounded-xl p-4">
            <p className="text-[10px] font-mono text-amber-600">OUTSTANDING BALANCE</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{formatInr(financialTotals.due)}</p>
          </div>
        </div>

        <div className="glass-surface rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-[10px] font-mono text-slate-500 uppercase">
                <th className="px-4 py-3">Bed Login</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Address & Contact</th>
                <th className="px-4 py-3">Total Bill</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visiblePatients.map((p) => {
                const billed = p.billing?.totalBilled ?? 0;
                const paid = p.billing?.amountPaid ?? 0;
                const due = Math.max(0, billed - paid);
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-indigo-700">
                      BED {p.bedId.padStart(2, '0')}
                      <span className="block text-[9px] text-slate-400 font-normal">PIN: {p.familyPin || '1234'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800">{p.name}</p>
                      <p className="text-[10px] text-slate-400">{p.age}y · {p.gender}</p>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className="text-slate-600 truncate">{p.address || '-'}</p>
                      <p className="text-[10px] text-slate-400 font-mono">{p.emergencyContactName} {p.emergencyContactPhone}</p>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold">{formatInr(billed)}</td>
                    <td className="px-4 py-3 font-mono font-bold text-emerald-700">{formatInr(paid)}</td>
                    <td className="px-4 py-3 font-mono font-bold">
                      <span className={`px-2 py-0.5 rounded text-[10px] ${due > 0 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {due > 0 ? formatInr(due) : 'PAID'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => openPatientEditor(p)}
                        className="text-xs font-semibold skeuo-btn-primary btn-anim-skew-light px-3 py-1.5 rounded-lg"
                      >
                        Manage Bill / Pay
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {renderEditModal()}
      </div>
    );
  }

  if (activeTab === 'patients') {
    return (
      <div className="p-5 space-y-4 h-full overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-slate-800">Admissions & Patient Addressing</h2>
            <p className="text-xs text-slate-500 mt-0.5">Each occupied bed automatically maps to a Family Portal login using its Bed Name.</p>
          </div>
          <span className="text-xs font-mono bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg border border-indigo-200">
            {visiblePatients.length} Active Patients
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visiblePatients.map((p) => {
            const billed = p.billing?.totalBilled ?? 0;
            const paid = p.billing?.amountPaid ?? 0;
            return (
              <div key={p.id} className="glass-surface rounded-xl p-4 space-y-2.5">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-bold bg-gradient-to-r from-teal-600 to-cyan-600 text-white px-2 py-0.5 rounded">
                        BED {p.bedId.padStart(2, '0')}
                      </span>
                      <span className="font-mono text-[10px] skeuo-well text-indigo-700 px-2 py-0.5 rounded">
                        PIN: {p.familyPin || '1234'}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-800 mt-1.5">{p.name}</h3>
                    <p className="text-[11px] text-slate-500">{p.age} yrs · {p.gender} · Admitted {p.admittedAt}</p>
                  </div>
                  <button
                    onClick={() => openPatientEditor(p)}
                    className="text-[11px] font-semibold skeuo-btn btn-anim-skew text-slate-700 px-2.5 py-1.5 rounded-lg"
                  >
                    Edit / Bill
                  </button>
                </div>
                <p className="text-xs text-slate-700 font-medium">{p.condition}</p>
                <div className="text-[11px] text-slate-500 space-y-1 pt-1 border-t border-slate-100">
                  <p className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" /> {p.address || 'No address recorded'}</p>
                  <p className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" /> {p.emergencyContactName || 'Guardian'} · {p.emergencyContactPhone || '-'}</p>
                  <p className="flex items-center gap-1.5 font-mono text-emerald-700 font-bold">
                    <IndianRupee className="w-3.5 h-3.5 shrink-0" /> Paid {formatInr(paid)} of {formatInr(billed)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
        {renderEditModal()}
      </div>
    );
  }

  if (activeTab === 'meds') {
    return (
      <div className="p-5 space-y-4 h-full overflow-y-auto">
        <div>
          <h2 className="text-lg font-black text-slate-800">Medication Schedules & Timings</h2>
          <p className="text-xs text-slate-500 mt-0.5">Live tracking of scheduled medication times and nursing sign-off records.</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-[10px] font-mono text-slate-500 uppercase">
                <th className="px-4 py-3">Bed</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Medication</th>
                <th className="px-4 py-3">Dosage</th>
                <th className="px-4 py-3">Scheduled Time</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visiblePatients.flatMap((p) =>
                p.medications.map((m, idx) => (
                  <tr key={`${p.id}-${idx}`}>
                    <td className="px-4 py-2.5 font-mono font-bold">BED {p.bedId.padStart(2, '0')}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-800">{p.name}</td>
                    <td className="px-4 py-2.5 flex items-center gap-1.5">
                      <Pill className="w-3.5 h-3.5 text-indigo-500" /> {m.name}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">{m.dosage}</td>
                    <td className="px-4 py-2.5 text-slate-600">{m.schedule}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                          m.status === 'given' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {m.status === 'given' ? `GIVEN ${m.administeredAt ? `(${m.administeredAt})` : ''}` : 'PENDING'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <MedicineLogsPanel logs={medicineLogs} />
      </div>
    );
  }

  // Default Admin Overview: Bed Grid + Admissions + Billing Snapshot + SOS Alerts + Meds Time Preview
  return (
    <div className="p-5 space-y-4 h-full overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-black text-slate-800">Admin Office & Admissions Console</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Click a vacant bed to admit & auto-assign its Bed Name family login, or click an occupied bed for billing & addressing.
          </p>
        </div>
        <span className="text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1.5 rounded-lg font-bold uppercase">
          Mode: {facilityScale.replace('-', ' ')} ({visibleBeds.length} Beds)
        </span>
      </div>

      {/* Live SOS Alert Banner for Front Desk Coordination */}
      {activeAlerts.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-rose-800 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600 animate-pulse" />
              ACTIVE SOS ALERTS ({activeAlerts.length})
            </span>
          </div>
          <div className="space-y-1.5">
            {activeAlerts.slice(0, 3).map((alert) => (
              <div key={alert.id} className="bg-white border border-rose-100 rounded-lg px-3 py-2 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-rose-700">{alert.bedId ? `BED ${alert.bedId.padStart(2, '0')}` : 'WARD'} · {alert.title}</span>
                  <span className="block text-[10px] text-slate-500">{alert.timestamp} · {alert.description}</span>
                </div>
                <button
                  onClick={() => onAcknowledgeAlert(alert.id)}
                  className="skeuo-btn-emerald btn-anim-skew-emerald btn-anim-sos-beacon text-[11px] font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" /> Acknowledge
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

              {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="glass-surface rounded-xl p-4 flex items-center justify-between">
          <div><p className="text-xs text-slate-500">Occupied Beds</p><strong className="text-xl text-slate-900 font-bold">{visiblePatients.length} / {visibleBeds.length}</strong></div>
          <div className="skeuo-socket bg-teal-50 text-teal-700 p-2.5 rounded-xl"><BedDouble className="w-5 h-5" /></div>
        </div>
        <div className="glass-surface rounded-xl p-4 flex items-center justify-between">
          <div><p className="text-xs text-slate-500">Active SOS Alerts</p><strong className="text-xl text-slate-900 font-bold">{activeAlerts.length}</strong></div>
          <div className="skeuo-socket bg-rose-50 text-rose-600 p-2.5 rounded-xl"><ShieldAlert className="w-5 h-5" /></div>
        </div>
        <div className="glass-surface rounded-xl p-4 flex items-center justify-between">
          <div><p className="text-xs text-slate-500">Collected Payments</p><strong className="text-xl text-emerald-700 font-bold">{formatInr(financialTotals.paid)}</strong></div>
          <div className="skeuo-socket bg-emerald-50 text-emerald-600 p-2.5 rounded-xl"><IndianRupee className="w-5 h-5" /></div>
        </div>
        <div className="glass-surface rounded-xl p-4 flex items-center justify-between">
          <div><p className="text-xs text-slate-500">Pending Dues</p><strong className="text-xl text-amber-600 font-bold">{formatInr(financialTotals.due)}</strong></div>
          <div className="skeuo-socket bg-amber-50 text-amber-600 p-2.5 rounded-xl"><CreditCard className="w-5 h-5" /></div>
        </div>
      </div>

      {/* Bed Management Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {visibleBeds.map((bed) => {
          const patient = patients.find((p) => p.id === bed.patientId);
          const billed = patient?.billing?.totalBilled ?? 0;
          const paid = patient?.billing?.amountPaid ?? 0;
          return (
            <button
              key={bed.id}
              onClick={() => (patient ? openPatientEditor(patient) : onSelectBedForAdmit(bed))}
              className={`text-left glass-surface btn-anim-card rounded-xl p-3.5 ${
                bed.status === 'alert' ? 'ring-2 ring-rose-300/80' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-black text-slate-700">{bed.label}</span>
                <span
                  className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded ${
                    patient
                      ? bed.status === 'alert'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {patient ? (bed.status === 'alert' ? 'SOS ALERT' : 'ADMITTED') : 'VACANT'}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">{bed.ward}</p>
              {patient ? (
                <div className="mt-3 space-y-1">
                  <p className="text-xs font-bold text-slate-800 truncate">{patient.name}</p>
                  <p className="text-[10px] text-slate-500 truncate">{patient.address || patient.condition}</p>
                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-[10px] font-mono">
                    <span className="text-indigo-600">PIN: {patient.familyPin || '1234'}</span>
                    <span className="text-emerald-700 font-bold">{formatInr(paid)} / {formatInr(billed)}</span>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-blue-600">
                  <UserPlus className="w-3.5 h-3.5" /> Admit Patient
                </div>
              )}
            </button>
          );
        })}
      </div>

      {renderEditModal()}
    </div>
  );
};
