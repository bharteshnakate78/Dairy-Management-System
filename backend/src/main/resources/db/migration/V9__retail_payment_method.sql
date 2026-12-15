ALTER TABLE milk_sales ADD COLUMN payment_method VARCHAR(20) NOT NULL DEFAULT 'CASH' AFTER payment_status;
