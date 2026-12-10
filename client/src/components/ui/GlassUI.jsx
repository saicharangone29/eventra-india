import React from 'react';
import { X } from 'lucide-react';

export function GlassCard({ children, className = '', hover = false, onClick }) {
  return (
    <div
      onClick={onClick}
      className={`bg-white border border-[#E6E2D8] shadow-[0_1px_3px_rgba(20,20,19,0.03)] rounded-2xl ${hover ? 'glass-panel-hover cursor-pointer' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

export function NeonButton({
  children,
  variant = 'cyan',
  size = 'md',
  className = '',
  disabled = false,
  type = 'button',
  onClick
}) {
  const variants = {
    cyan: 'bg-gradient-to-b from-[#047857] to-[#065F46] hover:from-[#059669] hover:to-[#047857] text-white border border-[#065F46] shadow-xs',
    emerald: 'bg-gradient-to-b from-[#047857] to-[#065F46] hover:from-[#059669] hover:to-[#047857] text-white border border-[#065F46] shadow-xs',
    rose: 'bg-[#E11D48] hover:bg-[#BE123C] text-white border border-[#E11D48] shadow-xs',
    amber: 'bg-gradient-to-b from-[#D97706] to-[#B45309] hover:from-[#F59E0B] hover:to-[#D97706] text-white border border-[#B45309] shadow-xs',
    violet: 'bg-[#FBF9F5] hover:bg-[#F3EFE6] text-[#141413] border border-[#E2DDD2]',
    glass: 'bg-white hover:bg-[#FBF9F5] text-[#141413] border border-[#E2DDD2] hover:border-[#C9C3B6]'
  };

  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs rounded-xl',
    md: 'px-4 py-2 text-sm rounded-xl',
    lg: 'px-5 py-2.5 text-sm font-semibold rounded-xl'
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-all duration-150 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${variants[variant] || variants.cyan} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}

export function StatusBadge({ children, color = 'cyan', className = '' }) {
  const colors = {
    cyan: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    emerald: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    rose: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
    amber: 'bg-[#FEF3C7]/80 text-[#92400E] border-[#FDE68A]',
    violet: 'bg-[#F5F2EB] text-[#141413] border-[#E2DDD2]',
    slate: 'bg-[#F4F3EF] text-[#6B6B73] border-[#E2DDD2]'
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${colors[color] || colors.cyan} ${className}`}
    >
      {children}
    </span>
  );
}

export function RoleBadge({ role }) {
  const map = {
    super_admin: { label: 'Super Admin', color: 'rose' },
    organizer: { label: 'Organizer', color: 'emerald' },
    vendor: { label: 'Vendor', color: 'amber' },
    staff: { label: 'Ground Staff', color: 'cyan' },
    attendee: { label: 'Attendee', color: 'violet' }
  };
  const info = map[role] || { label: role, color: 'slate' };
  return <StatusBadge color={info.color}>{info.label}</StatusBadge>;
}

export function StatCard({ icon: Icon, label, value, subtext, accent = 'cyan' }) {
  const accents = {
    cyan: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    emerald: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    rose: 'bg-[#FFF1F2] text-[#E11D48] border-[#FECDD3]',
    amber: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    violet: 'bg-[#F4F4F5] text-[#18181B] border-[#E4E4E7]'
  };

  return (
    <GlassCard className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">{label}</p>
          <p className="text-2xl sm:text-3xl font-bold text-[#18181B] mt-1.5 font-mono tabular-nums">{value}</p>
          {subtext && <p className="text-xs text-[#71717A] mt-1">{subtext}</p>}
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-xl border ${accents[accent] || accents.cyan}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </GlassCard>
  );
}

export function Modal({ open, onClose, title, subtitle, children, maxWidth = 'max-w-2xl' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#18181B]/40">
      <div className={`bg-white border border-[#E4E4E7] shadow-xl w-full ${maxWidth} rounded-2xl max-h-[90vh] flex flex-col overflow-hidden`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E4E4E7]">
          <div>
            <h3 className="text-lg font-bold text-[#18181B] font-display">{title}</h3>
            {subtitle && <p className="text-xs text-[#71717A] mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-[#FAF9F6] hover:bg-[#F4F4F5] border border-[#E4E4E7] text-[#71717A] hover:text-[#18181B] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
