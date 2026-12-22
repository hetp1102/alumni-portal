// Safe to import from client components (no server-only dependencies).
export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const MAX_ACTIVE_REFERRALS = 3;
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const SLOT_DURATIONS_MIN = [30, 45, 60] as const;
export const SLOT_WINDOW_DAYS = 30;
