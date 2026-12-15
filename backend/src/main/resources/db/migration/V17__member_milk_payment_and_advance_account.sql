
-- V17: Member Milk Payment and Advance Receivable Account

CREATE TABLE IF NOT EXISTS member_milk_payments (
    id BIGINT NOT NULL AUTO_INCREMENT,
    center_id BIGINT NOT NULL,
    member_settlement_id BIGINT NOT NULL,
    member_id BIGINT NOT NULL,

    payment_date DATE NOT NULL,
    amount DECIMAL(14,2) NOT NULL,

    payment_mode VARCHAR(20) NOT NULL,
    reference_number VARCHAR(100) NULL,
    note VARCHAR(500) NULL,

    journal_entry_id BIGINT NULL,
    created_by BIGINT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),

    KEY idx_member_payment_settlement (member_settlement_id),
    KEY idx_member_payment_member_date (center_id, member_id, payment_date),
    KEY idx_member_payment_journal (journal_entry_id),

    CONSTRAINT fk_member_payment_center
        FOREIGN KEY (center_id) REFERENCES centers(id),

    CONSTRAINT fk_member_payment_settlement
        FOREIGN KEY (member_settlement_id) REFERENCES member_settlements(id),

    CONSTRAINT fk_member_payment_member
        FOREIGN KEY (member_id) REFERENCES members(id),

    CONSTRAINT fk_member_payment_journal
        FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id),

    CONSTRAINT chk_member_payment_amount
        CHECK (amount > 0),

    CONSTRAINT chk_member_payment_mode
        CHECK (payment_mode IN ('CASH', 'BANK', 'UPI', 'CHEQUE'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- Create ADVANCE_RECEIVABLE account for every existing center.

INSERT INTO accounting_accounts (
    center_id,
    account_code,
    account_name,
    account_group,
    normal_balance,
    active
)
SELECT
    c.id,
    'ADVANCE_RECEIVABLE',
    'Member Advance Receivable',
    'ASSET',
    'DEBIT',
    1
FROM centers c
WHERE NOT EXISTS (
    SELECT 1
    FROM accounting_accounts a
    WHERE a.center_id = c.id
      AND a.account_code = 'ADVANCE_RECEIVABLE'
);
