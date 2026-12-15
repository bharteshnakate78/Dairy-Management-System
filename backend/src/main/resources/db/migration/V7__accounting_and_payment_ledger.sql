CREATE TABLE accounting_accounts (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 account_code VARCHAR(40) NOT NULL,
 account_name VARCHAR(120) NOT NULL,
 account_group VARCHAR(24) NOT NULL,
 normal_balance VARCHAR(6) NOT NULL,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_account_center FOREIGN KEY(center_id) REFERENCES centers(id),
 CONSTRAINT uq_account_center_code UNIQUE(center_id, account_code),
 CONSTRAINT chk_account_group CHECK(account_group IN ('ASSET','LIABILITY','EQUITY','INCOME','EXPENSE')),
 CONSTRAINT chk_account_normal CHECK(normal_balance IN ('DEBIT','CREDIT'))
) ENGINE=InnoDB;

CREATE TABLE journal_entries (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 entry_date DATE NOT NULL,
 voucher_type VARCHAR(24) NOT NULL,
 voucher_no VARCHAR(60) NOT NULL,
 description VARCHAR(255) NOT NULL,
 source_module VARCHAR(40) NOT NULL DEFAULT 'MANUAL',
 source_id BIGINT NULL,
 created_by BIGINT NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_journal_center FOREIGN KEY(center_id) REFERENCES centers(id),
 CONSTRAINT fk_journal_user FOREIGN KEY(created_by) REFERENCES app_users(id),
 CONSTRAINT uq_journal_voucher UNIQUE(center_id,voucher_no),
 INDEX idx_journal_center_date(center_id,entry_date)
) ENGINE=InnoDB;

CREATE TABLE journal_lines (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 journal_entry_id BIGINT NOT NULL,
 account_id BIGINT NOT NULL,
 debit DECIMAL(14,2) NOT NULL DEFAULT 0,
 credit DECIMAL(14,2) NOT NULL DEFAULT 0,
 narration VARCHAR(255),
 CONSTRAINT fk_line_journal FOREIGN KEY(journal_entry_id) REFERENCES journal_entries(id),
 CONSTRAINT fk_line_account FOREIGN KEY(account_id) REFERENCES accounting_accounts(id),
 CONSTRAINT chk_line_amount CHECK((debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0)),
 INDEX idx_line_account(account_id)
) ENGINE=InnoDB;

CREATE TABLE party_ledger_entries (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 party_type VARCHAR(24) NOT NULL,
 party_id BIGINT NOT NULL,
 entry_date DATE NOT NULL,
 reference_type VARCHAR(24) NOT NULL,
 reference_id BIGINT NULL,
 debit DECIMAL(14,2) NOT NULL DEFAULT 0,
 credit DECIMAL(14,2) NOT NULL DEFAULT 0,
 narration VARCHAR(255) NOT NULL,
 journal_entry_id BIGINT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_party_ledger_center FOREIGN KEY(center_id) REFERENCES centers(id),
 CONSTRAINT fk_party_ledger_journal FOREIGN KEY(journal_entry_id) REFERENCES journal_entries(id),
 CONSTRAINT chk_party_type CHECK(party_type IN ('MEMBER','CUSTOMER','FEED_PARTY','EMPLOYEE')),
 CONSTRAINT chk_party_amount CHECK((debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0)),
 INDEX idx_party_ledger(center_id,party_type,party_id,entry_date)
) ENGINE=InnoDB;

INSERT INTO accounting_accounts(center_id,account_code,account_name,account_group,normal_balance)
SELECT c.id,a.account_code,a.account_name,a.account_group,a.normal_balance
FROM centers c
CROSS JOIN (
 SELECT 'CASH' account_code,'Cash in Hand' account_name,'ASSET' account_group,'DEBIT' normal_balance UNION ALL
 SELECT 'BANK','Bank Account','ASSET','DEBIT' UNION ALL
 SELECT 'CUSTOMER_RECEIVABLE','Customer Receivable','ASSET','DEBIT' UNION ALL
 SELECT 'FEED_RECEIVABLE','Feed Customer Receivable','ASSET','DEBIT' UNION ALL
 SELECT 'MEMBER_PAYABLE','Milk Producer Payable','LIABILITY','CREDIT' UNION ALL
 SELECT 'SUPPLIER_PAYABLE','Supplier Payable','LIABILITY','CREDIT' UNION ALL
 SELECT 'SALARY_PAYABLE','Salary Payable','LIABILITY','CREDIT' UNION ALL
 SELECT 'OWNER_CAPITAL','Owner Capital','EQUITY','CREDIT' UNION ALL
 SELECT 'MILK_SALES','Milk Sales','INCOME','CREDIT' UNION ALL
 SELECT 'FEED_SALES','Cattle Feed Sales','INCOME','CREDIT' UNION ALL
 SELECT 'OTHER_INCOME','Other Income','INCOME','CREDIT' UNION ALL
 SELECT 'MILK_PURCHASE','Milk Purchase','EXPENSE','DEBIT' UNION ALL
 SELECT 'FEED_PURCHASE','Cattle Feed Purchase','EXPENSE','DEBIT' UNION ALL
 SELECT 'SALARY_EXPENSE','Salary Expense','EXPENSE','DEBIT' UNION ALL
 SELECT 'OPERATING_EXPENSE','Operating Expenses','EXPENSE','DEBIT' UNION ALL
 SELECT 'DELIVERY_EXPENSE','Delivery Expenses','EXPENSE','DEBIT'
) a;
