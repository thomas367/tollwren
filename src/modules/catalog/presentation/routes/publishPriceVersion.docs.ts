export const publishPriceVersionOperation = {
    tags: ['Catalog'],
    operationId: 'publishPriceVersion',
    summary: 'Publish a price version for a plan',
    description:
        'Creates an immutable price version. Version numbers start at 1 and increase independently ' +
        'for each combination of plan, billing interval, and currency. A Free plan must have a price of zero. ' +
        'Requires the ADMIN role.',
    security: [{ bearerAuth: [] }],
    parameters: [
        {
            name: 'planId',
            in: 'path',
            required: true,
            description: 'ID of the plan to publish a price for.',
            schema: { type: 'string', format: 'uuid' },
            example: 'c80109c5-e723-4a81-9214-d60994e9401e',
        },
    ],
    requestBody: {
        required: true,
        content: {
            'application/json': {
                schema: { $ref: '#/components/schemas/PublishPriceVersionRequest' },
                examples: {
                    monthlyPro: {
                        summary: 'Monthly Pro price of €12.99',
                        value: { interval: 'MONTHLY', amountMinor: 1299, currency: 'EUR' },
                    },
                    monthlyFree: {
                        summary: 'Monthly Free price in USD',
                        value: { interval: 'MONTHLY', amountMinor: 0, currency: 'USD' },
                    },
                },
            },
        },
    },
    responses: {
        '201': {
            description: 'Price version published.',
            content: {
                'application/json': {
                    schema: { $ref: '#/components/schemas/PriceVersion' },
                    example: {
                        id: '36a5aa54-a1d4-4216-bd30-c2db293ae25e',
                        planId: 'c80109c5-e723-4a81-9214-d60994e9401e',
                        version: 1,
                        interval: 'MONTHLY',
                        amountMinor: 1299,
                        currency: 'EUR',
                    },
                },
            },
        },
        '400': {
            description: 'Invalid plan ID, invalid request body, or a nonzero price for a Free plan.',
            content: {
                'application/json': {
                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                    examples: {
                        invalidCurrency: {
                            summary: 'Unsupported currency',
                            value: { error: 'Invalid currency' },
                        },
                        freePlanPrice: {
                            summary: 'Nonzero price for a Free plan',
                            value: { error: 'Free plan must have zero price' },
                        },
                    },
                },
            },
        },
        '401': {
            $ref: '#/components/responses/UnauthorizedError',
        },
        '403': {
            $ref: '#/components/responses/ForbiddenError',
        },
        '404': {
            description: 'The plan ID is valid, but the plan does not exist.',
            content: {
                'application/json': {
                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                    example: {
                        error: 'Plan with ID c80109c5-e723-4a81-9214-d60994e9401e does not exist',
                    },
                },
            },
        },
        '409': {
            description: 'Price version publishing conflict after exhausting retry attempts.',
            content: {
                'application/json': {
                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                    example: {
                        error: 'Price version already exists for this pricing sequence',
                    },
                },
            },
        },
    },
};
