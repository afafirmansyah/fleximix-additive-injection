-- Add warning_rows column to import_batch_files
ALTER TABLE import_batch_files ADD COLUMN warning_rows INTEGER NOT NULL DEFAULT 0;
