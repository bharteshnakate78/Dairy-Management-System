CREATE TABLE feed_products (
  id BIGINT NOT NULL AUTO_INCREMENT,
  center_id BIGINT NOT NULL,
  product_code VARCHAR(40) NOT NULL,
  name VARCHAR(140) NOT NULL,
  unit VARCHAR(30) NOT NULL DEFAULT 'bag',
  purchase_rate DECIMAL(12,2) NOT NULL DEFAULT 0,
  selling_rate DECIMAL(12,2) NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id),
  CONSTRAINT uk_feed_center_code UNIQUE (center_id, product_code),
  CONSTRAINT fk_feed_product_center FOREIGN KEY (center_id) REFERENCES centers(id)
) ENGINE=InnoDB;

CREATE TABLE feed_movements (
  id BIGINT NOT NULL AUTO_INCREMENT,
  center_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL,
  movement_date DATE NOT NULL,
  type VARCHAR(20) NOT NULL,
  quantity DECIMAL(12,3) NOT NULL,
  unit_rate DECIMAL(12,2) NOT NULL,
  total_amount DECIMAL(12,2) NOT NULL,
  paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  party_name VARCHAR(140),
  note VARCHAR(255),
  created_by BIGINT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_feed_movement_center FOREIGN KEY (center_id) REFERENCES centers(id),
  CONSTRAINT fk_feed_movement_product FOREIGN KEY (product_id) REFERENCES feed_products(id),
  CONSTRAINT ck_feed_movement_type CHECK (type IN ('OPENING','PURCHASE','SALE','RETURN','ADJUSTMENT')),
  CONSTRAINT ck_feed_quantity CHECK (quantity > 0),
  CONSTRAINT ck_feed_paid CHECK (paid_amount >= 0 AND paid_amount <= total_amount),
  INDEX idx_feed_center_date (center_id, movement_date),
  INDEX idx_feed_product_date (product_id, movement_date)
) ENGINE=InnoDB;
