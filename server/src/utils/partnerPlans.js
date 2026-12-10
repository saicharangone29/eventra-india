import { ApiError } from '../middleware/errorHandler.js';

export function getPlansForRole(config, role) {
  if (role === 'vendor') return config?.vendorPlans || [];
  return config?.organizerPlans || [];
}

export function findPlanForRole(config, role, planKey) {
  const list = getPlansForRole(config, role);
  if (!list.length) return null;
  if (!planKey) return list[0];
  return list.find((p) => p.key === planKey) || null;
}

export function buildPartnerPlanSubdoc(plan, { pricePaid, validDays, status = 'active' } = {}) {
  const cycle = plan.billingCycle || 'monthly';
  const days = validDays || (cycle === 'quarterly' ? 90 : 30);
  const validUntil = new Date();
  validUntil.setDate(validUntil.getDate() + days);

  return {
    planKey: plan.key,
    planName: plan.name,
    status,
    billingCycle: cycle,
    basePrice: Number(plan.price) || 0,
    pricePaid: pricePaid !== undefined ? Number(pricePaid) : Number(plan.price) || 0,
    commissionPercent: Number(plan.commissionPercent ?? 5),
    maxEvents: Number(plan.maxEvents ?? 3),
    maxStaffPerEvent: Number(plan.maxStaffPerEvent ?? 5),
    features: Array.isArray(plan.features) ? [...plan.features] : [],
    validUntil: status === 'active' ? validUntil : null
  };
}

export function getEffectivePartnerPrivileges(user, config) {
  const role = user?.role;
  const fallbackComm =
    role === 'vendor'
      ? Number(config?.vendorFacilitationFeePercent ?? 4)
      : Number(config?.ticketPlatformCommissionPercent ?? 5);

  const list = getPlansForRole(config, role);
  const activePlan = user?.partnerPlan;
  const matched = activePlan?.planKey ? list.find((p) => p.key === activePlan.planKey) : null;

  if (activePlan?.status === 'active') {
    return {
      planKey: activePlan.planKey || matched?.key || list[0]?.key || 'starter',
      planName: activePlan.planName || matched?.name || 'Starter Plan',
      status: activePlan.status,
      basePrice: Number(activePlan.basePrice || matched?.price || 0),
      pricePaid: Number(activePlan.pricePaid || matched?.price || 0),
      commissionPercent: Number(matched?.commissionPercent ?? activePlan.commissionPercent ?? fallbackComm),
      maxEvents: Number(matched?.maxEvents ?? activePlan.maxEvents ?? (role === 'vendor' ? 10 : 3)),
      maxStaffPerEvent: Number(matched?.maxStaffPerEvent ?? activePlan.maxStaffPerEvent ?? (role === 'vendor' ? 2 : 4)),
      features: activePlan.features?.length ? activePlan.features : (matched?.features || []),
      validUntil: activePlan.validUntil || null
    };
  }

  const starter = list[0];
  return {
    planKey: starter?.key || 'starter',
    planName: starter?.name || 'Standard Tier',
    status: activePlan?.status || 'none',
    basePrice: 0,
    pricePaid: 0,
    commissionPercent: fallbackComm,
    maxEvents: Number(starter?.maxEvents ?? (role === 'vendor' ? 10 : 3)),
    maxStaffPerEvent: Number(starter?.maxStaffPerEvent ?? (role === 'vendor' ? 2 : 4)),
    features: starter?.features || [],
    validUntil: null
  };
}

export function calculatePlanUpgradeQuote({ user, targetPlan, config }) {
  const gstRate = Number(config?.gstRatePercent ?? 18) / 100;
  const targetPrice = Math.max(0, Number(targetPlan?.price) || 0);
  const current = user?.partnerPlan;
  const isCurrentActive = Boolean(current?.status === 'active' && current?.planKey);

  let currentPlanPrice = 0;
  if (isCurrentActive) {
    if (current.planKey === targetPlan.key) {
      throw new ApiError(400, `${targetPlan.name} is already active on your account.`);
    }
    const configuredCurrent = findPlanForRole(config, user.role, current.planKey);
    currentPlanPrice = Math.max(0, Number(current.basePrice || configuredCurrent?.price || 0));
    if (targetPrice < currentPlanPrice) {
      throw new ApiError(
        400,
        `Cannot downgrade from ${current.planName || current.planKey} (${currentPlanPrice}) to ${targetPlan.name} mid-cycle.`
      );
    }
  }

  const creditedAmount = isCurrentActive ? Math.min(targetPrice, currentPlanPrice) : 0;
  const remainingSubtotal = Math.max(0, targetPrice - creditedAmount);
  const taxAmount = Math.round(remainingSubtotal * gstRate);
  const totalPayable = remainingSubtotal + taxAmount;

  return {
    isUpgrade: isCurrentActive && creditedAmount > 0,
    previousPlanKey: isCurrentActive ? current.planKey : '',
    previousPlanName: isCurrentActive ? current.planName : '',
    currentPlanPrice,
    targetPlanPrice: targetPrice,
    creditedAmount,
    remainingSubtotal,
    taxAmount,
    totalPayable
  };
}
