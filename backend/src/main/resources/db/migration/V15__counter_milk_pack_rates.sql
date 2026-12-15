CREATE TABLE counter_milk_rates (
    id BIGINT NOT NULL AUTO_INCREMENT,
    center_id BIGINT NOT NULL,
    milk_type VARCHAR(20) NOT NULL,
    pack_size VARCHAR(20) NOT NULL,
    pack_price DECIMAL(10,2) NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_counter_milk_rates_center FOREIGN KEY (center_id) REFERENCES centers(id),
    CONSTRAINT uk_counter_rate_center_type_pack UNIQUE (center_id, milk_type, pack_size)
);
