import { RefreshTokenReuseError } from '#modules/identity/domain/errors/refreshTokenReuseError.ts';

export interface RefreshTokenProps {
    id: string;
    userId: string;
    sessionId: string;
    tokenHash: string;
    createdAt: Date;
    expiresAt: Date;
    usedAt: Date | null;
    revokedAt: Date | null;
}

export class RefreshToken {
    private readonly _id: string;
    private readonly _userId: string;
    private readonly _sessionId: string;
    private readonly _tokenHash: string;
    private readonly _createdAt: Date;
    private readonly _expiresAt: Date;
    private _usedAt: Date | null;
    private _revokedAt: Date | null;

    constructor(props: RefreshTokenProps) {
        this.validateProps(props);

        this._id = props.id;
        this._userId = props.userId;
        this._sessionId = props.sessionId;
        this._tokenHash = props.tokenHash;
        this._createdAt = new Date(props.createdAt);
        this._expiresAt = new Date(props.expiresAt);
        this._usedAt = props.usedAt === null ? null : new Date(props.usedAt);
        this._revokedAt = props.revokedAt === null ? null : new Date(props.revokedAt);
    }

    get id(): string {
        return this._id;
    }

    get userId(): string {
        return this._userId;
    }

    get sessionId(): string {
        return this._sessionId;
    }

    get tokenHash(): string {
        return this._tokenHash;
    }

    get createdAt(): Date {
        return new Date(this._createdAt);
    }

    get expiresAt(): Date {
        return new Date(this._expiresAt);
    }

    get usedAt(): Date | null {
        return this._usedAt === null ? null : new Date(this._usedAt);
    }

    get revokedAt(): Date | null {
        return this._revokedAt === null ? null : new Date(this._revokedAt);
    }

    isExpired(now: Date): boolean {
        if (!this.isValidDate(now)) {
            throw new Error('Invalid current date');
        }

        return now >= this._expiresAt;
    }

    isUsed(): boolean {
        return !!this._usedAt;
    }

    isRevoked(): boolean {
        return !!this._revokedAt;
    }

    isActive(now: Date): boolean {
        return !this.isExpired(now) && now >= this._createdAt && !this.isUsed() && !this.isRevoked();
    }

    consume(now: Date): void {
        if (!this.isValidDate(now)) {
            throw new Error('Invalid refresh token usage date');
        }

        if (this.isUsed()) {
            throw new RefreshTokenReuseError();
        }

        if (this.isRevoked()) {
            throw new Error('Cannot consume a revoked refresh token');
        }

        if (this.isExpired(now)) {
            throw new Error('Cannot consume an expired refresh token');
        }

        if (now < this._createdAt) {
            throw new Error('Usage cannot precede creation');
        }

        this._usedAt = new Date(now);
    }

    revoke(now: Date): void {
        if (this.isRevoked()) {
            return;
        }

        if (!this.isValidDate(now)) {
            throw new Error('Invalid refresh token revocation date');
        }

        if (now < this._createdAt) {
            throw new Error('Revocation cannot precede creation');
        }

        if (this._usedAt !== null && now < this._usedAt) {
            throw new Error('Revocation cannot precede usage');
        }

        this._revokedAt = new Date(now);
    }

    private validateProps(props: RefreshTokenProps): void {
        if (!props.id.trim()) {
            throw new Error('RefreshToken id cannot be empty');
        }

        if (!props.userId.trim()) {
            throw new Error('RefreshToken userId cannot be empty');
        }

        if (!props.sessionId.trim()) {
            throw new Error('RefreshToken sessionId cannot be empty');
        }

        if (!/^[a-f0-9]{64}$/.test(props.tokenHash)) {
            throw new Error('Invalid refresh token hash');
        }

        if (!this.isValidDate(props.createdAt)) {
            throw new Error('Invalid refresh token creation date');
        }

        if (!this.isValidDate(props.expiresAt)) {
            throw new Error('Invalid refresh token expiration date');
        }

        if (props.usedAt !== null && !this.isValidDate(props.usedAt)) {
            throw new Error('Invalid refresh token usage date');
        }

        if (props.revokedAt !== null && !this.isValidDate(props.revokedAt)) {
            throw new Error('Invalid refresh token revocation date');
        }

        if (props.expiresAt <= props.createdAt) {
            throw new Error('Expiration must be after creation');
        }

        if (props.usedAt !== null && props.usedAt < props.createdAt) {
            throw new Error('Usage cannot precede creation');
        }

        if (props.usedAt !== null && props.usedAt >= props.expiresAt) {
            throw new Error('Cannot consume an expired refresh token');
        }

        if (props.revokedAt !== null && props.revokedAt < props.createdAt) {
            throw new Error('Revocation cannot precede creation');
        }

        if (props.usedAt !== null && props.revokedAt !== null && props.usedAt > props.revokedAt) {
            throw new Error('Usage cannot follow revocation');
        }
    }

    private isValidDate(date: Date): boolean {
        return date instanceof Date && !Number.isNaN(date.getTime());
    }
}
