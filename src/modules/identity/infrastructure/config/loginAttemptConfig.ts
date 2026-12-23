export interface LoginAttemptConfig {
    secret: Buffer;
}

export function loadLoginAttemptConfig(env: NodeJS.ProcessEnv): LoginAttemptConfig {
    const secret = env.LOGIN_ATTEMPT_HMAC_SECRET;

    if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) {
        throw new Error('LOGIN_ATTEMPT_HMAC_SECRET must contain exactly 64 hexadecimal characters');
    }

    const convertedSecret = Buffer.from(secret, 'hex');

    return {
        secret: convertedSecret,
    };
}
