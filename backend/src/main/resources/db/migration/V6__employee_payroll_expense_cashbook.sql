CREATE TABLE employees (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 employee_code VARCHAR(40) NOT NULL,
 full_name VARCHAR(140) NOT NULL,
 mobile VARCHAR(20),
 job_title VARCHAR(80) NOT NULL,
 joining_date DATE NOT NULL,
 monthly_salary DECIMAL(12,2) NOT NULL DEFAULT 0,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_employee_center FOREIGN KEY (center_id) REFERENCES centers(id),
 CONSTRAINT uq_employee_code_center UNIQUE (center_id, employee_code)
);
CREATE TABLE employee_attendance (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 employee_id BIGINT NOT NULL,
 attendance_date DATE NOT NULL,
 status VARCHAR(16) NOT NULL,
 note VARCHAR(255),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_attendance_center FOREIGN KEY (center_id) REFERENCES centers(id),
 CONSTRAINT fk_attendance_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
 CONSTRAINT uq_employee_attendance UNIQUE (employee_id, attendance_date)
);
CREATE TABLE salary_payments (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 employee_id BIGINT NOT NULL,
 salary_month CHAR(7) NOT NULL,
 basic_amount DECIMAL(12,2) NOT NULL,
 additions DECIMAL(12,2) NOT NULL DEFAULT 0,
 deductions DECIMAL(12,2) NOT NULL DEFAULT 0,
 advance_recovery DECIMAL(12,2) NOT NULL DEFAULT 0,
 net_amount DECIMAL(12,2) NOT NULL,
 paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
 payment_date DATE,
 payment_mode VARCHAR(20),
 note VARCHAR(255),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_salary_center FOREIGN KEY (center_id) REFERENCES centers(id),
 CONSTRAINT fk_salary_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
 CONSTRAINT uq_salary_employee_month UNIQUE (employee_id, salary_month)
);
CREATE TABLE dairy_expenses (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 expense_date DATE NOT NULL,
 category VARCHAR(80) NOT NULL,
 description VARCHAR(255) NOT NULL,
 amount DECIMAL(12,2) NOT NULL,
 payment_mode VARCHAR(20) NOT NULL,
 reference_no VARCHAR(80),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_expense_center FOREIGN KEY (center_id) REFERENCES centers(id)
);
CREATE TABLE cashbook_transactions (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 transaction_date DATE NOT NULL,
 account_type VARCHAR(12) NOT NULL,
 direction VARCHAR(8) NOT NULL,
 category VARCHAR(80) NOT NULL,
 description VARCHAR(255) NOT NULL,
 amount DECIMAL(12,2) NOT NULL,
 payment_mode VARCHAR(20) NOT NULL,
 reference_no VARCHAR(80),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_cashbook_center FOREIGN KEY (center_id) REFERENCES centers(id)
);
CREATE INDEX idx_attendance_center_date ON employee_attendance(center_id, attendance_date);
CREATE INDEX idx_salary_center_month ON salary_payments(center_id, salary_month);
CREATE INDEX idx_expense_center_date ON dairy_expenses(center_id, expense_date);
CREATE INDEX idx_cashbook_center_date ON cashbook_transactions(center_id, transaction_date);
