import { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';
import { CURRENCIES, MAX_AMOUNT_MINOR } from '#modules/catalog/domain/valueObjects/money.ts';
import { createPlanOperation } from '#modules/catalog/presentation/routes/createPlan.docs.ts';
import { getLatestPriceVersionOperation } from '#modules/catalog/presentation/routes/getLatestPriceVersion.docs.ts';
import { publishPriceVersionOperation } from '#modules/catalog/presentation/routes/publishPriceVersion.docs.ts';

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
    },
    components: {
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
