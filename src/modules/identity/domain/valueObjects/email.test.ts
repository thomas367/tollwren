import { describe, expect, it } from '@jest/globals';

import { Email } from '#modules/identity/domain/valueObjects/email.ts';

describe('Email', () => {
    it('should create a valid email address', () => {
        const email = new Email('thomas@example.com');

        expect(email.email).toBe('thomas@example.com');
    });

    it('should convert the email address to lowercase', () => {
        const email = new Email('Thomas@Example.COM');

        expect(email.email).toBe('thomas@example.com');
    });

    it('should trim surrounding whitespace', () => {
        const email = new Email('  thomas@example.com  ');

        expect(email.email).toBe('thomas@example.com');
    });

    it('should normalize both casing and whitespace', () => {
        const email = new Email('  Thomas@Example.COM  ');

        expect(email.email).toBe('thomas@example.com');
    });

    it.each([
        'thomas+test@example.com',
        'thomas.liakos@example.com',
        'thomas123@example.com',
        'thomas@example.co.uk',
        'thomas@sub.example.com',
    ])('should accept a valid email address: %s', (value) => {
        const email = new Email(value);

        expect(email.email).toBe(value);
    });

    it.each(['', '   ', '\t', '\n'])('should reject an empty email address: %s', (value) => {
        expect(() => new Email(value)).toThrow();
    });

    it.each([
        'thomas',
        'thomas@',
        '@example.com',
        'thomas@@example.com',
        'thomas@example@com',
        'thomas..test@example.com',
        'thomas@example',
        'thomas@.com',
        'thomas@example.',
        'thomas@example..com',
        'tho mas@example.com',
        'thomas@exam ple.com',
        'thomas\t@example.com',
        'thomas@exam\nple.com',
    ])('should reject an invalid email address: %s', (value) => {
        expect(() => new Email(value)).toThrow();
    });

    it('should accept an email address containing exactly 254 characters', () => {
        const value = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(61)}`;

        expect(value).toHaveLength(254);

        const email = new Email(value);

        expect(email.email).toBe(value);
    });

    it('should reject an email address exceeding 254 characters', () => {
        const value = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(62)}`;

        expect(value).toHaveLength(255);
        expect(() => new Email(value)).toThrow();
    });

    it('should consider identical email addresses equal', () => {
        const email1 = new Email('thomas@example.com');
        const email2 = new Email('thomas@example.com');

        expect(email1.equals(email2)).toBe(true);
    });

    it('should consider normalized email addresses equal', () => {
        const email1 = new Email('  Thomas@Example.COM  ');
        const email2 = new Email('thomas@example.com');

        expect(email1.equals(email2)).toBe(true);
    });

    it('should consider different email addresses unequal', () => {
        const email1 = new Email('thomas@example.com');
        const email2 = new Email('john@example.com');

        expect(email1.equals(email2)).toBe(false);
    });

    it('should consider email addresses with different domains unequal', () => {
        const email1 = new Email('thomas@example.com');
        const email2 = new Email('thomas@example.org');

        expect(email1.equals(email2)).toBe(false);
    });
});
