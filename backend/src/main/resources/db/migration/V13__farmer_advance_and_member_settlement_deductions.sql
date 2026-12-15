ALTER TABLE member_settlements
ADD COLUMN advance_deduction DECIMAL(14,2) NOT NULL DEFAULT 0.00
AFTER feed_deduction;

CREATE TABLE advance_account_transactions (
    id BIGINT NOT NULL AUTO_INCREMENT,
    center_id BIGINT NOT NULL,
    member_id BIGINT NOT NULL,
    member_settlement_id BIGINT NULL,
    transaction_type VARCHAR(40) NOT NULL,
    amount DECIMAL(14,2) NOT NULL,
    transaction_date DATE NOT NULL,
    note VARCHAR(500) NULL,
    created_by BIGINT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_advance_tx_center
        FOREIGN KEY (center_id) REFERENCES centers(id),
    CONSTRAINT fk_advance_tx_member
        FOREIGN KEY (member_id) REFERENCES members(id),
    CONSTRAINT fk_advance_tx_settlement
        FOREIGN KEY (member_settlement_id) REFERENCES member_settlements(id),
    CONSTRAINT fk_advance_tx_user
        FOREIGN KEY (created_by) REFERENCES app_users(id),
    CONSTRAINT chk_advance_tx_amount CHECK (amount > 0),
    CONSTRAINT chk_advance_tx_type CHECK (
        transaction_type IN (
            'ADVANCE_GIVEN',
            'CASH_RECOVERY',
            'MILK_SETTLEMENT_DEDUCTION',
            'ADJUSTMENT_CREDIT',
            'ADJUSTMENT_DEBIT'
        )
    )
);

