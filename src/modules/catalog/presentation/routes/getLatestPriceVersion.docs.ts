import { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { CURRENCIES } from '#modules/catalog/domain/valueObjects/money.ts';

export const getLatestPriceVersionOperation = {
    tags: ['Catalog'],
    operationId: 'getLatestPriceVersion',
    summary: 'Get the latest published price for a plan',
    description: 'Returns the highest published version for the requested plan, billing interval, and currency.',
    security: [],
    parameters: [
        {
            name: 'planId',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
            example: '2b309447-273f-41ae-80e7-ab5a988e40cc',
        },
        {
            name: 'interval',
            in: 'query',
            required: true,
            schema: { type: 'string', enum: Object.values(BillingInterval) },
            example: BillingInterval.MONTHLY,
        },
        {
            name: 'currency',
            in: 'query',
            required: true,
            schema: { type: 'string', enum: [...CURRENCIES] },
            example: 'EUR',
        },
    ],
    responses: {
        '200': {
            description: 'Latest matching price version.',
            content: {
                'application/json': {
                    schema: { $ref: '#/components/schemas/LatestPriceVersionResponse' },
                    example: {
                        id: '75d5f895-bd77-4b2a-91af-c5953a378000',
                        planId: '2b309447-273f-41ae-80e7-ab5a988e40cc',
                        version: 2,
                        interval: 'MONTHLY',
                        amountMinor: 1499,
                        currency: 'EUR',
                        amount: '14.99',
                    },
                },
            },
        },
        '400': {
            description: 'Invalid plan ID, or a missing, unsupported, or repeated query parameter.',
            content: {
                'application/json': {
                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                    example: { error: 'Invalid plan ID' },
                },
            },
        },
        '404': {
            description: 'No published price matches this plan, interval, and currency.',
            content: {
                'application/json': {
                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                    example: { error: 'No price published for this plan, interval, and currency' },
                },
            },
        },
        '500': {
            description: 'An unexpected error occurred while retrieving the price.',
        },
    },
};
