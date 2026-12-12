import { describe, expect, it, jest } from '@jest/globals';

import { PublishPriceVersion } from '#modules/catalog/application/useCases/publishPriceVersion.ts';
import { Plan } from '#modules/catalog/domain/entities/plan.ts';
import { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';
import { FreePlanPriceError } from '#modules/catalog/domain/errors/freePlanPriceError.ts';
import { PlanNotFoundError } from '#modules/catalog/domain/errors/planNotFoundError.ts';
import { PriceVersionConflictError } from '#modules/catalog/domain/errors/priceVersionConflictError.ts';
import { Money } from '#modules/catalog/domain/valueObjects/money.ts';
import { InMemoryPlanRepository } from '#test/helpers/repositories/inMemoryPlanRepository.ts';
import { InMemoryPriceVersionRepository } from '#test/helpers/repositories/inMemoryPriceVersionRepository.ts';

const setup = async (isActive = true, code: PlanCode = PlanCode.PRO) => {
    const planRepository = new InMemoryPlanRepository();
    const priceVersionRepository = new InMemoryPriceVersionRepository();

    const plan = new Plan({
        id: 'plan-1',
        code: code,
        name: 'Pro Plan',
        isActive,
    });

    await planRepository.save(plan);

    const publishPriceVersionUseCase = new PublishPriceVersion(planRepository, priceVersionRepository);

    return {
        plan,
        planRepository,
        priceVersionRepository,
        publishPriceVersionUseCase,
    };
};

describe('PublishPriceVersion', () => {
    it('should publish a 1st version of a price successfully', async () => {
        const { plan, publishPriceVersionUseCase } = await setup();

        const input = {
            id: 'price-version-1',
            planId: plan.id,
            interval: BillingInterval.MONTHLY,
            price: new Money({
                amountMinor: 1000,
                currency: 'USD',
            }),
        };

        const publishedPriceVersion = await publishPriceVersionUseCase.execute(input);

        expect(publishedPriceVersion.id).toBe(input.id);
        expect(publishedPriceVersion.planId).toBe(input.planId);
        expect(publishedPriceVersion.version).toBe(1);
        expect(publishedPriceVersion.interval).toBe(input.interval);
        expect(publishedPriceVersion.price).toEqual(input.price);
    });

    it('should update the version number when publishing a new price for the same plan, interval, and currency', async () => {
        const { priceVersionRepository, publishPriceVersionUseCase } = await setup();

        await publishPriceVersionUseCase.execute({
            id: 'price-version-1',
            planId: 'plan-1',
            interval: BillingInterval.MONTHLY,
            price: new Money({
                amountMinor: 1000,
                currency: 'USD',
            }),
        });

        const input = {
            id: 'price-version-2',
            planId: 'plan-1',
            interval: BillingInterval.MONTHLY,
            price: new Money({
                amountMinor: 1500,
                currency: 'USD',
            }),
        };

        const publishedPriceVersion = await publishPriceVersionUseCase.execute(input);

        expect(publishedPriceVersion.id).toBe(input.id);
        expect(publishedPriceVersion.planId).toBe(input.planId);
        expect(publishedPriceVersion.version).toBe(2);
        expect(publishedPriceVersion.interval).toBe(input.interval);
        expect(publishedPriceVersion.price).toEqual(input.price);
        expect(await priceVersionRepository.findById(input.id)).toEqual(publishedPriceVersion);
    });

    it('should preserve the first version when publishing a second version', async () => {
        const { plan, priceVersionRepository, publishPriceVersionUseCase } = await setup();

        await publishPriceVersionUseCase.execute({
            id: 'price-version-1',
            planId: plan.id,
            interval: BillingInterval.MONTHLY,
            price: new Money({ amountMinor: 1000, currency: 'USD' }),
        });
        await publishPriceVersionUseCase.execute({
            id: 'price-version-2',
            planId: plan.id,
            interval: BillingInterval.MONTHLY,
            price: new Money({ amountMinor: 1500, currency: 'USD' }),
        });

        const firstVersion = await priceVersionRepository.findById('price-version-1');
        expect(firstVersion).not.toBeNull();
        expect(firstVersion?.version).toBe(1);
        expect(firstVersion?.price.amountMinor).toBe(1000);
        expect(firstVersion?.price.currency).toBe('USD');
    });

    it('should start monthly and annual prices independently at version 1', async () => {
        const { plan, publishPriceVersionUseCase } = await setup();

        const monthly = await publishPriceVersionUseCase.execute({
            id: 'monthly-price',
            planId: plan.id,
            interval: BillingInterval.MONTHLY,
            price: new Money({ amountMinor: 1000, currency: 'USD' }),
        });
        const annual = await publishPriceVersionUseCase.execute({
            id: 'annual-price',
            planId: plan.id,
            interval: BillingInterval.ANNUAL,
            price: new Money({ amountMinor: 10000, currency: 'USD' }),
        });

        expect(monthly.version).toBe(1);
        expect(annual.version).toBe(1);
    });

    it('should maintain independent version sequences for EUR and USD', async () => {
        const { plan, publishPriceVersionUseCase } = await setup();

        const firstUsd = await publishPriceVersionUseCase.execute({
            id: 'usd-1',
            planId: plan.id,
            interval: BillingInterval.MONTHLY,
            price: new Money({ amountMinor: 1000, currency: 'USD' }),
        });
        const secondUsd = await publishPriceVersionUseCase.execute({
            id: 'usd-2',
            planId: plan.id,
            interval: BillingInterval.MONTHLY,
            price: new Money({ amountMinor: 1500, currency: 'USD' }),
        });
        const firstEur = await publishPriceVersionUseCase.execute({
            id: 'eur-1',
            planId: plan.id,
            interval: BillingInterval.MONTHLY,
            price: new Money({ amountMinor: 900, currency: 'EUR' }),
        });

        expect(firstUsd.version).toBe(1);
        expect(secondUsd.version).toBe(2);
        expect(firstEur.version).toBe(1);
    });

    it('should reject publishing a price for a missing plan without persisting it', async () => {
        const { priceVersionRepository, publishPriceVersionUseCase } = await setup();

        await expect(
            publishPriceVersionUseCase.execute({
                id: 'price-version-1',
                planId: 'missing-plan',
                interval: BillingInterval.MONTHLY,
                price: new Money({ amountMinor: 1000, currency: 'USD' }),
            }),
        ).rejects.toThrow('Plan with ID missing-plan does not exist');

        expect(await priceVersionRepository.findById('price-version-1')).toBeNull();
    });

    it('should accept a zero-priced Money instance', async () => {
        const { plan, publishPriceVersionUseCase } = await setup();

        const publishedPriceVersion = await publishPriceVersionUseCase.execute({
            id: 'price-version-1',
            planId: plan.id,
            interval: BillingInterval.MONTHLY,
            price: new Money({ amountMinor: 0, currency: 'EUR' }),
        });

        expect(publishedPriceVersion.price.amountMinor).toBe(0);
        expect(publishedPriceVersion.version).toBe(1);
    });

    it('should allow publishing a price for an inactive plan', async () => {
        const { plan, publishPriceVersionUseCase } = await setup(false);

        const publishedPriceVersion = await publishPriceVersionUseCase.execute({
            id: 'price-version-1',
            planId: plan.id,
            interval: BillingInterval.MONTHLY,
            price: new Money({ amountMinor: 1000, currency: 'USD' }),
        });

        expect(publishedPriceVersion.planId).toBe(plan.id);
        expect(plan.isActive).toBe(false);
    });

    it('should propagate price version repository save errors', async () => {
        const { plan, priceVersionRepository, publishPriceVersionUseCase } = await setup();

        jest.spyOn(priceVersionRepository, 'save').mockRejectedValueOnce(new Error('Database unavailable'));

        await expect(
            publishPriceVersionUseCase.execute({
                id: 'price-version-1',
                planId: plan.id,
                interval: BillingInterval.MONTHLY,
                price: new Money({ amountMinor: 1000, currency: 'USD' }),
            }),
        ).rejects.toThrow('Database unavailable');
    });

    it('rejects with PlanNotFoundError and saves nothing when the plan does not exist', async () => {
        const { publishPriceVersionUseCase, priceVersionRepository } = await setup();

        const input = {
            id: 'price-1',
            planId: 'missing-plan',
            interval: BillingInterval.MONTHLY,
            price: new Money({ amountMinor: 100, currency: 'EUR' }),
        };

        await expect(publishPriceVersionUseCase.execute(input)).rejects.toThrow(PlanNotFoundError);
        expect(await priceVersionRepository.findById(input.id)).toBeNull();
    });

    it.each([PlanCode.FREE, PlanCode.PRO])('publishes a zero price for a %s plan', async (code) => {
        const { plan, publishPriceVersionUseCase, priceVersionRepository } = await setup(true, code);

        const input = {
            id: 'price-1',
            planId: plan.id,
            interval: BillingInterval.MONTHLY,
            price: new Money({ amountMinor: 0, currency: 'EUR' }),
        };

        const published = await publishPriceVersionUseCase.execute(input);
        const saved = await priceVersionRepository.findById(input.id);

        expect(published.version).toBe(1);
        expect(saved?.planId).toBe(plan.id);
        expect(saved?.price.amountMinor).toBe(0);
        expect(saved?.price.currency).toBe('EUR');
    });

    it('rejects with FreePlanPriceError and saves nothing when a FREE price is positive', async () => {
        const { plan, publishPriceVersionUseCase, priceVersionRepository } = await setup(true, PlanCode.FREE);

        const input = {
            id: 'price-1',
            planId: plan.id,
            interval: BillingInterval.MONTHLY,
            price: new Money({ amountMinor: 1, currency: 'EUR' }),
        };

        await expect(publishPriceVersionUseCase.execute(input)).rejects.toThrow(FreePlanPriceError);
        expect(await priceVersionRepository.findById(input.id)).toBeNull();
    });

    it('should publish concurrent prices with distinct version numbers', async () => {
        const { plan, priceVersionRepository, publishPriceVersionUseCase } = await setup();

        const [first, second] = await Promise.all([
            publishPriceVersionUseCase.execute({
                id: 'price-version-1',
                planId: plan.id,
                interval: BillingInterval.MONTHLY,
                price: new Money({ amountMinor: 1000, currency: 'EUR' }),
            }),
            publishPriceVersionUseCase.execute({
                id: 'price-version-2',
                planId: plan.id,
                interval: BillingInterval.MONTHLY,
                price: new Money({ amountMinor: 1500, currency: 'EUR' }),
            }),
        ]);

        expect([first.version, second.version].sort((a, b) => a - b)).toEqual([1, 2]);

        expect(await priceVersionRepository.findById(first.id)).toEqual(first);
        expect(await priceVersionRepository.findById(second.id)).toEqual(second);
    });

    it('should retrieve the latest version again after a conflict', async () => {
        const { plan, priceVersionRepository, publishPriceVersionUseCase } = await setup();

        const findLatest = jest.spyOn(priceVersionRepository, 'findLatestVersion');

        const save = jest.spyOn(priceVersionRepository, 'save').mockRejectedValueOnce(new PriceVersionConflictError());

        const result = await publishPriceVersionUseCase.execute({
            id: 'price-version-1',
            planId: plan.id,
            interval: BillingInterval.MONTHLY,
            price: new Money({ amountMinor: 1000, currency: 'EUR' }),
        });

        expect(findLatest).toHaveBeenCalledTimes(2);
        expect(save).toHaveBeenCalledTimes(2);
        expect(result.version).toBe(1);
        expect(await priceVersionRepository.findById(result.id)).toEqual(result);
    });

    it('should throw PriceVersionConflictError after three failed attempts', async () => {
        const { plan, priceVersionRepository, publishPriceVersionUseCase } = await setup();

        const findLatest = jest.spyOn(priceVersionRepository, 'findLatestVersion');

        const save = jest.spyOn(priceVersionRepository, 'save').mockRejectedValue(new PriceVersionConflictError());

        await expect(
            publishPriceVersionUseCase.execute({
                id: 'price-version-1',
                planId: plan.id,
                interval: BillingInterval.MONTHLY,
                price: new Money({ amountMinor: 1000, currency: 'EUR' }),
            }),
        ).rejects.toThrow(PriceVersionConflictError);

        expect(findLatest).toHaveBeenCalledTimes(3);
        expect(save).toHaveBeenCalledTimes(3);
        expect(await priceVersionRepository.findById('price-version-1')).toBeNull();
    });
});
