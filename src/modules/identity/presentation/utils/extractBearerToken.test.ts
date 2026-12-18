import { describe, expect, it } from '@jest/globals';

import { InvalidAccessTokenError } from '#modules/identity/domain/errors/invalidAccessTokenError.ts';
import { extractBearerToken } from '#modules/identity/presentation/utils/extractBearerToken.ts';

describe('extractBearerToken', () => {
    describe('Valid authorization headers', () => {
        it.each([
            {
                scenario: 'a standard Bearer token',
                authorization: 'Bearer abc.def.ghi',
                expected: 'abc.def.ghi',
            },
            {
                scenario: 'a lowercase authentication scheme',
                authorization: 'bearer abc.def.ghi',
                expected: 'abc.def.ghi',
            },
            {
                scenario: 'an uppercase authentication scheme',
                authorization: 'BEARER abc.def.ghi',
                expected: 'abc.def.ghi',
            },
            {
                scenario: 'a mixed-case authentication scheme',
                authorization: 'BeArEr abc.def.ghi',
                expected: 'abc.def.ghi',
            },
            {
                scenario: 'multiple spaces between scheme and token',
                authorization: 'Bearer   abc.def.ghi',
                expected: 'abc.def.ghi',
            },
            {
                scenario: 'a case-sensitive token',
                authorization: 'Bearer AbC.DeF.GhI',
                expected: 'AbC.DeF.GhI',
            },
            {
                scenario: 'a token containing supported special characters',
                authorization: 'Bearer abc-DEF_123.~+/',
                expected: 'abc-DEF_123.~+/',
            },
            {
                scenario: 'a token containing trailing padding',
                authorization: 'Bearer abc123==',
                expected: 'abc123==',
            },
            {
                scenario: 'a token without JWT structure',
                authorization: 'Bearer abc',
                expected: 'abc',
            },
        ])('should extract $scenario', ({ authorization, expected }) => {
            expect(extractBearerToken(authorization)).toBe(expected);
        });
    });

    describe('Invalid authorization headers', () => {
        it.each([
            {
                scenario: 'a missing authorization header',
                authorization: undefined,
            },
            {
                scenario: 'an empty authorization header',
                authorization: '',
            },
            {
                scenario: 'a whitespace-only authorization header',
                authorization: '   ',
            },
            {
                scenario: 'a missing token',
                authorization: 'Bearer',
            },
            {
                scenario: 'an empty token',
                authorization: 'Bearer ',
            },
            {
                scenario: 'a whitespace-only token',
                authorization: 'Bearer    ',
            },
            {
                scenario: 'a Basic authentication scheme',
                authorization: 'Basic abc.def.ghi',
            },
            {
                scenario: 'an unsupported authentication scheme',
                authorization: 'Token abc.def.ghi',
            },
            {
                scenario: 'a missing authentication scheme',
                authorization: 'abc.def.ghi',
            },
            {
                scenario: 'a missing separator',
                authorization: 'Bearerabc.def.ghi',
            },
            {
                scenario: 'a tab instead of a space',
                authorization: 'Bearer\tabc.def.ghi',
            },
            {
                scenario: 'a token containing spaces',
                authorization: 'Bearer abc def',
            },
            {
                scenario: 'additional credentials',
                authorization: 'Bearer abc.def.ghi extra',
            },
            {
                scenario: 'multiple Bearer tokens',
                authorization: 'Bearer abc, Bearer def',
            },
            {
                scenario: 'leading whitespace',
                authorization: ' Bearer abc.def.ghi',
            },
            {
                scenario: 'trailing whitespace',
                authorization: 'Bearer abc.def.ghi ',
            },
            {
                scenario: 'a token containing a newline',
                authorization: 'Bearer abc\ndef',
            },
            {
                scenario: 'a token containing a null character',
                authorization: 'Bearer abc\u0000def',
            },
            {
                scenario: 'a token containing unsupported special characters',
                authorization: 'Bearer abc!@#def',
            },
            {
                scenario: 'a token containing Unicode characters',
                authorization: 'Bearer αβγ',
            },
            {
                scenario: 'a token containing invalid padding',
                authorization: 'Bearer abc==def',
            },
            {
                scenario: 'a token containing only padding',
                authorization: 'Bearer ===',
            },
        ])('should reject $scenario', ({ authorization }) => {
            expect(() => extractBearerToken(authorization)).toThrow(InvalidAccessTokenError);
        });
    });
});
