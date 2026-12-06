import { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';
import { createPlanOperation } from '#modules/catalog/presentation/routes/createPlan.docs.ts';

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
