import { InvalidAccessTokenError } from '#modules/identity/domain/errors/invalidAccessTokenError.ts';

export function extractBearerToken(authorization: string | undefined): string {
    if (!authorization) {
        throw new InvalidAccessTokenError();
    }

    const match = /^Bearer +([a-z0-9._~+/-]+=*)$/i.exec(authorization);

    if (!match?.[1]) {
        throw new InvalidAccessTokenError();
    }

    return match[1];
}
