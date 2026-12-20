export const loginUserOperation = {
    tags: ['Identity'],
    summary: 'Authenticate a user',
    description:
        'Authenticates an active user using their email address and password. ' +
        'Returns a JWT access token and an opaque refresh token. ' +
        'Each successful login creates an independent session with a fixed seven-day lifetime. ' +
        'Use POST /auth/refresh to obtain a new token pair.',
    operationId: 'loginUser',
    security: [],
    requestBody: {
        required: true,
        content: {
            'application/json': {
                schema: {
                    $ref: '#/components/schemas/LoginUserRequest',
                },
            },
        },
    },
    responses: {
        200: {
            description: 'User authenticated successfully.',
            headers: {
                'Cache-Control': {
                    description: 'Prevents the authentication response from being stored.',
                    schema: {
                        type: 'string',
                        example: 'no-store',
                    },
                },
            },
            content: {
                'application/json': {
                    schema: {
                        $ref: '#/components/schemas/LoginUserResponse',
                    },
                },
            },
        },
        400: {
            description: 'Invalid request body or malformed JSON.',
            content: {
                'application/json': {
                    schema: {
                        $ref: '#/components/schemas/ErrorResponse',
                    },
                    examples: {
                        invalidBody: {
                            value: {
                                error: 'Request body must be an object',
                            },
                        },
                        missingEmail: {
                            value: {
                                error: 'Email must be a string',
                            },
                        },
                        blankEmail: {
                            value: {
                                error: 'Email cannot be blank',
                            },
                        },
                        missingPassword: {
                            value: {
                                error: 'Password must be a string',
                            },
                        },
                        blankPassword: {
                            value: {
                                error: 'Password cannot be blank',
                            },
                        },
                        invalidPassword: {
                            value: {
                                error: 'Password cannot contain null characters',
                            },
                        },
                        malformedJson: {
                            value: {
                                error: 'Invalid JSON body',
                            },
                        },
                    },
                },
            },
        },
        401: {
            description: 'Invalid credentials or inactive account.',
            content: {
                'application/json': {
                    schema: {
                        $ref: '#/components/schemas/ErrorResponse',
                    },
                    example: {
                        error: 'Invalid email or password',
                    },
                },
            },
        },
        413: {
            description: 'Request body exceeds the allowed size.',
            content: {
                'application/json': {
                    schema: {
                        $ref: '#/components/schemas/ErrorResponse',
                    },
                    example: {
                        error: 'Request body too large',
                    },
                },
            },
        },
        500: {
            description: 'Unexpected internal server error.',
            content: {
                'application/json': {
                    schema: {
                        $ref: '#/components/schemas/ErrorResponse',
                    },
                    example: {
                        error: 'Internal server error',
                    },
                },
            },
        },
    },
};
