-- Allow Sub Users to log in without an email address.
ALTER TABLE app_users
    MODIFY COLUMN email VARCHAR(180) NULL;

-- Unique username for Sub User login.
ALTER TABLE app_users
    ADD COLUMN username VARCHAR(60) NULL AFTER full_name,
    ADD UNIQUE INDEX uq_app_users_username (username);
