
-- =========================================================
-- V11: FEED MEMBER CREDIT AND MILK SETTLEMENT DEDUCTION
-- =========================================================

-- 1. Optional member link for feed sales.
-- NULL means outside customer or old transaction.

ALTER TABLE feed_movements
    ADD COLUMN member_id BIGINT NULL AFTER product_id,
    ADD INDEX idx_feed_movement_member (member_id),
    ADD CONSTRAINT fk_feed_movement_member
        FOREIGN KEY (member_id) REFERENCES members(id);


-- 2. Individual farmer settlement details.

CREATE TABLE member_settlements (
    id BIGINT NOT NULL AUTO_INCREMENT,
    settlement_id BIGINT NOT NULL,
    center_id BIGINT NOT NULL,
    member_id BIGINT NOT NULL,
    period_from DATE NOT NULL,
    period_to DATE NOT NULL,
    gross_amount DECIMAL(14,2) NOT NULL DEFAULT 0,
    feed_deduction DECIMAL(14,2) NOT NULL DEFAULT 0,
    net_amount DECIMAL(14,2) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'FINALIZED',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),

    CONSTRAINT fk_member_settlement_settlement
        FOREIGN KEY (settlement_id) REFERENCES settlements(id),

    CONSTRAINT fk_member_settlement_center
        FOREIGN KEY (center_id) REFERENCES centers(id),

    CONSTRAINT fk_member_settlement_member
        FOREIGN KEY (member_id) REFERENCES members(id),

    CONSTRAINT uq_member_settlement_period
        UNIQUE (center_id, member_id, period_from, period_to),

    INDEX idx_member_settlement_member (member_id, period_from)
) ENGINE=InnoDB;


-- 3. Farmer feed account ledger.

CREATE TABLE feed_account_transactions (
    id BIGINT NOT NULL AUTO_INCREMENT,
    center_id BIGINT NOT NULL,
    member_id BIGINT NOT NULL,
    feed_movement_id BIGINT NULL,
    member_settlement_id BIGINT NULL,
    transaction_type VARCHAR(35) NOT NULL,
    amount DECIMAL(14,2) NOT NULL,
    transaction_date DATE NOT NULL,
    note VARCHAR(255),
    created_by BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),

    CONSTRAINT fk_feed_account_center
        FOREIGN KEY (center_id) REFERENCES centers(id),

    CONSTRAINT fk_feed_account_member
        FOREIGN KEY (member_id) REFERENCES members(id),

    CONSTRAINT fk_feed_account_movement
        FOREIGN KEY (feed_movement_id) REFERENCES feed_movements(id),

    CONSTRAINT fk_feed_account_member_settlement
        FOREIGN KEY (member_settlement_id) REFERENCES member_settlements(id),

    CONSTRAINT ck_feed_account_type CHECK (
        transaction_type IN (
            'SALE_DEBIT',
            'CASH_PAYMENT',
            'MILK_SETTLEMENT_DEDUCTION',
            'ADJUSTMENT_CREDIT',
            'ADJUSTMENT_DEBIT'
        )
    ),

    CONSTRAINT ck_feed_account_amount CHECK (amount > 0),

    CONSTRAINT uq_feed_settlement_deduction
        UNIQUE (member_settlement_id, transaction_type),

    INDEX idx_feed_account_member_date
        (center_id, member_id, transaction_date, id)

) ENGINE=InnoDB;

