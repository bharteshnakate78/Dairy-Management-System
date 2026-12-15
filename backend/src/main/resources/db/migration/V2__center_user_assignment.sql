ALTER TABLE app_users
    ADD COLUMN center_id BIGINT NULL AFTER role,
    ADD INDEX idx_app_users_center (center_id),
    ADD CONSTRAINT fk_app_users_center FOREIGN KEY (center_id) REFERENCES centers(id);

-- Existing SUPER_ADMIN accounts remain unassigned and retain global access.
-- Assign every operational account to exactly one center before enabling its login.
