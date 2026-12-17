export interface JwtConfig {
    secret: Buffer;
    expiresInSeconds: number;
    issuer: string;
    audience: string;
}

export function loadJwtConfig(env: NodeJS.ProcessEnv): JwtConfig {
    const tokenSecret = env.JWT_ACCESS_TOKEN_SECRET;
    const tokenDuration = env.JWT_ACCESS_TOKEN_EXPIRES_IN_SECONDS;
    const tokenIssuer = env.JWT_ISSUER;
    const tokenAudience = env.JWT_AUDIENCE;

    if (!tokenSecret || !/^[a-f0-9]{64}$/i.test(tokenSecret)) {
        throw new Error('JWT_ACCESS_TOKEN_SECRET must contain exactly 64 hexadecimal characters');
    }

    const expiresInSeconds = tokenDuration && /^[0-9]+$/.test(tokenDuration) ? Number(tokenDuration) : Number.NaN;

    if (!Number.isSafeInteger(expiresInSeconds) || expiresInSeconds <= 0) {
        throw new Error('JWT_ACCESS_TOKEN_EXPIRES_IN_SECONDS must be a positive integer');
    }

    if (!tokenIssuer?.trim() || tokenIssuer.includes('\u0000')) {
        throw new Error('JWT_ISSUER cannot be empty');
    }

    if (!tokenAudience?.trim() || tokenAudience.includes('\u0000')) {
        throw new Error('JWT_AUDIENCE cannot be empty');
    }

    const convertedSecret = Buffer.from(tokenSecret, 'hex');

    return {
        secret: convertedSecret,
        expiresInSeconds: Number(tokenDuration),
        issuer: tokenIssuer.trim(),
        audience: tokenAudience.trim(),
    };
}
