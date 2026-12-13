import { describe, expect, it } from '@jest/globals';

import { InvalidPasswordError } from '#modules/identity/domain/errors/invalidPasswordError.ts';
import { validatePassword } from '#modules/identity/domain/policies/passwordPolicy.ts';

describe('validatePassword', () => {
    describe('Valid passwords', () => {
        it.each(['Password1!', 'Tollwren@2026', 'Abc123!@#$', '!StrongPassword99', '1234Abcd!'])(
            'should accept a valid password: %s',
            (password) => {
                expect(() => validatePassword(password)).not.toThrow();
            },
        );

        it('should accept a password containing exactly 8 characters', () => {
            expect(() => validatePassword('Abcdef1!')).not.toThrow();
        });

        it('should accept a password containing exactly 32 characters', () => {
            const password = 'Aa1!' + 'a'.repeat(28);

            expect(() => validatePassword(password)).not.toThrow();
        });

        it.each([...'!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~'])('should accept the special character %s', (character) => {
            const password = `Password1${character}`;

            expect(() => validatePassword(password)).not.toThrow();
        });
    });

    describe('Password length', () => {
        it('should reject an empty password', () => {
            expect(() => validatePassword('')).toThrow(InvalidPasswordError);
        });

        it('should reject a password containing 7 characters', () => {
            expect(() => validatePassword('Abcde1!')).toThrow(InvalidPasswordError);
        });

        it('should reject a password containing 33 characters', () => {
            const password = 'Aa1!' + 'a'.repeat(29);

            expect(() => validatePassword(password)).toThrow(InvalidPasswordError);
        });

        it('should reject an excessively long password', () => {
            const password = 'Aa1!' + 'a'.repeat(1000);

            expect(() => validatePassword(password)).toThrow(InvalidPasswordError);
        });
    });

    describe('Password composition', () => {
        it('should reject a password without a lowercase letter', () => {
            expect(() => validatePassword('PASSWORD1!')).toThrow(InvalidPasswordError);
        });

        it('should reject a password without an uppercase letter', () => {
            expect(() => validatePassword('password1!')).toThrow(InvalidPasswordError);
        });

        it('should reject a password without a digit', () => {
            expect(() => validatePassword('Password!')).toThrow(InvalidPasswordError);
        });

        it('should reject a password without a special character', () => {
            expect(() => validatePassword('Password1')).toThrow(InvalidPasswordError);
        });

        it.each(['abcdefgh', 'ABCDEFGH', '12345678', '!!!!!!!!'])(
            'should reject a password containing only one character category: %s',
            (password) => {
                expect(() => validatePassword(password)).toThrow(InvalidPasswordError);
            },
        );
    });

    describe('Whitespace', () => {
        it.each([
            ['leading space', ' Password1!'],
            ['trailing space', 'Password1! '],
            ['internal space', 'Pass word1!'],
            ['multiple spaces', 'Pass   word1!'],
            ['tab', 'Password1!\t'],
            ['newline', 'Password1!\n'],
            ['carriage return', 'Password1!\r'],
            ['non-breaking space', 'Password1!\u00A0'],
        ])('should reject a password containing %s', (_, password) => {
            expect(() => validatePassword(password)).toThrow(InvalidPasswordError);
        });
    });

    describe('Unsupported characters', () => {
        it.each([
            ['Greek characters', 'Password1!α'],
            ['Chinese characters', 'Password1!中'],
            ['Cyrillic characters', 'Password1!Я'],
            ['accented characters', 'Pässword1!'],
            ['emoji', 'Password1!🔥'],
            ['zero-width space', 'Password1!\u200B'],
            ['null character', 'Password1!\x00'],
            ['backspace', 'Password1!\x08'],
            ['escape character', 'Password1!\x1B'],
            ['delete character', 'Password1!\x7F'],
        ])('should reject a password containing %s', (_, password) => {
            expect(() => validatePassword(password)).toThrow(InvalidPasswordError);
        });
    });
});
