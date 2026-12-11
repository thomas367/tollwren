import type { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { CURRENCIES, type Currency, MAX_AMOUNT_MINOR } from '#modules/catalog/domain/valueObjects/money.ts';

export interface PublishPriceVersionRequestDto {
    interval: BillingInterval;
    amountMinor: number;
    currency: Currency;
}

export interface PublishPriceVersionResponseDto {
    id: string;
    planId: string;
    version: number;
    interval: BillingInterval;
    amountMinor: number;
    currency: Currency;
}

export function parsePublishPriceVersionRequest(body: unknown): PublishPriceVersionRequestDto {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw new Error('Request body must be an object');
    }

    const interval = Object.values(BillingInterval).find((value) => 'interval' in body && value === body.interval);

    if (interval === undefined) {
        throw new Error('Invalid billing interval');
    }

    if (
        !('amountMinor' in body) ||
        typeof body.amountMinor !== 'number' ||
        !Number.isInteger(body.amountMinor) ||
        body.amountMinor < 0 ||
        body.amountMinor > MAX_AMOUNT_MINOR
    ) {
        throw new Error('Amount must be an integer between 0 and 999,999,999');
    }

    const currency = CURRENCIES.find((value) => 'currency' in body && value === body.currency);

    if (currency === undefined) {
        throw new Error('Invalid currency');
    }

    return {
        interval,
        amountMinor: body.amountMinor,
        currency,
    };
}

export function toPublishPriceVersionResponse(priceVersion: PriceVersion): PublishPriceVersionResponseDto {
    const { id, planId, version, interval, price } = priceVersion;

    return {
        id,
        planId,
        version,
        interval,
        amountMinor: price.amountMinor,
        currency: price.currency,
    };
}
