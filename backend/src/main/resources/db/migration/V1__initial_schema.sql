CREATE TABLE app_users (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 full_name VARCHAR(120) NOT NULL,
 email VARCHAR(180) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL,
 role VARCHAR(40) NOT NULL,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE centers (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 name VARCHAR(120) NOT NULL,
 center_type VARCHAR(30) NOT NULL,
 address VARCHAR(255),
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE members (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 member_code VARCHAR(40) NOT NULL UNIQUE,
 full_name VARCHAR(140) NOT NULL,
 mobile VARCHAR(20),
 village VARCHAR(120),
 center_id BIGINT NOT NULL,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_member_center FOREIGN KEY(center_id) REFERENCES centers(id)
);
CREATE TABLE rate_chart (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 milk_type VARCHAR(20) NOT NULL,
 fat DECIMAL(4,1) NOT NULL,
 snf DECIMAL(4,1) NOT NULL,
 rate_per_litre DECIMAL(10,2) NOT NULL,
 valid_from DATE NOT NULL,
 valid_to DATE NULL,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT uq_rate UNIQUE(milk_type,fat,snf,valid_from),
 INDEX idx_rate_lookup(milk_type,fat,snf,valid_from,valid_to)
);
CREATE TABLE milk_collections (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 member_id BIGINT NOT NULL,
 center_id BIGINT NOT NULL,
 collection_date DATE NOT NULL,
 shift VARCHAR(12) NOT NULL,
 milk_type VARCHAR(20) NOT NULL,
 litres DECIMAL(10,2) NOT NULL,
 fat DECIMAL(4,1) NOT NULL,
 snf DECIMAL(4,1) NOT NULL,
 rate_per_litre DECIMAL(10,2) NOT NULL,
 total_amount DECIMAL(12,2) NOT NULL,
 rate_chart_id BIGINT NOT NULL,
 created_by BIGINT NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_collection_member FOREIGN KEY(member_id) REFERENCES members(id),
 CONSTRAINT fk_collection_center FOREIGN KEY(center_id) REFERENCES centers(id),
 CONSTRAINT fk_collection_rate FOREIGN KEY(rate_chart_id) REFERENCES rate_chart(id),
 CONSTRAINT fk_collection_user FOREIGN KEY(created_by) REFERENCES app_users(id),
 INDEX idx_collection_date_center(collection_date,center_id)
);
CREATE TABLE settlements (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 period_from DATE NOT NULL,
 period_to DATE NOT NULL,
 total_litres DECIMAL(12,2) NOT NULL,
 gross_amount DECIMAL(14,2) NOT NULL,
 status VARCHAR(20) NOT NULL,
 finalized_at TIMESTAMP NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_settlement_center FOREIGN KEY(center_id) REFERENCES centers(id),
 CONSTRAINT uq_settlement_period UNIQUE(center_id,period_from,period_to)
);
