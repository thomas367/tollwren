import type { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { CURRENCIES, type Currency } from '#modules/catalog/domain/valueObjects/money.ts';
import {
    type PublishPriceVersionResponseDto,
    toPublishPriceVersionResponse,
} from '#modules/catalog/presentation/dtos/publishPriceVersionDto.ts';

export interface GetLatestPriceVersionQueryDto {
    interval: BillingInterval;
    currency: Currency;
}

export interface GetLatestPriceVersionResponseDto extends PublishPriceVersionResponseDto {
    amount: string;
}

export function parseGetLatestPriceVersionQuery(query: unknown): GetLatestPriceVersionQueryDto {
    if (typeof query !== 'object' || query === null || Array.isArray(query)) {
        throw new Error('Query must be an object');
    }

    const rawInterval = 'interval' in query ? query.interval : undefined;
    const interval = Object.values(BillingInterval).find((value) => value === rawInterval);
    if (interval === undefined) {
        throw new Error('Invalid billing interval');
    }

    const rawCurrency = 'currency' in query ? query.currency : undefined;
    const currency = CURRENCIES.find((value) => value === rawCurrency);
    if (currency === undefined) {
        throw new Error('Invalid currency');
    }

    return { interval, currency };
}

export function toGetLatestPriceVersionResponse(priceVersion: PriceVersion): GetLatestPriceVersionResponseDto {
    const response = toPublishPriceVersionResponse(priceVersion);

    return {
        ...response,
        amount: (response.amountMinor / 100).toFixed(2),
    };
}
