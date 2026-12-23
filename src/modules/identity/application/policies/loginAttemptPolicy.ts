export const LOGIN_ATTEMPT_POLICY = {
    maxFailures: 5,
    windowSeconds: 15 * 60,
    cooldownSeconds: 15 * 60,
} as const;
