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
            throw new Error('Email cannot be empty');
        }

        if (email.length > MAX_EMAIL_LENGTH) {
            throw new Error('Email exceeds the maximum allowed length');
        }

        if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
            throw new Error('Invalid email format');
        }
    }
}
