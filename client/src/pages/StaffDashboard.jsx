import React, { useEffect, useState, useCallback } from 'react';
import { QrCode, Clock, MapPin, AlertTriangle, CheckCircle2, Shield, ClipboardList, Search, UserPlus } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { DashboardLayout } from '../components/layout/DashboardLayout.jsx';
import { GlassCard, NeonButton, StatCard, StatusBadge } from '../components/ui/GlassUI.jsx';
import { CameraQRScanner } from '../components/events/CameraQRScanner.jsx';
import { formatINR } from '../utils/format.js';

export function StaffDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [assignments, setAssignments] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [tab, setTab] = useState('scanner');
  const [incidentMsg, setIncidentMsg] = useState('');
  const [severity, setSeverity] = useState('medium');
  const [loading, setLoading] = useState(true);

  // Manual Counter Desk state
  const [lookupQuery, setLookupQuery] = useState('');
  const [counterTickets, setCounterTickets] = useState([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [issuingCounter, setIssuingCounter] = useState(false);
  const [issuedCounterResult, setIssuedCounterResult] = useState(null);
  const [counterForm, setCounterForm] = useState({
    tierId: '',
    fullName: '',
    phone: '+91 ',
    email: '',
    organizationOrRole: '',
    dietaryPreference: 'Veg',
    kitSize: 'L',
    quantity: 1,
    collectionMode: 'cash_at_counter',
    counterNotes: '',
    admitNow: true
  });

  const loadAssignments = useCallback(async () => {
    try {
      const res = await apiRequest('/staff/my-assignments');
      const list = res.assignments || [];
      setAssignments(list);
      if (list.length && !selectedId) {
        setSelectedId(list[0]._id);
      }
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedId, toast]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const activeAssignment = assignments.find((a) => a._id === selectedId) || assignments[0];
  const eventTiers = activeAssignment?.event?.ticketTiers || [];
  const selectedCounterTier = eventTiers.find((t) => String(t._id) === String(counterForm.tierId)) || eventTiers[0];
  const counterSubtotal =
    counterForm.collectionMode === 'complimentary_vip'
      ? 0
      : (selectedCounterTier?.price || 0) * (Number(counterForm.quantity) || 1);
  const organizerPayoutTarget = activeAssignment?.organizer?.bankDetails?.upiId
    ? `${activeAssignment.organizer.organization || activeAssignment.organizer.name} (${activeAssignment.organizer.bankDetails.upiId})`
    : activeAssignment?.organizer?.bankDetails?.bankName
      ? `${activeAssignment.organizer.organization || activeAssignment.organizer.name} (${activeAssignment.organizer.bankDetails.bankName})`
      : `${activeAssignment?.organizer?.organization || activeAssignment?.organizer?.name || 'Event Organizer'} Direct Account`;

  useEffect(() => {
    if (eventTiers.length && !counterForm.tierId) {
      setCounterForm((prev) => ({ ...prev, tierId: eventTiers[0]._id }));
    }
  }, [eventTiers, counterForm.tierId]);

  const loadCounterLookup = useCallback(
    async (overrideQ) => {
      if (!activeAssignment?.event?._id) return;
      setLookupLoading(true);
      try {
        const qVal = overrideQ !== undefined ? overrideQ : lookupQuery;
        const res = await apiRequest(
          `/staff/counter-lookup?eventId=${activeAssignment.event._id}&q=${encodeURIComponent(qVal)}`
        );
        setCounterTickets(res.tickets || []);
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        setLookupLoading(false);
      }
    },
    [activeAssignment?.event?._id, lookupQuery, toast]
  );

  useEffect(() => {
    if (tab === 'counter' && activeAssignment?.event?._id) {
      loadCounterLookup();
    }
  }, [tab, activeAssignment?.event?._id, loadCounterLookup]);

  const updateDutyStatus = async (status) => {
    if (!activeAssignment) return;
    try {
      await apiRequest(`/staff/${activeAssignment._id}`, {
        method: 'PATCH',
        body: { status }
      });
      toast(`Shift status updated to ${status.replace('_', ' ')}`, 'success');
      loadAssignments();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const handleReportIncident = async (e) => {
    e.preventDefault();
    if (!activeAssignment || !incidentMsg.trim()) return;
    try {
      await apiRequest(`/staff/${activeAssignment._id}/incidents`, {
        method: 'POST',
        body: { message: incidentMsg, severity }
      });
      setIncidentMsg('');
      toast('Gate incident logged and organizer notified.', 'success');
      loadAssignments();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const handleCounterCheckIn = async (ticketCode) => {
    try {
      const res = await apiRequest('/tickets/check-in', {
        method: 'POST',
        body: {
          codeOrPayload: ticketCode,
          eventId: activeAssignment?.event?._id,
          gateName: activeAssignment?.assignedGate || 'Manual Counter'
        }
      });
      toast(res.message || 'Guest checked in at counter!', 'success');
      loadCounterLookup();
      loadAssignments();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const handleManualCounterIssue = async (e) => {
    e.preventDefault();
    if (!activeAssignment?.event?._id) return;
    setIssuingCounter(true);
    try {
      const res = await apiRequest('/staff/counter-issue', {
        method: 'POST',
        body: {
          eventId: activeAssignment.event._id,
          ...counterForm
        }
      });
      setIssuedCounterResult({ ...res.ticket, billingSummary: res.billingSummary });
      toast(
        `Counter pass ${res.ticket.ticketCode} issued (GST Excluded • Routed to Organizer)!`,
        'success'
      );
      setCounterForm((prev) => ({
        ...prev,
        fullName: '',
        phone: '+91 ',
        email: '',
        organizationOrRole: '',
        counterNotes: ''
      }));
      loadCounterLookup('');
      loadAssignments();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setIssuingCounter(false);
    }
  };

  const totalCheckIns = assignments.reduce((s, a) => s + (a.checkInsProcessed || 0), 0);

  return (
    <DashboardLayout
      role={user?.role}
      title="Ground Staff Gate Operations"
      subtitle={user?.organization || 'On-Site Operations'}
      activeTab={tab}
      onTabChange={setTab}
      navItems={[
        { id: 'scanner', label: 'Camera QR Gate Scanner', icon: QrCode },
        { id: 'counter', label: 'Manual Counter Desk', icon: ClipboardList },
        { id: 'shifts', label: 'My Shifts & Incidents', icon: AlertTriangle, badge: assignments.length }
      ]}
      actions={
        activeAssignment && (
          <div className="flex flex-wrap items-center gap-2">
            {['active', 'on_break', 'off_duty'].map((st) => (
              <button
                key={st}
                onClick={() => updateDutyStatus(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  activeAssignment.status === st
                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                    : 'bg-white border-[#E4E4E7] text-[#71717A]'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>
        )
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard icon={Shield} label="Assigned Events" value={assignments.length} subtext="Active gate duties" accent="cyan" />
        <StatCard icon={CheckCircle2} label="Check-Ins Processed" value={totalCheckIns} subtext="Verified at gate & counter" accent="emerald" />
        <StatCard
          icon={Clock}
          label="Current Counter / Gate"
          value={activeAssignment?.assignedGate?.split('-')[0]?.trim() || 'Unassigned'}
          subtext={activeAssignment ? `${activeAssignment.shiftStart} – ${activeAssignment.shiftEnd}` : 'No active shift'}
          accent="amber"
        />
      </div>

      {loading ? (
        <div className="bg-white border border-[#E4E4E7] rounded-2xl h-64 animate-pulse" />
      ) : !activeAssignment ? (
        <GlassCard className="p-10 text-center space-y-2">
          <p className="text-lg font-bold text-[#18181B]">No Active Shift Assignments</p>
          <p className="text-xs text-[#71717A]">An Event Organizer or Super Admin must assign you to an event gate or counter before operations begin.</p>
        </GlassCard>
      ) : (
        <>
          <GlassCard className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <img
                src={activeAssignment.event?.coverImage || '/images/events/ai-summit-bengaluru.jpg'}
                alt={activeAssignment.event?.title}
                className="w-16 h-12 rounded-xl object-cover border border-[#E4E4E7]"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge color="emerald">{activeAssignment.employeeCode}</StatusBadge>
                  <StatusBadge color="violet">{activeAssignment.staffRole}</StatusBadge>
                </div>
                <p className="font-bold text-[#18181B] mt-1">{activeAssignment.event?.title}</p>
                <p className="text-xs text-[#71717A] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#065F46]" /> {activeAssignment.assignedGate}
                </p>
              </div>
            </div>

            {assignments.length > 1 && (
              <select
                value={activeAssignment._id}
                onChange={(e) => setSelectedId(e.target.value)}
                className="glass-input rounded-xl px-3.5 py-2 text-xs"
              >
                {assignments.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.event?.title} ({a.assignedGate})
                  </option>
                ))}
              </select>
            )}
          </GlassCard>

          {tab === 'scanner' && (
            <GlassCard className="p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#18181B] font-display flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#065F46]" /> Live Camera QR Verification &amp; Gate Admission
              </h2>
              <CameraQRScanner
                eventId={activeAssignment.event?._id}
                gateName={activeAssignment.assignedGate}
                onCheckedIn={loadAssignments}
              />
            </GlassCard>
          )}

          {tab === 'counter' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Real-world Manual Counter Walk-In Pass Form */}
              <GlassCard className="lg:col-span-5 p-6 space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-[#18181B] font-display flex items-center gap-2">
                    <UserPlus className="w-5 h-5 text-[#065F46]" /> Manual Box-Office Counter Form
                  </h2>
                  <p className="text-xs text-[#71717A] mt-0.5">
                    Collect walk-in delegate details at {activeAssignment.assignedGate} to issue an instant verified pass.
                  </p>
                </div>

                <form onSubmit={handleManualCounterIssue} className="space-y-3 text-xs">
                  <div>
                    <label className="font-semibold text-[#18181B] block mb-1">Guest Full Name *</label>
                    <input
                      required
                      value={counterForm.fullName}
                      onChange={(e) => setCounterForm({ ...counterForm, fullName: e.target.value })}
                      placeholder="Aarav Deshmukh"
                      className="glass-input w-full rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold text-[#18181B] block mb-1">Mobile Phone (+91) *</label>
                      <input
                        required
                        value={counterForm.phone}
                        onChange={(e) => setCounterForm({ ...counterForm, phone: e.target.value })}
                        placeholder="+91 98200 11223"
                        className="glass-input w-full rounded-xl px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#18181B] block mb-1">Email (for QR delivery)</label>
                      <input
                        type="email"
                        value={counterForm.email}
                        onChange={(e) => setCounterForm({ ...counterForm, email: e.target.value })}
                        placeholder="guest@company.in"
                        className="glass-input w-full rounded-xl px-3 py-2"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold text-[#18181B] block mb-1">Pass Tier</label>
                      <select
                        value={counterForm.tierId}
                        onChange={(e) => setCounterForm({ ...counterForm, tierId: e.target.value })}
                        className="glass-input w-full rounded-xl px-3 py-2"
                      >
                        {eventTiers.map((t) => (
                          <option key={t._id} value={t._id}>
                            {t.name} ({formatINR(t.price)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold text-[#18181B] block mb-1">Passes (Max 4)</label>
                      <select
                        value={counterForm.quantity}
                        onChange={(e) => setCounterForm({ ...counterForm, quantity: Number(e.target.value) })}
                        className="glass-input w-full rounded-xl px-3 py-2 font-mono"
                      >
                        {[1, 2, 3, 4].map((q) => <option key={q} value={q}>{q}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="font-semibold text-[#18181B] block mb-1">Collection</label>
                      <select
                        value={counterForm.collectionMode}
                        onChange={(e) => setCounterForm({ ...counterForm, collectionMode: e.target.value })}
                        className="glass-input w-full rounded-xl px-2.5 py-2"
                      >
                        <option value="cash_at_counter">Cash Counter</option>
                        <option value="counter_upi">Counter UPI</option>
                        <option value="complimentary_vip">Complimentary VIP</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold text-[#18181B] block mb-1">Meal</label>
                      <select
                        value={counterForm.dietaryPreference}
                        onChange={(e) => setCounterForm({ ...counterForm, dietaryPreference: e.target.value })}
                        className="glass-input w-full rounded-xl px-2.5 py-2"
                      >
                        {['Veg', 'Non-Veg', 'Jain', 'Vegan', 'None'].map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold text-[#18181B] block mb-1">Kit Size</label>
                      <select
                        value={counterForm.kitSize}
                        onChange={(e) => setCounterForm({ ...counterForm, kitSize: e.target.value })}
                        className="glass-input w-full rounded-xl px-2.5 py-2 font-mono"
                      >
                        {['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  </div>
                  <input
                    value={counterForm.organizationOrRole}
                    onChange={(e) => setCounterForm({ ...counterForm, organizationOrRole: e.target.value })}
                    placeholder="Organization / Designation (Optional)"
                    className="glass-input w-full rounded-xl px-3.5 py-2"
                  />
                  <input
                    value={counterForm.counterNotes}
                    onChange={(e) => setCounterForm({ ...counterForm, counterNotes: e.target.value })}
                    placeholder="Accessibility / Counter notes"
                    className="glass-input w-full rounded-xl px-3.5 py-2"
                  />
                  <label className="flex items-center gap-2 text-xs text-[#18181B] cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={counterForm.admitNow}
                      onChange={(e) => setCounterForm({ ...counterForm, admitNow: e.target.checked })}
                      className="w-4 h-4 accent-[#065F46]"
                    />
                    Admit delegate &amp; mark Checked-In immediately at counter
                  </label>
                  <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7] space-y-1 text-[11px]">
                    <div className="flex justify-between text-[#71717A]">
                      <span>Pass Total ({counterForm.quantity} × {selectedCounterTier?.name || 'Pass'})</span>
                      <span className="font-mono text-[#18181B]">{formatINR(counterSubtotal)}</span>
                    </div>
                    <div className="flex justify-between text-[#065F46] font-semibold">
                      <span>GST (Counter Booking Exemption)</span>
                      <span className="font-mono">₹0 (Excluded)</span>
                    </div>
                    <div className="flex justify-between text-[#71717A]">
                      <span>Platform / Treasury Fee</span>
                      <span className="font-mono">₹0</span>
                    </div>
                    <div className="pt-1.5 mt-1 border-t border-[#E4E4E7] flex justify-between items-center font-bold text-[#18181B]">
                      <span>Payable &rarr; Organizer Account</span>
                      <span className="font-mono text-sm text-[#065F46]">{formatINR(counterSubtotal)}</span>
                    </div>
                    <p className="text-[10px] text-[#71717A] pt-0.5 truncate">
                      Direct Route: <span className="font-mono text-[#18181B]">{organizerPayoutTarget}</span>
                    </p>
                  </div>
                  <NeonButton type="submit" variant="emerald" className="w-full" disabled={issuingCounter}>
                    <ClipboardList className="w-4 h-4" />
                    {issuingCounter ? 'Issuing Pass...' : `Issue Counter Pass (${formatINR(counterSubtotal)})`}
                  </NeonButton>
                </form>

                {issuedCounterResult && (
                  <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center gap-3 text-xs">
                    {issuedCounterResult.qrDataUrl && (
                      <img src={issuedCounterResult.qrDataUrl} alt="Issued QR" className="w-16 h-16 rounded-lg bg-white p-1 border border-[#A7F3D0]" />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-[#065F46]">Pass Issued: {issuedCounterResult.ticketCode}</p>
                      <p className="text-[#18181B] truncate">{issuedCounterResult.guestDetails?.[0]?.fullName}</p>
                      <p className="font-mono text-[#71717A]">{issuedCounterResult.tierName} • {formatINR(issuedCounterResult.totalPaid)}</p>
                      <p className="text-[10px] text-[#065F46] font-semibold mt-0.5 truncate">
                        GST ₹0 • Redirected to {issuedCounterResult.billingSummary?.routedTo || organizerPayoutTarget}
                      </p>
                    </div>
                  </div>
                )}
              </GlassCard>

              {/* Right: Counter Delegate Lookup & Instant Gate Check-In */}
              <GlassCard className="lg:col-span-7 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#18181B] font-display flex items-center gap-2">
                      <Search className="w-5 h-5 text-[#065F46]" /> Counter Attendee Lookup &amp; Check-In
                    </h2>
                    <p className="text-xs text-[#71717A]">Search guests by Ticket Code, Full Name, Phone, Email, or Seat</p>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    loadCounterLookup();
                  }}
                  className="flex gap-2"
                >
                  <input
                    value={lookupQuery}
                    onChange={(e) => setLookupQuery(e.target.value)}
                    placeholder="Enter AETH code, guest name, phone, or seat..."
                    className="glass-input flex-1 rounded-xl px-4 py-2 text-sm"
                  />
                  <NeonButton type="submit" variant="cyan" size="sm">
                    <Search className="w-3.5 h-3.5" /> Lookup
                  </NeonButton>
                </form>

                <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                  {lookupLoading ? (
                    <div className="h-32 rounded-xl bg-[#FAF9F6] animate-pulse" />
                  ) : counterTickets.length === 0 ? (
                    <p className="text-xs text-[#71717A] py-8 text-center">No passes matched this search query.</p>
                  ) : (
                    counterTickets.map((t) => {
                      const primaryGuest = t.guestDetails?.[0];
                      const guestName = primaryGuest?.fullName || t.attendee?.name || 'Delegate';
                      const guestPhone = primaryGuest?.phone || t.attendee?.phone || 'N/A';
                      return (
                        <div key={t._id} className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7] flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-[#065F46]">{t.ticketCode}</span>
                              <StatusBadge color={t.status === 'checked_in' ? 'emerald' : t.status === 'cancelled' ? 'rose' : 'amber'}>
                                {t.status}
                              </StatusBadge>
                              {t.seats?.length > 0 && <StatusBadge color="violet">Seats: {t.seats.join(', ')}</StatusBadge>}
                            </div>
                            <p className="font-bold text-[#18181B] text-sm">{guestName}</p>
                            <p className="text-[#71717A] font-mono">
                              {t.tierName} × {t.quantity} • {guestPhone}
                              {primaryGuest?.dietaryPreference ? ` • Meal: ${primaryGuest.dietaryPreference}` : ''}
                            </p>
                          </div>

                          {t.status === 'confirmed' && (
                            <NeonButton size="sm" variant="emerald" onClick={() => handleCounterCheckIn(t.ticketCode)}>
                              <CheckCircle2 className="w-3.5 h-3.5" /> Check In at Counter
                            </NeonButton>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </GlassCard>
            </div>
          )}

          {tab === 'shifts' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <GlassCard className="lg:col-span-5 p-6 space-y-4">
                <h2 className="text-lg font-bold text-[#18181B] font-display flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-[#B45309]" /> Report Gate Incident
                </h2>
                <form onSubmit={handleReportIncident} className="space-y-3">
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value)}
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
                  >
                    <option value="low">Low Priority (Info)</option>
                    <option value="medium">Medium Priority (Queue / AV)</option>
                    <option value="high">High Priority (Urgent)</option>
                  </select>
                  <textarea
                    required
                    rows={3}
                    value={incidentMsg}
                    onChange={(e) => setIncidentMsg(e.target.value)}
                    placeholder="Describe crowd queue, scanner issue, or VIP arrival..."
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                  <NeonButton type="submit" variant="amber" className="w-full">
                    Notify Organizer
                  </NeonButton>
                </form>
              </GlassCard>

              <GlassCard className="lg:col-span-7 p-6 space-y-3">
                <h2 className="text-lg font-bold text-[#18181B] font-display">Logged Incidents ({activeAssignment.assignedGate})</h2>
                {(activeAssignment.incidents || []).length === 0 ? (
                  <p className="text-xs text-[#71717A]">No incidents reported during this shift.</p>
                ) : (
                  <div className="space-y-2.5">
                    {activeAssignment.incidents.map((inc) => (
                      <div key={inc._id} className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7] text-xs flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <StatusBadge color={inc.severity === 'high' ? 'rose' : inc.severity === 'medium' ? 'amber' : 'cyan'}>
                            {inc.severity}
                          </StatusBadge>
                          <p className="text-[#18181B] text-sm">{inc.message}</p>
                        </div>
                        <span className="font-mono text-[#71717A] shrink-0">
                          {new Date(inc.reportedAt).toLocaleTimeString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
