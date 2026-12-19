CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    session_id UUID NOT NULL,
    token_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,

    CONSTRAINT refresh_tokens_token_hash_unique
        UNIQUE (token_hash),

    CONSTRAINT refresh_tokens_hash_format
        CHECK (token_hash ~ '^[a-f0-9]{64}$'),

    CONSTRAINT refresh_tokens_expiration_after_creation
        CHECK (expires_at > created_at),

    CONSTRAINT refresh_tokens_usage_after_creation
        CHECK (used_at IS NULL OR used_at >= created_at),

    CONSTRAINT refresh_tokens_usage_before_expiration
        CHECK (used_at IS NULL OR used_at < expires_at),

    CONSTRAINT refresh_tokens_revocation_after_creation
        CHECK (revoked_at IS NULL OR revoked_at >= created_at),

    CONSTRAINT refresh_tokens_revocation_after_usage
        CHECK (revoked_at IS NULL OR used_at IS NULL OR revoked_at >= used_at)
);

CREATE INDEX refresh_tokens_session_id_idx
    ON refresh_tokens (session_id);

CREATE INDEX refresh_tokens_user_id_idx
    ON refresh_tokens (user_id);

CREATE UNIQUE INDEX refresh_tokens_one_unconsumed_per_session_idx
    ON refresh_tokens (session_id)
    WHERE used_at IS NULL AND revoked_at IS NULL;
