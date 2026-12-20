export const refreshAccessTokenOperation = {
    tags: ['Identity'],
    summary: 'Refresh an access token',
    operationId: 'refreshAccessToken',
    description:
        'Issues a new access token and rotates the supplied refresh token. ' +
        'The previous refresh token becomes unusable immediately. ' +
        'Reusing a consumed refresh token revokes the entire session. ' +
        'The session expires seven days after the original login. ' +
        'Token rotation does not extend this expiration.',
    security: [],
    requestBody: {
        required: true,
        content: {
            'application/json': {
                schema: {
                    $ref: '#/components/schemas/RefreshAccessTokenRequest',
                },
            },
        },
    },
    responses: {
        200: {
            description: 'Access token refreshed and refresh token rotated successfully.',
            headers: {
                'Cache-Control': {
                    description: 'Prevents the authentication response from being cached.',
                    schema: {
                        type: 'string',
                        example: 'no-store',
                    },
                },
            },
            content: {
                'application/json': {
                    schema: {
                        $ref: '#/components/schemas/RefreshAccessTokenResponse',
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
        401: {
            description:
                'The refresh token is unknown, expired, revoked or already consumed, ' +
                'or the associated user is unavailable or inactive.',
            content: {
                'application/json': {
                    schema: {
                        $ref: '#/components/schemas/ErrorResponse',
                    },
                    example: {
                        error: 'Invalid or expired refresh token',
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
