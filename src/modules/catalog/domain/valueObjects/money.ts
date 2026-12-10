export const CURRENCIES = ['EUR', 'USD'] as const;

export type Currency = (typeof CURRENCIES)[number];

export interface MoneyProps {
    amountMinor: number;
    currency: Currency;
}

export const MAX_AMOUNT_MINOR = 999_999_999;

export class Money {
    private readonly _amountMinor: number;
    private readonly _currency: Currency;

    constructor(props: MoneyProps) {
        this.validateAmountMinor(props.amountMinor);
        this.validateCurrency(props.currency);

        this._amountMinor = props.amountMinor;
        this._currency = props.currency;
    }

    get amountMinor(): number {
        return this._amountMinor;
    }

    get currency(): Currency {
        return this._currency;
    }

    equals(other: Money): boolean {
        if (this._amountMinor !== other.amountMinor || this._currency !== other.currency) {
            return false;
        }

        return true;
    }

    private validateAmountMinor(amountMinor: number): void {
        if (!Number.isInteger(amountMinor) || amountMinor < 0) {
            throw new Error('Amount must be a non-negative integer');
        }

        if (amountMinor > MAX_AMOUNT_MINOR) {
            throw new Error('Amount exceeds the maximum allowed value');
        }
    }

    private validateCurrency(currency: Currency): void {
        if (!CURRENCIES.includes(currency)) {
            throw new Error(`Invalid currency: ${currency}`);
        }
    }
}
