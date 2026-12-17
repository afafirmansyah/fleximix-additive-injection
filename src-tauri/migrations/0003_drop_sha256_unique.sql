-- Migration 0003: sha256 uniqueness is now handled at the application layer.
-- The UNIQUE constraint on import_batch_files.sha256 is kept but the service
-- appends a unique suffix when re-importing the same file content.
SELECT 1;
