export const ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  ORGANIZER: 'organizer',
  VENDOR: 'vendor',
  STAFF: 'staff',
  ATTENDEE: 'attendee'
});

export const ALL_ROLES = Object.values(ROLES);

export const ROLE_META = Object.freeze({
  [ROLES.SUPER_ADMIN]: {
    label: 'Super Admin',
    badgeColor: 'rose',
    description: 'Central platform authority over treasury funds, commissions, KYC approvals, organizers, vendors, staff, and end users.',
    permissions: [
      'users:manage',
      'kyc:verify',
      'events:moderate',
      'events:create',
      'events:manage_all',
      'tickets:checkin',
      'tickets:verify',
      'payments:admin',
      'treasury:manage',
      'payouts:release',
      'config:manage',
      'staff:manage',
      'ai:architect',
      'analytics:platform',
      'audit:read'
    ]
  },
  [ROLES.ORGANIZER]: {
    label: 'Organizer',
    badgeColor: 'violet',
    description: 'Manage events, venue seat structures, vendor contracts/payouts, ground staff, and QR gate check-ins.',
    permissions: [
      'events:create',
      'events:manage_own',
      'tickets:checkin',
      'tickets:verify',
      'vendors:assign',
      'vendors:settle',
      'staff:manage',
      'ai:architect',
      'ai:pricing',
      'analytics:event',
      'announcements:send'
    ]
  },
  [ROLES.VENDOR]: {
    label: 'Sponsor / Vendor',
    badgeColor: 'amber',
    description: 'Pay sponsorship invoices, track contracted service payouts, manage booths, and submit deliverables.',
    permissions: [
      'vendor:portal',
      'vendor:deliverables',
      'vendor:billing',
      'vendor:leads',
      'events:browse',
      'ai:copilot'
    ]
  },
  [ROLES.STAFF]: {
    label: 'Ground Staff',
    badgeColor: 'emerald',
    description: 'Gate check-in coordinator with live camera QR scanner verification, attendee lookup, and gate incident reporting.',
    permissions: [
      'staff:portal',
      'tickets:checkin',
      'tickets:verify',
      'events:browse',
      'incidents:report'
    ]
  },
  [ROLES.ATTENDEE]: {
    label: 'Attendee',
    badgeColor: 'cyan',
    description: 'Discover events, reserve venue seats, complete UPI/card payments, and access QR entry passes.',
    permissions: [
      'events:browse',
      'tickets:book',
      'tickets:view_own',
      'ai:itinerary',
      'ai:matchmaking',
      'interactions:participate'
    ]
  }
});
