import { describe, expect, it } from '@jest/globals';
import { Money } from '#/modules/catalog/domain/value-objects/money.ts';
import type { Currency } from '#/modules/catalog/domain/value-objects/money.ts';

describe('Money', () => {
    it('should create a valid Money object USD', () => {
        const money = new Money({ amountMinor: 1000, currency: 'USD' });

        expect(money.amountMinor).toBe(1000);
        expect(money.currency).toBe('USD');
    });

    it('should create a valid Money object EUR', () => {
        const money = new Money({ amountMinor: 500, currency: 'EUR' });

        expect(money.amountMinor).toBe(500);
        expect(money.currency).toBe('EUR');
    });

    it('should create a valid Money object with zero amount', () => {
        const money = new Money({ amountMinor: 0, currency: 'EUR' });

        expect(money.amountMinor).toBe(0);
        expect(money.currency).toBe('EUR');
    });

    it('should accept the maximum allowed amountMinor', () => {
        const money = new Money({
            amountMinor: 999_999_999,
            currency: 'USD',
        });

        expect(money.amountMinor).toBe(999_999_999);
        expect(money.currency).toBe('USD');
    });

    it.each([-1, 1000.5, NaN, Infinity])('should throw an error for invalid amountMinor: %s', (amountMinor) => {
        expect(() => {
            new Money({ amountMinor, currency: 'EUR' });
        }).toThrow('Amount must be a non-negative integer');
    });

    it('should throw an error for invalid currency', () => {
        expect(() => {
            new Money({ amountMinor: 1000, currency: 'GBP' as Currency });
        }).toThrow('Invalid currency: GBP');
    });

    it('should throw an error for amountMinor exceeding maximum value', () => {
        expect(() => {
            new Money({ amountMinor: 1_000_000_000, currency: 'USD' });
        }).toThrow('Amount exceeds the maximum allowed value');
    });

    it('should correctly compare two Money objects for equality', () => {
        const money1 = new Money({ amountMinor: 1000, currency: 'USD' });
        const money2 = new Money({ amountMinor: 1000, currency: 'USD' });
        const money3 = new Money({ amountMinor: 2000, currency: 'USD' });
        const money4 = new Money({ amountMinor: 1000, currency: 'EUR' });

        expect(money1.equals(money2)).toBe(true);
        expect(money1.equals(money3)).toBe(false);
        expect(money1.equals(money4)).toBe(false);
        expect(money3.equals(money4)).toBe(false);
    });
});
