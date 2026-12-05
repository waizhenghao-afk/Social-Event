import { Registration } from '../types/registration';
import {
  ParticipationTierRule,
  StudentParticipationProfile,
} from '../types/calendar';
import { apiRequest, USE_MOCK_API } from './apiClient';

export const PARTICIPATION_TIER_RULES: ParticipationTierRule[] = [
  {
    tier: 'Newcomer',
    minAttended: 0,
    maxAttended: 0,
    summary: "You're beginning your journey across UM campus activities.",
  },
  {
    tier: 'Explorer',
    minAttended: 1,
    maxAttended: 2,
    summary: "You're actively exploring new experiences at UM.",
  },
  {
    tier: 'Engaged',
    minAttended: 3,
    maxAttended: 5,
    summary: "You're becoming one of the familiar faces at campus events.",
  },
  {
    tier: 'Campus Enthusiast',
    minAttended: 6,
    maxAttended: 9,
    summary: 'You bring consistent energy to Universiti Malaya student life.',
  },
  {
    tier: 'HappenU Elite',
    minAttended: 10,
    maxAttended: null,
    summary: 'You exemplify leadership and sustained campus engagement across UM.',
  },
];

/**
 * Pure deterministic tier calculator.
 * Only registrations with confirmed attendance (`status === 'ATTENDED'`) count toward tier progression.
 * Upcoming confirmed registrations, unverified completed events, and cancelled records are tracked separately.
 */
export function calculateStudentParticipationProfile(
  registrations: Registration[]
): StudentParticipationProfile {
  const nowMs = Date.now();

  let attendedCount = 0;
  let upcomingRegisteredCount = 0;
  let completedUnverifiedCount = 0;
  let cancelledCount = 0;

  for (const reg of registrations) {
    const evt = reg.event;

    if (reg.status === 'CANCELLED' || evt?.status === 'CANCELLED') {
      cancelledCount += 1;
      continue;
    }

    if (reg.status === 'ATTENDED') {
      attendedCount += 1;
      continue;
    }

    // Status is CONFIRMED: distinguish between genuinely upcoming events and past events awaiting check-in verification
    const endOrStartIso = evt?.endDateTime ?? evt?.startDateTime;
    const endMs = endOrStartIso ? new Date(endOrStartIso).getTime() : Number.NaN;

    if (evt?.status === 'COMPLETED' || (!Number.isNaN(endMs) && endMs < nowMs)) {
      completedUnverifiedCount += 1;
    } else {
      upcomingRegisteredCount += 1;
    }
  }

  let matchedIndex = 0;
  for (let i = 0; i < PARTICIPATION_TIER_RULES.length; i += 1) {
    const rule = PARTICIPATION_TIER_RULES[i];
    if (
      attendedCount >= rule.minAttended &&
      (rule.maxAttended === null || attendedCount <= rule.maxAttended)
    ) {
      matchedIndex = i;
      break;
    }
  }

  const currentRule = PARTICIPATION_TIER_RULES[matchedIndex];
  const nextRule =
    matchedIndex + 1 < PARTICIPATION_TIER_RULES.length
      ? PARTICIPATION_TIER_RULES[matchedIndex + 1]
      : null;

  const eventsNeededForNextTier = nextRule
    ? Math.max(0, nextRule.minAttended - attendedCount)
    : 0;

  const progressPercentage = (() => {
    if (!nextRule) return 100;
    const span = Math.max(1, nextRule.minAttended - currentRule.minAttended);
    const earnedInSpan = Math.max(0, attendedCount - currentRule.minAttended);
    return Math.min(100, Math.round((earnedInSpan / span) * 100));
  })();

  return {
    currentTier: currentRule.tier,
    tierIndex: matchedIndex + 1,
    totalTiers: PARTICIPATION_TIER_RULES.length,
    description: currentRule.summary,
    attendedCount,
    upcomingRegisteredCount,
    completedUnverifiedCount,
    cancelledCount,
    nextTier: nextRule ? nextRule.tier : null,
    eventsNeededForNextTier,
    progressPercentage,
    tierRules: PARTICIPATION_TIER_RULES,
  };
}

export const walletService = {
  /**
   * Proposed Java Contract: GET /api/registrations/me/participation-profile
   * Computes profile from registration & check-in records in mock mode until Java endpoint is connected.
   */
  async getParticipationProfile(
    registrations: Registration[]
  ): Promise<StudentParticipationProfile> {
    if (USE_MOCK_API) {
      return calculateStudentParticipationProfile(registrations);
    }
    return apiRequest<StudentParticipationProfile>(
      '/registrations/me/participation-profile'
    );
  },
};
