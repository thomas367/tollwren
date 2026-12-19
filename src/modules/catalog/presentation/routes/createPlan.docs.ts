export const createPlanOperation = {
    tags: ['Catalog'],
    operationId: 'createPlan',
    summary: 'Create a subscription plan',
    description: 'Creates an active plan with a server-generated ID. Requires the ADMIN role.',
    security: [{ bearerAuth: [] }],
    requestBody: {
        required: true,
        content: {
            'application/json': {
                schema: { $ref: '#/components/schemas/CreatePlanRequest' },
            },
        },
    },
    responses: {
        '201': {
            description: 'Plan created',
            content: {
                'application/json': {
                    schema: { $ref: '#/components/schemas/Plan' },
                },
            },
        },
        '400': {
            description: 'Invalid plan input',
            content: {
                'application/json': {
                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                    example: { error: 'Invalid plan code' },
                },
            },
        },
        '401': {
            $ref: '#/components/responses/UnauthorizedError',
        },
        '403': {
            $ref: '#/components/responses/ForbiddenError',
        },
        '409': {
            description: 'Plan code already exists',
            content: {
                'application/json': {
                    schema: { $ref: '#/components/schemas/ErrorResponse' },
                    example: { error: 'A plan with code PRO already exists' },
                },
            },
        },
    },
};
