import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import jwt from 'jsonwebtoken';

import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { InvalidAccessTokenError } from '#modules/identity/domain/errors/invalidAccessTokenError.ts';
import type { JwtConfig } from '#modules/identity/infrastructure/config/jwtConfig.ts';
import { JwtTokenService } from '#modules/identity/infrastructure/security/jwtTokenService.ts';

const NOW = 1_800_000_000;
const USER_ID = '550e8400-e29b-41d4-a716-446655440000';

const config: JwtConfig = {
    secret: Buffer.alloc(32, 1),
    expiresInSeconds: 600,
    issuer: 'tollwren-test',
    audience: 'tollwren-test-api',
};

function createToken(overrides: Record<string, unknown> = {}): string {
    const claims: Record<string, unknown> = {
        sub: USER_ID,
        role: UserRole.USER,
        tokenUse: 'access',
        iss: config.issuer,
        aud: config.audience,
        iat: NOW,
        exp: NOW + config.expiresInSeconds,
        ...overrides,
    };

    for (const key of Object.keys(claims)) {
        if (claims[key] === undefined) {
            delete claims[key];
        }
    }

    return jwt.sign(claims, config.secret, {
        algorithm: 'HS256',
        noTimestamp: !('iat' in claims),
    });
}

describe('JwtTokenService', () => {
    let tokenService: JwtTokenService;

    beforeEach(() => {
        jest.spyOn(Date, 'now').mockReturnValue(NOW * 1000);

        tokenService = new JwtTokenService(config);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('generateAccessToken', () => {
        it('should generate a non-empty access token', async () => {
            const result = await tokenService.generateAccessToken({
                userId: USER_ID,
                role: UserRole.USER,
            });

            expect(typeof result.accessToken).toBe('string');
            expect(result.accessToken.length).toBeGreaterThan(0);
        });

        it('should return the configured expiration duration', async () => {
            const result = await tokenService.generateAccessToken({
                userId: USER_ID,
                role: UserRole.USER,
            });

            expect(result.expiresInSeconds).toBe(config.expiresInSeconds);
        });

        it('should generate a token with the expected claims', async () => {
            const result = await tokenService.generateAccessToken({
                userId: USER_ID,
                role: UserRole.USER,
            });

            const decoded = jwt.verify(result.accessToken, config.secret, {
                algorithms: ['HS256'],
                issuer: config.issuer,
                audience: config.audience,
            });

            expect(decoded).toEqual({
                sub: USER_ID,
                role: UserRole.USER,
                tokenUse: 'access',
                iss: config.issuer,
                aud: config.audience,
                iat: NOW,
                exp: NOW + config.expiresInSeconds,
            });
        });

        it('should use the HS256 algorithm', async () => {
            const result = await tokenService.generateAccessToken({
                userId: USER_ID,
                role: UserRole.USER,
            });

            const decoded = jwt.decode(result.accessToken, { complete: true });

            expect(decoded?.header.alg).toBe('HS256');
        });

        it('should generate a token with the ADMIN role', async () => {
            const result = await tokenService.generateAccessToken({
                userId: USER_ID,
                role: UserRole.ADMIN,
            });

            const decoded = jwt.verify(result.accessToken, config.secret, {
                algorithms: ['HS256'],
            });

            expect(decoded).toMatchObject({
                role: UserRole.ADMIN,
            });
        });
    });

    describe('verifyAccessToken', () => {
        it.each([UserRole.USER, UserRole.ADMIN])('should verify a generated access token for role %s', async (role) => {
            const payload = {
                userId: USER_ID,
                role,
            };

            const { accessToken } = await tokenService.generateAccessToken(payload);

            const result = await tokenService.verifyAccessToken(accessToken);

            expect(result).toEqual(payload);
        });

        it('should return only the application payload', async () => {
            const token = createToken({
                extraClaim: 'some-value',
            });

            const result = await tokenService.verifyAccessToken(token);

            expect(result).toEqual({
                userId: USER_ID,
                role: UserRole.USER,
            });
        });

        it.each(['', 'invalid-token', 'abc.def.ghi', 'abc.def'])(
            'should reject a malformed token: "%s"',
            async (token) => {
                await expect(tokenService.verifyAccessToken(token)).rejects.toThrow(InvalidAccessTokenError);
            },
        );

        it('should reject a token signed with a different secret', async () => {
            const differentTokenService = new JwtTokenService({
                ...config,
                secret: Buffer.alloc(32, 2),
            });

            const { accessToken } = await differentTokenService.generateAccessToken({
                userId: USER_ID,
                role: UserRole.USER,
            });

            await expect(tokenService.verifyAccessToken(accessToken)).rejects.toThrow(InvalidAccessTokenError);
        });

        it('should reject a token with a modified payload', async () => {
            const token = createToken();

            const [header, , signature] = token.split('.');

            const modifiedPayload = Buffer.from(
                JSON.stringify({
                    sub: USER_ID,
                    role: UserRole.ADMIN,
                    tokenUse: 'access',
                    iss: config.issuer,
                    aud: config.audience,
                    iat: NOW,
                    exp: NOW + config.expiresInSeconds,
                }),
            ).toString('base64url');

            const modifiedToken = `${header}.${modifiedPayload}.${signature}`;

            await expect(tokenService.verifyAccessToken(modifiedToken)).rejects.toThrow(InvalidAccessTokenError);
        });

        it('should reject a token signed with an unsupported algorithm', async () => {
            const token = jwt.sign(
                {
                    sub: USER_ID,
                    role: UserRole.USER,
                    tokenUse: 'access',
                    iss: config.issuer,
                    aud: config.audience,
                    iat: NOW,
                    exp: NOW + config.expiresInSeconds,
                },
                config.secret,
                { algorithm: 'HS512' },
            );

            await expect(tokenService.verifyAccessToken(token)).rejects.toThrow(InvalidAccessTokenError);
        });

        it('should reject an expired token', async () => {
            const token = createToken({
                iat: NOW - 1200,
                exp: NOW - 600,
            });

            await expect(tokenService.verifyAccessToken(token)).rejects.toThrow(InvalidAccessTokenError);
        });

        it('should reject a token exactly at its expiration time', async () => {
            const token = createToken({
                iat: NOW - 600,
                exp: NOW,
            });

            await expect(tokenService.verifyAccessToken(token)).rejects.toThrow(InvalidAccessTokenError);
        });

        it('should accept a token one second before expiration', async () => {
            const token = createToken({
                iat: NOW - 599,
                exp: NOW + 1,
            });

            await expect(tokenService.verifyAccessToken(token)).resolves.toEqual({
                userId: USER_ID,
                role: UserRole.USER,
            });
        });

        it('should reject a token that is not active yet', async () => {
            const token = createToken({
                nbf: NOW + 60,
            });

            await expect(tokenService.verifyAccessToken(token)).rejects.toThrow(InvalidAccessTokenError);
        });

        it.each([
            { scenario: 'missing issuer', claims: { iss: undefined } },
            { scenario: 'incorrect issuer', claims: { iss: 'another-issuer' } },
            { scenario: 'missing audience', claims: { aud: undefined } },
            { scenario: 'incorrect audience', claims: { aud: 'another-audience' } },
        ])('should reject a token with $scenario', async ({ claims }) => {
            const token = createToken(claims);

            await expect(tokenService.verifyAccessToken(token)).rejects.toThrow(InvalidAccessTokenError);
        });

        it.each([
            { scenario: 'missing subject', claims: { sub: undefined } },
            { scenario: 'empty subject', claims: { sub: '' } },
            { scenario: 'non-string subject', claims: { sub: 123 } },
            { scenario: 'invalid UUID', claims: { sub: 'invalid-uuid' } },
            { scenario: 'missing role', claims: { role: undefined } },
            { scenario: 'unknown role', claims: { role: 'SUPER_ADMIN' } },
            { scenario: 'lowercase role', claims: { role: 'user' } },
            { scenario: 'numeric role', claims: { role: 123 } },
            { scenario: 'null role', claims: { role: null } },
            { scenario: 'missing token use', claims: { tokenUse: undefined } },
            { scenario: 'refresh token use', claims: { tokenUse: 'refresh' } },
            { scenario: 'unknown token use', claims: { tokenUse: 'unknown' } },
        ])('should reject a token with $scenario', async ({ claims }) => {
            const token = createToken(claims);

            await expect(tokenService.verifyAccessToken(token)).rejects.toThrow(InvalidAccessTokenError);
        });

        it.each([
            { scenario: 'missing issued-at timestamp', claims: { iat: undefined } },
            { scenario: 'negative issued-at timestamp', claims: { iat: -1 } },
            { scenario: 'fractional issued-at timestamp', claims: { iat: NOW - 0.5 } },
            { scenario: 'missing expiration timestamp', claims: { exp: undefined } },
            { scenario: 'fractional expiration timestamp', claims: { exp: NOW + 600.5 } },
            { scenario: 'unsafe expiration timestamp', claims: { exp: Number.MAX_SAFE_INTEGER + 1 } },
            {
                scenario: 'expiration equal to issued-at timestamp',
                claims: { iat: NOW + 100, exp: NOW + 100 },
            },
            {
                scenario: 'expiration before issued-at timestamp',
                claims: { iat: NOW + 200, exp: NOW + 100 },
            },
        ])('should reject a token with $scenario', async ({ claims }) => {
            const token = createToken(claims);

            await expect(tokenService.verifyAccessToken(token)).rejects.toThrow(InvalidAccessTokenError);
        });

        it('should propagate unexpected infrastructure errors', async () => {
            const unexpectedError = new Error('Unexpected infrastructure error');

            jest.spyOn(jwt, 'verify').mockImplementationOnce(() => {
                throw unexpectedError;
            });

            await expect(tokenService.verifyAccessToken('token')).rejects.toBe(unexpectedError);
        });
    });
});
