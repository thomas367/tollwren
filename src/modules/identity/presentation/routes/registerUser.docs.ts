const errorSchema = { $ref: '#/components/schemas/ErrorResponse' };

export const registerUserOperation = {
    tags: ['Identity'],
    operationId: 'registerUser',
    summary: 'Register a user',
    description:
        'Creates an active USER account with a server-generated ID. ' +
        'The server ignores extra fields, including id, role and isActive. Registration does not issue tokens.',
    security: [],
    requestBody: {
        required: true,
        content: {
            'application/json': {
                schema: { $ref: '#/components/schemas/RegisterUserRequest' },
            },
        },
    },
    responses: {
        '201': {
            description: 'User registered',
            content: {
                'application/json': {
                    schema: { $ref: '#/components/schemas/RegisterUserResponse' },
                },
            },
        },
        '400': {
            description: 'Invalid request body, email or password',
            content: {
                'application/json': {
                    schema: errorSchema,
                    examples: {
                        invalidBody: {
                            value: { error: 'Email must be a string' },
                        },
                        invalidEmail: {
                            value: { error: 'Invalid email format' },
                        },
                        invalidPassword: {
                            value: { error: 'Password must contain at least 8 characters' },
                        },
                    },
                },
            },
        },
        '409': {
            description: 'Email already registered',
            content: {
                'application/json': {
                    schema: errorSchema,
                    example: { error: 'Email address is already registered' },
                },
            },
        },
        '413': {
            description: 'Request body too large',
            content: {
                'application/json': {
                    schema: errorSchema,
                    example: { error: 'Request body too large' },
                },
            },
        },
        '500': {
            description: 'Unexpected server error',
            content: {
                'application/json': {
                    schema: errorSchema,
                    example: { error: 'Internal server error' },
                },
            },
        },
    },
};
