-- Read receipts for sandbox event-derived notifications, not a delivery queue.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_rehearsal_notification_reads (
  customer_id uuid NOT NULL REFERENCES commerce_customers(id) ON DELETE CASCADE,
  event_key text NOT NULL CHECK(length(event_key) BETWEEN 3 AND 100),
  read_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(customer_id,event_key)
);
COMMIT;
