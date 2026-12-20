export const logoutUserOperation = {
    tags: ['Identity'],
    summary: 'Log out a user',
    operationId: 'logoutUser',
    description:
        'Revokes all refresh tokens belonging to the supplied session. ' +
        'Other sessions belonging to the same user remain active. ' +
        'Repeated requests and unknown refresh tokens complete successfully. ' +
        'Existing access tokens remain valid until their expiration.',
    security: [],
    requestBody: {
        required: true,
        content: {
            'application/json': {
                schema: {
                    $ref: '#/components/schemas/LogoutUserRequest',
                },
            },
        },
    },
    responses: {
        204: {
            description: 'Logout completed successfully.',
            headers: {
                'Cache-Control': {
                    schema: {
                        type: 'string',
                        example: 'no-store',
                    },
                },
            },
        },
        400: {
            description: 'Invalid request body.',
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
                        invalidRefreshToken: {
                            value: {
                                error: 'Refresh token must be a string',
                            },
                        },
                        blankRefreshToken: {
                            value: {
                                error: 'Refresh token cannot be blank',
                            },
                        },
                        nullCharacter: {
                            value: {
                                error: 'Refresh token cannot contain null characters',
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
        500: {
            description: 'Internal server error.',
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
