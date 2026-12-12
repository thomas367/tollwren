import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { Email } from '#modules/identity/domain/valueObjects/email.ts';

export interface UserProps {
    id: string;
    email: Email;
    passwordHash: string;
    role: UserRole;
    isActive: boolean;
}

export class User {
    private readonly _id: string;
    private readonly _email: Email;
    private _passwordHash: string;
    private readonly _role: UserRole;
    private _isActive: boolean;

    constructor(props: UserProps) {
        this.validateProps(props);

        this._id = props.id;
        this._email = props.email;
        this._passwordHash = props.passwordHash;
        this._role = props.role;
        this._isActive = props.isActive;
    }

    get id(): string {
        return this._id;
    }

    get email(): Email {
        return this._email;
    }

    get passwordHash(): string {
        return this._passwordHash;
    }

    get role(): UserRole {
        return this._role;
    }

    get isActive(): boolean {
        return this._isActive;
    }

    activate(): void {
        this._isActive = true;
    }

    deactivate(): void {
        this._isActive = false;
    }

    changePasswordHash(passwordHash: string): void {
        this.validatePasswordHash(passwordHash);
        this._passwordHash = passwordHash;
    }

    private validateProps(props: UserProps): void {
        if (!props.id.trim() || props.id.includes('\u0000')) {
            throw new Error('User id cannot be empty');
        }

        this.validatePasswordHash(props.passwordHash);

        if (!(props.email instanceof Email)) {
            throw new Error('Email must be an instance of Email');
        }

        if (!Object.values(UserRole).includes(props.role)) {
            throw new Error('Invalid user role');
        }

        if (typeof props.isActive !== 'boolean') {
            throw new Error('User active state must be a boolean');
        }
    }

    private validatePasswordHash(passwordHash: string): void {
        if (!passwordHash.trim() || passwordHash.includes('\u0000')) {
            throw new Error('Invalid password hash');
        }
    }
}
