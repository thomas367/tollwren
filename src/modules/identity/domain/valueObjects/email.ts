import { InvalidEmailError } from '#modules/identity/domain/errors/invalidEmailError.ts';

const MAX_EMAIL_LENGTH = 254;

export class Email {
    private readonly _email: string;

    constructor(email: string) {
        const normalizedEmail = email.trim().toLowerCase();

        this.validateEmail(normalizedEmail);
        this._email = normalizedEmail;
    }

    get email(): string {
        return this._email;
    }

    equals(other: Email): boolean {
        return this._email === other.email;
    }

    private validateEmail(email: string): void {
        if (!email) {
            throw new InvalidEmailError('Email cannot be empty');
        }

        if (email.length > MAX_EMAIL_LENGTH) {
            throw new InvalidEmailError('Email exceeds the maximum allowed length');
        }

        if (email.includes('\u0000')) {
            throw new InvalidEmailError('Email cannot contain null characters');
        }

        if (!/^[^\s@.]+(?:\.[^\s@.]+)*@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
            throw new InvalidEmailError('Invalid email format');
        }
    }
}
