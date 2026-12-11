import { describe, expect, it } from '@jest/globals';

import {
    GetLatestPriceVersion,
    type GetLatestPriceVersionInput,
} from '#modules/catalog/application/useCases/getLatestPriceVersion.ts';
import { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { Money } from '#modules/catalog/domain/valueObjects/money.ts';
import { InMemoryPriceVersionRepository } from '#test/helpers/repositories/inMemoryPriceVersionRepository.ts';

const setup = () => {
    const priceVersionRepository = new InMemoryPriceVersionRepository();
    const getLatestPriceVersionUseCase = new GetLatestPriceVersion(priceVersionRepository);

    return {
        priceVersionRepository,
        getLatestPriceVersionUseCase,
    };
};

describe('GetLatestPriceVersion', () => {
    it('should return the latest version for the requested plan, interval, and currency', async () => {
        const { priceVersionRepository, getLatestPriceVersionUseCase } = setup();

        const input: GetLatestPriceVersionInput = {
            planId: 'plan-1',
            interval: BillingInterval.MONTHLY,
            currency: 'EUR',
        };

        const firstVersion = new PriceVersion({
            id: 'price-1',
            planId: input.planId,
            version: 1,
            interval: input.interval,
            price: new Money({ amountMinor: 1299, currency: input.currency }),
        });

        const latestVersion = new PriceVersion({
            id: 'price-2',
            planId: input.planId,
            version: 2,
            interval: input.interval,
            price: new Money({ amountMinor: 1599, currency: input.currency }),
        });

        const unrelatedVersions = [
            new PriceVersion({
                id: 'price-3',
                planId: 'plan-2',
                version: 3,
                interval: input.interval,
                price: new Money({ amountMinor: 1999, currency: input.currency }),
            }),
            new PriceVersion({
                id: 'price-4',
                planId: input.planId,
                version: 3,
                interval: BillingInterval.ANNUAL,
                price: new Money({ amountMinor: 12999, currency: input.currency }),
            }),
            new PriceVersion({
                id: 'price-5',
                planId: input.planId,
                version: 3,
                interval: input.interval,
                price: new Money({ amountMinor: 1999, currency: 'USD' }),
            }),
        ];

        await priceVersionRepository.save(latestVersion);
        await priceVersionRepository.save(firstVersion);

        for (const priceVersion of unrelatedVersions) {
            await priceVersionRepository.save(priceVersion);
        }

        const result = await getLatestPriceVersionUseCase.execute(input);

        expect(result).toEqual(latestVersion);
    });

    it('should return null when the requested combination has no price', async () => {
        const { priceVersionRepository, getLatestPriceVersionUseCase } = setup();

        await priceVersionRepository.save(
            new PriceVersion({
                id: 'price-1',
                planId: 'plan-1',
                version: 1,
                interval: BillingInterval.MONTHLY,
                price: new Money({ amountMinor: 1299, currency: 'EUR' }),
            }),
        );

        const result = await getLatestPriceVersionUseCase.execute({
            planId: 'plan-1',
            interval: BillingInterval.MONTHLY,
            currency: 'USD',
        });

        expect(result).toBeNull();
    });

    it('should return a published zero price', async () => {
        const { priceVersionRepository, getLatestPriceVersionUseCase } = setup();

        await priceVersionRepository.save(
            new PriceVersion({
                id: 'price-6',
                planId: 'plan-6',
                version: 1,
                interval: BillingInterval.MONTHLY,
                price: new Money({ amountMinor: 0, currency: 'EUR' }),
            }),
        );

        const result = await getLatestPriceVersionUseCase.execute({
            planId: 'plan-6',
            interval: BillingInterval.MONTHLY,
            currency: 'EUR',
        });

        expect(result).not.toBeNull();
        expect(result?.version).toBe(1);
        expect(result?.price.amountMinor).toBe(0);
        expect(result?.price.currency).toBe('EUR');
    });
});
