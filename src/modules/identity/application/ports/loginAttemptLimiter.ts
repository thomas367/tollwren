import type { Email } from '#modules/identity/domain/valueObjects/email.ts';

export interface LoginAttemptLimiter {
    check(email: Email): Promise<void>;
    recordFailure(email: Email): Promise<void>;
    recordSuccess(email: Email): Promise<void>;
}
