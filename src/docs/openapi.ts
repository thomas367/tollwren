import { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';
import { CURRENCIES, MAX_AMOUNT_MINOR } from '#modules/catalog/domain/valueObjects/money.ts';
import { createPlanOperation } from '#modules/catalog/presentation/routes/createPlan.docs.ts';
import { getLatestPriceVersionOperation } from '#modules/catalog/presentation/routes/getLatestPriceVersion.docs.ts';
import { publishPriceVersionOperation } from '#modules/catalog/presentation/routes/publishPriceVersion.docs.ts';
import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { loginUserOperation } from '#modules/identity/presentation/routes/loginUser.docs.ts';
import { logoutUserOperation } from '#modules/identity/presentation/routes/logoutUser.docs.ts';
import { refreshAccessTokenOperation } from '#modules/identity/presentation/routes/refreshAccessToken.docs.ts';
import { registerUserOperation } from '#modules/identity/presentation/routes/registerUser.docs.ts';

const planCode = {
    type: 'string',
    enum: Object.values(PlanCode),
    example: 'PRO',
};

const planName = {
    type: 'string',
    minLength: 1,
    maxLength: 255,
    pattern: '\\S',
    example: 'Pro',
};

const priceProperties = {
    interval: {
        type: 'string',
        enum: Object.values(BillingInterval),
        example: BillingInterval.MONTHLY,
    },
    amountMinor: {
        type: 'integer',
        minimum: 0,
        maximum: MAX_AMOUNT_MINOR,
        description: 'Amount in minor currency units. For EUR, 1299 means €12.99. A Free plan requires 0.',
        example: 1299,
    },
    currency: {
        type: 'string',
        enum: [...CURRENCIES],
        example: 'EUR',
    },
};

export const openapi = {
    openapi: '3.0.3',
    info: {
        title: 'Tollwren API',
        version: '1.0.0',
    },
    paths: {
        '/plans': {
            post: createPlanOperation,
        },
        '/plans/{planId}/priceVersions': {
            post: publishPriceVersionOperation,
        },
        '/plans/{planId}/priceVersions/latest': {
            get: getLatestPriceVersionOperation,
        },
        '/auth/register': {
            post: registerUserOperation,
        },
        '/auth/login': {
            post: loginUserOperation,
        },
        '/auth/logout': {
            post: logoutUserOperation,
        },
        '/auth/refresh': {
            post: refreshAccessTokenOperation,
        },
    },
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Enter the access token obtained from POST /auth/login without the Bearer prefix.',
            },
        },
        responses: {
            UnauthorizedError: {
                description: 'Access token is missing, invalid or expired.',
                headers: {
                    'WWW-Authenticate': {
                        description: 'Authentication scheme required to access this resource.',
                        schema: {
                            type: 'string',
                            example: 'Bearer realm="tollwren"',
                        },
                    },
                },
                content: {
                    'application/json': {
                        schema: {
                            $ref: '#/components/schemas/ErrorResponse',
                        },
                        example: {
                            error: 'Invalid or expired access token',
                        },
                    },
                },
            },
            ForbiddenError: {
                description: 'The authenticated user does not have permission to access this resource.',
                content: {
                    'application/json': {
                        schema: {
                            $ref: '#/components/schemas/ErrorResponse',
                        },
                        example: {
                            error: 'Forbidden',
                        },
                    },
                },
            },
        },
        schemas: {
            CreatePlanRequest: {
                type: 'object',
                required: ['code', 'name'],
                properties: {
                    code: planCode,
                    name: planName,
                },
            },
            Plan: {
                type: 'object',
                required: ['id', 'code', 'name', 'isActive'],
                properties: {
                    id: {
                        type: 'string',
                        format: 'uuid',
                        example: '550e8400-e29b-41d4-a716-446655440000',
                    },
                    code: planCode,
                    name: planName,
                    isActive: {
                        type: 'boolean',
                        example: true,
                    },
                },
            },
            PublishPriceVersionRequest: {
                type: 'object',
                required: ['interval', 'amountMinor', 'currency'],
                properties: priceProperties,
            },
            PriceVersion: {
                type: 'object',
                required: ['id', 'planId', 'version', 'interval', 'amountMinor', 'currency'],
                properties: {
                    id: {
                        type: 'string',
                        format: 'uuid',
                        description: 'ID of this specific price version.',
                    },
                    planId: {
                        type: 'string',
                        format: 'uuid',
                        description: 'ID of the plan that owns this price version.',
                    },
                    version: {
                        type: 'integer',
                        minimum: 1,
                        description: 'Version number for this plan, billing interval, and currency.',
                        example: 1,
                    },
                    ...priceProperties,
                },
            },
            LatestPriceVersionResponse: {
                allOf: [
                    { $ref: '#/components/schemas/PriceVersion' },
                    {
                        type: 'object',
                        required: ['amount'],
                        properties: {
                            amount: {
                                type: 'string',
                                pattern: '^[0-9]+\\.[0-9]{2}$',
                                description:
                                    'Price in major currency units with two decimal places. A zero price is "0.00".',
                                example: '14.99',
                            },
                        },
                    },
                ],
            },
            RegisterUserRequest: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                    email: {
                        type: 'string',
                        format: 'email',
                        description:
                            'Trimmed and lowercased before validation. Maximum 254 characters after normalization.',
                        example: 'thomas@example.com',
                    },
                    password: {
                        type: 'string',
                        format: 'password',
                        writeOnly: true,
                        minLength: 8,
                        maxLength: 32,
                        pattern: '^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9])[!-~]+$',
                        description:
                            'Printable ASCII without spaces. Include at least one lowercase letter, ' +
                            'one uppercase letter, one digit and one special character.',
                        example: 'Tollwren1!',
                    },
                },
            },
            RegisterUserResponse: {
                type: 'object',
                required: ['id', 'email', 'role', 'isActive'],
                additionalProperties: false,
                properties: {
                    id: {
                        type: 'string',
                        format: 'uuid',
                        example: '550e8400-e29b-41d4-a716-446655440000',
                    },
                    email: {
                        type: 'string',
                        format: 'email',
                        maxLength: 254,
                        example: 'thomas@example.com',
                    },
                    role: {
                        type: 'string',
                        enum: [UserRole.USER],
                        example: UserRole.USER,
                    },
                    isActive: {
                        type: 'boolean',
                        enum: [true],
                        example: true,
                    },
                },
            },
            LoginUserRequest: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                    email: {
                        type: 'string',
                        format: 'email',
                        description: 'Registered email address. Trimmed and lowercased before authentication.',
                        example: 'thomas@example.com',
                    },
                    password: {
                        type: 'string',
                        format: 'password',
                        writeOnly: true,
                        minLength: 1,
                        description: 'Existing account password. Passed unchanged to password verification.',
                        example: 'Tollwren1!',
                    },
                },
            },
            LoginUserResponse: {
                type: 'object',
                required: ['accessToken', 'tokenType', 'expiresInSeconds', 'refreshToken'],
                additionalProperties: false,
                properties: {
                    accessToken: {
                        type: 'string',
                        description: 'Signed JWT access token for authenticated requests.',
                        example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.example.signature',
                    },
                    tokenType: {
                        type: 'string',
                        enum: ['Bearer'],
                        example: 'Bearer',
                    },
                    expiresInSeconds: {
                        type: 'integer',
                        minimum: 1,
                        description: 'Access token lifetime in seconds.',
                        example: 900,
                    },
                    refreshToken: {
                        type: 'string',
                        description:
                            'Single-use opaque refresh token. ' +
                            'The session expires seven days after login. ' +
                            'Each successful refresh replaces this token without extending the session expiration.',
                        example: 'xK9mP2vL7qN4sR8wY1zB6cD3fG5hJ0aT9uE2iO7pQ4M',
                    },
                },
            },
            LogoutUserRequest: {
                type: 'object',
                required: ['refreshToken'],
                properties: {
                    refreshToken: {
                        type: 'string',
                        minLength: 1,
                        pattern: '\\S',
                        not: {
                            pattern: '\\u0000',
                        },
                        writeOnly: true,
                        description:
                            'Opaque refresh token identifying the session to revoke. ' +
                            'The token is case-sensitive and must be supplied unchanged.',
                        example: 'xK9mP2vL7qN4sR8wY1zB6cD3fG5hJ0aT9uE2iO7pQ4M',
                    },
                },
            },
            RefreshAccessTokenRequest: {
                type: 'object',
                required: ['refreshToken'],
                properties: {
                    refreshToken: {
                        type: 'string',
                        minLength: 1,
                        pattern: '\\S',
                        not: {
                            pattern: '\\u0000',
                        },
                        writeOnly: true,
                        description:
                            'Current opaque refresh token. ' +
                            'The token is case-sensitive and must be supplied unchanged.',
                        example: 'xK9mP2vL7qN4sR8wY1zB6cD3fG5hJ0aT9uE2iO7pQ4M',
                    },
                },
            },
            RefreshAccessTokenResponse: {
                type: 'object',
                required: ['accessToken', 'tokenType', 'expiresInSeconds', 'refreshToken'],
                additionalProperties: false,
                properties: {
                    accessToken: {
                        type: 'string',
                        description: 'New signed JWT access token for authenticated requests.',
                        example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.example.signature',
                    },
                    tokenType: {
                        type: 'string',
                        enum: ['Bearer'],
                        example: 'Bearer',
                    },
                    expiresInSeconds: {
                        type: 'integer',
                        minimum: 1,
                        description: 'Access token lifetime in seconds.',
                        example: 900,
                    },
                    refreshToken: {
                        type: 'string',
                        description:
                            'New single-use opaque refresh token. ' +
                            'The client must replace its previous refresh token with this value. ' +
                            'The original session expiration remains unchanged.',
                        example: 'pR8nK3xW7mQ2vL9sD4fG6hJ1aB5cE0tY8uI3oP7zX4A',
                    },
                },
            },
            ErrorResponse: {
                type: 'object',
                required: ['error'],
                properties: {
                    error: { type: 'string' },
                },
            },
        },
    },
};
