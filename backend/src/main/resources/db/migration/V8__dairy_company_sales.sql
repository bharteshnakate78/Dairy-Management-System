CREATE TABLE dairy_companies (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 company_name VARCHAR(160) NOT NULL,
 contact_person VARCHAR(120),
 mobile VARCHAR(20),
 address VARCHAR(255),
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_dairy_company_center FOREIGN KEY(center_id) REFERENCES centers(id),
 CONSTRAINT uq_dairy_company_name UNIQUE(center_id, company_name),
 INDEX idx_dairy_company_center(center_id, active)
) ENGINE=InnoDB;

CREATE TABLE dairy_shipments (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 company_id BIGINT NOT NULL,
 shipment_date DATE NOT NULL,
 milk_type VARCHAR(20) NOT NULL,
 litres DECIMAL(12,3) NOT NULL,
 fat DECIMAL(4,1) NOT NULL,
 snf DECIMAL(4,1) NOT NULL,
 rate_per_litre DECIMAL(10,2) NOT NULL,
 total_amount DECIMAL(14,2) NOT NULL,
 paid_amount DECIMAL(14,2) NOT NULL DEFAULT 0,
 invoice_number VARCHAR(60),
 vehicle_number VARCHAR(30),
 note VARCHAR(255),
 created_by BIGINT NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_dairy_shipment_center FOREIGN KEY(center_id) REFERENCES centers(id),
 CONSTRAINT fk_dairy_shipment_company FOREIGN KEY(company_id) REFERENCES dairy_companies(id),
 CONSTRAINT fk_dairy_shipment_user FOREIGN KEY(created_by) REFERENCES app_users(id),
 INDEX idx_dairy_shipment_center_date(center_id, shipment_date),
 INDEX idx_dairy_shipment_company_date(company_id, shipment_date)
) ENGINE=InnoDB;

CREATE TABLE dairy_company_payments (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 company_id BIGINT NOT NULL,
 shipment_id BIGINT NULL,
 payment_date DATE NOT NULL,
 amount DECIMAL(14,2) NOT NULL,
 payment_method VARCHAR(20) NOT NULL,
 reference_number VARCHAR(100),
 note VARCHAR(255),
 created_by BIGINT NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_dairy_payment_center FOREIGN KEY(center_id) REFERENCES centers(id),
 CONSTRAINT fk_dairy_payment_company FOREIGN KEY(company_id) REFERENCES dairy_companies(id),
 CONSTRAINT fk_dairy_payment_shipment FOREIGN KEY(shipment_id) REFERENCES dairy_shipments(id),
 CONSTRAINT fk_dairy_payment_user FOREIGN KEY(created_by) REFERENCES app_users(id),
 INDEX idx_dairy_payment_company_date(company_id, payment_date)
) ENGINE=InnoDB;

INSERT INTO dairy_companies(center_id, company_name, active)
SELECT c.id, 'Gokul', TRUE FROM centers c
WHERE NOT EXISTS (SELECT 1 FROM dairy_companies dc WHERE dc.center_id=c.id AND LOWER(dc.company_name)='gokul');
