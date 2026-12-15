
SET @column_exists = (
    SELECT COUNT(*)
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'feed_movements'
      AND column_name = 'invoice_no'
);

SET @sql = IF(
    @column_exists = 0,
    'ALTER TABLE feed_movements ADD COLUMN invoice_no VARCHAR(50) NULL AFTER member_id',
    'SELECT 1'
);

PREPARE migration_stmt FROM @sql;
EXECUTE migration_stmt;
DEALLOCATE PREPARE migration_stmt;

SET @index_exists = (
    SELECT COUNT(*)
    FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = 'feed_movements'
      AND index_name = 'idx_feed_movement_invoice'
);

SET @sql = IF(
    @index_exists = 0,
    'CREATE INDEX idx_feed_movement_invoice ON feed_movements(invoice_no)',
    'SELECT 1'
);

PREPARE migration_stmt FROM @sql;
EXECUTE migration_stmt;
DEALLOCATE PREPARE migration_stmt;
