ALTER TABLE nexo.users
  ADD COLUMN IF NOT EXISTS sales_history_enabled boolean NOT NULL DEFAULT true;
