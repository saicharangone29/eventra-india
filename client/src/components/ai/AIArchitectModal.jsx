import React, { useState, useEffect } from 'react';
import { Sparkles, Wand2, CheckCircle2, ShieldAlert, TrendingUp, Calendar, Upload } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Modal, NeonButton, StatusBadge } from '../ui/GlassUI.jsx';
import { formatINR, EVENT_IMAGE_PRESETS, readValidatedUploadFile } from '../../utils/format.js';

export function AIArchitectModal({ open, onClose, onEventCreated, initialPrompt = '', initialBlueprint = null }) {
  const { toast } = useToast();
  const defaultStart = (() => {
    const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    d.setHours(9, 30, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  })();
  const defaultEnd = (() => {
    const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    d.setHours(18, 0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  })();

  const [form, setForm] = useState({
    concept: '2-day Tech & Design Summit in Mumbai for 500 attendees with Student and VIP passes',
    category: 'AI & Tech',
    mode: 'hybrid',
    audience: 'Engineering Leaders, Designers & Students',
    capacity: 500,
    budget: 700000,
    city: 'Mumbai',
    startDate: defaultStart,
    endDate: defaultEnd,
    coverImage: EVENT_IMAGE_PRESETS[0].url
  });
  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [blueprint, setBlueprint] = useState(null);

  useEffect(() => {
    if (initialPrompt) {
      setForm((prev) => ({ ...prev, concept: initialPrompt }));
    }
    if (initialBlueprint) {
      setBlueprint(initialBlueprint);
      setForm((prev) => ({
        ...prev,
        city: initialBlueprint.venue?.city || prev.city,
        category: initialBlueprint.category || prev.category,
        capacity: initialBlueprint.capacity || prev.capacity
      }));
    }
  }, [initialPrompt, initialBlueprint]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const data = await apiRequest('/ai/architect', { method: 'POST', body: form });
      setBlueprint(data.blueprint);
      toast('Event blueprint generated with tiers, venue & schedule.', 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handlePublishBlueprint = async () => {
    if (!blueprint) return;
    if (!form.startDate || !form.endDate) {
      toast('Please specify Event Start Date & Time and Close Date & Time.', 'error');
      return;
    }
    const start = new Date(form.startDate);
    const end = new Date(form.endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      toast('Closing date & time must be after start date & time.', 'error');
      return;
    }
    if (end.getTime() <= Date.now()) {
      toast('Closing date & time must be in the future.', 'error');
      return;
    }
    setPublishing(true);
    try {

      const city = blueprint.venue?.city || form.city;
      const venueName = blueprint.venue?.name || (form.mode === 'virtual' ? 'Eventra Virtual Auditorium' : `${city} Convention Centre`);

      const res = await apiRequest('/events', {
        method: 'POST',
        body: {
          title: blueprint.title,
          tagline: blueprint.tagline,
          description: blueprint.description,
          category: blueprint.category || form.category,
          mode: form.mode,
          coverImage: form.coverImage,
          status: 'published',
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          venue: {
            name: venueName,
            city: form.mode === 'virtual' ? 'Pan-India (Online)' : city,
            country: 'India',
            address: blueprint.venue?.address || `${city}, India`,
            streamUrl: form.mode !== 'in-person' ? 'https://stream.eventra.in/live' : ''
          },
          tags: blueprint.tags || [],
          promoCodes: blueprint.promoCode ? [blueprint.promoCode] : [],
          ticketTiers: blueprint.ticketTiers,
          agenda: blueprint.agenda,
          aiMetadata: {
            generatedByAI: true,
            demandScore: 89,
            recommendedPriceMultiplier: 1.0,
            sentimentScore: 94,
            riskChecklist: blueprint.riskChecklist || [],
            highlights: blueprint.highlights || []
          }
        }
      });
      toast(`Published "${res.event.title}"`, 'success');
      onEventCreated?.(res.event);
      onClose();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="1-Prompt AI Event Builder"
      subtitle="Auto-generate title, venue details, 3 ticket tiers, hourly schedule, and organizer checklist."
      maxWidth="max-w-4xl"
    >
      <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="md:col-span-2">
          <label className="text-xs font-semibold text-[#18181B] uppercase tracking-wider block mb-1.5">
            Event Prompt
          </label>
          <input
            value={form.concept}
            onChange={(e) => setForm({ ...form, concept: e.target.value })}
            placeholder='e.g. "2-day Tech & Design Summit in Mumbai for 500 attendees with Student and VIP passes"'
            className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
            required
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-[#18181B] uppercase tracking-wider block mb-1.5">Category</label>
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
          >
            {['AI & Tech', 'Business & Leadership', 'Design & Creative', 'Music & Culture', 'Health & Science', 'Startup & VC'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-[#18181B] uppercase tracking-wider block mb-1.5">Format</label>
          <select
            value={form.mode}
            onChange={(e) => setForm({ ...form, mode: e.target.value })}
            className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
          >
            <option value="hybrid">Hybrid (Venue + Broadcast)</option>
            <option value="in-person">In-Person Venue</option>
            <option value="virtual">Virtual Online</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-[#18181B] uppercase tracking-wider block mb-1.5">City</label>
          <input
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-[#18181B] uppercase tracking-wider block mb-1.5">Cover Photograph</label>
          <select
            value={form.coverImage}
            onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
            className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
          >
            {EVENT_IMAGE_PRESETS.map((p) => (
              <option key={p.url} value={p.url}>{p.label}</option>
            ))}
          </select>
          <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#065F46] cursor-pointer hover:underline">
            <Upload className="w-3.5 h-3.5" /> Upload Your Own Image to S3 (JPEG/PNG ≤ 1 MB)
            <input
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                try {
                  const parsed = await readValidatedUploadFile(file, { allowPdf: false });
                  const res = await apiRequest('/auth/upload-media', {
                    method: 'POST',
                    body: { folder: 'event-covers', ...parsed }
                  });
                  setForm((prev) => ({ ...prev, coverImage: res.asset.url }));
                  toast(res.asset.storageWarning || 'Uploaded cover image to bucket!', res.asset.storageWarning ? 'info' : 'success');
                } catch (err) {
                  toast(err.message, 'error');
                }
              }}
            />
          </label>
        </div>
        <div>
          <label className="text-xs font-semibold text-[#18181B] uppercase tracking-wider block mb-1.5">Target Capacity</label>
          <input
            type="number"
            min={30}
            value={form.capacity}
            onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
            className="glass-input w-full rounded-xl px-4 py-2.5 text-sm font-mono"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-[#18181B] uppercase tracking-wider block mb-1.5">Production Budget (INR)</label>
          <input
            type="number"
            min={25000}
            value={form.budget}
            onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })}
            className="glass-input w-full rounded-xl px-4 py-2.5 text-sm font-mono"
          />
        </div>
        <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-[#18181B] uppercase tracking-wider block mb-1.5">Start Date &amp; Time *</label>
            <input
              type="datetime-local"
              required
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="glass-input w-full rounded-xl px-4 py-2.5 text-sm font-mono"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#18181B] uppercase tracking-wider block mb-1.5">Closing Date &amp; Time *</label>
            <input
              type="datetime-local"
              required
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="glass-input w-full rounded-xl px-4 py-2.5 text-sm font-mono"
            />
          </div>
        </div>
        <div className="md:col-span-2 flex justify-end">
          <NeonButton type="submit" variant="cyan" disabled={generating}>
            <Wand2 className="w-4 h-4" />
            {generating ? 'Generating Blueprint...' : 'Generate Event with AI'}
          </NeonButton>
        </div>
      </form>

      {blueprint && (
        <div className="space-y-5 pt-4 border-t border-[#E4E4E7]">
          <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#E4E4E7] flex flex-col sm:flex-row gap-4 items-center">
            <img src={form.coverImage} alt="Preview" className="w-full sm:w-44 h-28 object-cover rounded-xl border border-[#E4E4E7]" />
            <div className="flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge color="emerald">{blueprint.engine}</StatusBadge>
                {blueprint.venue?.city && (
                  <StatusBadge color="violet">{blueprint.venue.name}, {blueprint.venue.city}</StatusBadge>
                )}
              </div>
              <h4 className="text-lg font-bold text-[#18181B] font-display">{blueprint.title}</h4>
              <p className="text-xs text-[#71717A] leading-relaxed">{blueprint.description}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7]">
              <p className="text-xs text-[#71717A] flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5 text-[#065F46]" /> Projected Gross</p>
              <p className="text-xl font-bold text-[#065F46] font-mono mt-1">
                {formatINR(blueprint.financialForecast?.estimatedRevenue)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7]">
              <p className="text-xs text-[#71717A]">Projected Margin</p>
              <p className="text-xl font-bold text-[#18181B] font-mono mt-1">
                +{blueprint.financialForecast?.projectedROI}%
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7]">
              <p className="text-xs text-[#71717A] flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-[#065F46]" /> Schedule</p>
              <p className="text-xl font-bold text-[#18181B] font-mono mt-1">
                {blueprint.agenda?.length || 0} Sessions
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A] mb-2">Generated Ticket Tiers (3)</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {blueprint.ticketTiers.map((t) => (
                <div key={t.name} className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7] text-xs">
                  <div className="flex justify-between font-bold text-[#18181B]">
                    <span>{t.name}</span>
                    <span className="font-mono text-[#065F46]">{formatINR(t.price)}</span>
                  </div>
                  <p className="text-[#71717A] font-mono mt-1">Capacity: {t.capacity} seats</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A] mb-2 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[#B45309]" /> Organizer Operations Checklist
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#18181B]">
              {(blueprint.riskChecklist || []).map((r, i) => (
                <li key={i} className="flex items-start gap-2 p-2.5 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7]">
                  <CheckCircle2 className="w-4 h-4 text-[#065F46] shrink-0 mt-0.5" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <NeonButton variant="glass" onClick={onClose}>Cancel</NeonButton>
            <NeonButton variant="emerald" onClick={handlePublishBlueprint} disabled={publishing}>
              <Sparkles className="w-4 h-4" />
              {publishing ? 'Publishing...' : 'Publish Event'}
            </NeonButton>
          </div>
        </div>
      )}
    </Modal>
  );
}
