import { Money } from '#/modules/catalog/domain/value-objects/money.ts';

export const BILLING_INTERVALS = ['MONTHLY', 'ANNUAL'] as const;

export type BillingInterval = (typeof BILLING_INTERVALS)[number];

export interface PriceVersionProps {
    id: string;
    planId: string;
    version: number;
    interval: BillingInterval;
    price: Money;
}

export class PriceVersion {
    private readonly _id: string;
    private readonly _planId: string;
    private readonly _version: number;
    private readonly _interval: BillingInterval;
    private readonly _price: Money;

    constructor(props: PriceVersionProps) {
        this.validateProps(props);

        this._id = props.id;
        this._planId = props.planId;
        this._version = props.version;
        this._interval = props.interval;
        this._price = props.price;
    }

    get id(): string {
        return this._id;
    }

    get planId(): string {
        return this._planId;
    }

    get version(): number {
        return this._version;
    }

    get interval(): BillingInterval {
        return this._interval;
    }

    get price(): Money {
        return this._price;
    }

    private validateProps(props: PriceVersionProps): void {
        if (!props.id.trim()) {
            throw new Error('PriceVersion id cannot be empty');
        }

        if (!props.planId.trim()) {
            throw new Error('PriceVersion planId cannot be empty');
        }

        if (props.version <= 0 || !Number.isSafeInteger(props.version)) {
            throw new Error('PriceVersion version must be a positive integer');
        }

        if (!BILLING_INTERVALS.includes(props.interval)) {
            throw new Error('Invalid billing interval');
        }

        if (!(props.price instanceof Money)) {
            throw new Error('PriceVersion price must be a Money instance');
        }
    }
}
