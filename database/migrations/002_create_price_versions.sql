CREATE TABLE price_versions (
    id UUID PRIMARY KEY,
    plan_id UUID NOT NULL REFERENCES plans(id) ON DELETE RESTRICT,
    version INT NOT NULL CHECK (version > 0),
    interval VARCHAR(10) NOT NULL CHECK (interval IN ('MONTHLY', 'ANNUAL')),
    amount_minor INT NOT NULL CHECK (amount_minor BETWEEN 0 AND 999999999),
    currency VARCHAR(3) NOT NULL,
    UNIQUE (plan_id, interval, currency, version)
);
