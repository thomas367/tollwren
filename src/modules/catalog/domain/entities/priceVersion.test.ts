import { describe, expect, it } from '@jest/globals';

import { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { Money } from '#modules/catalog/domain/valueObjects/money.ts';

describe('PriceVersion', () => {
    const validProps = {
        id: 'price-version-1',
        planId: 'plan-1',
        version: 1,
        interval: BillingInterval.MONTHLY,
        price: new Money({ amountMinor: 1000, currency: 'EUR' }),
    };

    it.each([
        ['monthly', BillingInterval.MONTHLY],
        ['annual', BillingInterval.ANNUAL],
    ] as const)('accepts a valid %s price version', (_name, interval) => {
        const priceVersion = new PriceVersion({ ...validProps, interval });

        expect(priceVersion.id).toBe(validProps.id);
        expect(priceVersion.planId).toBe(validProps.planId);
        expect(priceVersion.version).toBe(validProps.version);
        expect(priceVersion.interval).toBe(interval);
        expect(priceVersion.price.equals(validProps.price)).toBe(true);
    });

    it('accepts a zero-priced Money instance', () => {
        const priceVersion = new PriceVersion({
            ...validProps,
            price: new Money({ amountMinor: 0, currency: 'EUR' }),
        });

        expect(priceVersion.price.amountMinor).toBe(0);
    });

    it.each([
        ['empty ID', ''],
        ['whitespace-only ID', '   '],
    ])('throws for an %s', (_description, id) => {
        expect(() => new PriceVersion({ ...validProps, id })).toThrow('PriceVersion id cannot be empty');
    });

    it.each([
        ['empty plan ID', ''],
        ['whitespace-only plan ID', '   '],
    ])('throws for an %s', (_description, planId) => {
        expect(() => new PriceVersion({ ...validProps, planId })).toThrow('PriceVersion planId cannot be empty');
    });

    it.each([
        ['zero', 0],
        ['negative', -1],
        ['decimal', 1.5],
        ['NaN', Number.NaN],
        ['infinity', Number.POSITIVE_INFINITY],
        ['above the safe integer range', Number.MAX_SAFE_INTEGER + 1],
    ])('throws for a %s version', (_description, version) => {
        expect(() => new PriceVersion({ ...validProps, version })).toThrow(
            'PriceVersion version must be a positive integer',
        );
    });

    it.each([
        ['one', 1],
        ['Number.MAX_SAFE_INTEGER', Number.MAX_SAFE_INTEGER],
    ])('accepts version %s', (_description, version) => {
        expect(new PriceVersion({ ...validProps, version }).version).toBe(version);
    });

    it('throws for an unsupported billing interval', () => {
        const props = { ...validProps, interval: 'WEEKLY' };

        expect(() => {
            Reflect.construct(PriceVersion, [props]);
        }).toThrow('Invalid billing interval');
    });

    it.each([
        ['a missing Money instance', undefined],
        ['a plain object instead of Money', { amountMinor: 1000, currency: 'EUR' }],
    ])('throws for %s', (_description, price) => {
        const props = { ...validProps, price };

        expect(() => {
            Reflect.construct(PriceVersion, [props]);
        }).toThrow('PriceVersion price must be a Money instance');
    });
});
