import type postgres from 'postgres'

/** Read-only, point-in-time consistency report. Simulation is never revenue. */
export async function paymentReconciliationReport(tx: postgres.TransactionSql) {
  const rows = await tx`
    WITH records AS (
      SELECT o.id::text AS order_id,o.order_number::text AS order_number,
        o.status AS order_status,o.total_toman::text AS order_total_toman,
        i.id::text AS intent_id,i.amount_toman::text AS intent_amount_toman,
        i.created_at AS intent_created_at,i.expires_at AS intent_expires_at,
        s.id::text AS result_id,s.outcome,s.amount_toman::text AS result_amount_toman,
        s.created_at AS result_created_at,s.simulated_reference::text AS simulated_reference,
        COALESCE(f.refunded,0)::text AS simulated_refunded_toman,
        COALESCE(f.refund_count,0)::text AS refund_count,
        CASE WHEN s.outcome='simulated_success' THEN (s.amount_toman-COALESCE(f.refunded,0))::text ELSE NULL END AS simulated_remaining_toman,
        ARRAY_REMOVE(ARRAY[
          CASE WHEN o.customer_id IS DISTINCT FROM r.customer_id THEN 'owner_mismatch' END,
          CASE WHEN o.status NOT IN ('pending_payment','cancelled') THEN 'unexpected_order_status' END,
          CASE WHEN EXISTS (SELECT 1 FROM commerce_payments p WHERE p.order_id=o.id) THEN 'unexpected_payment_record' END,
          CASE WHEN i.id IS NOT NULL AND i.amount_toman<>o.total_toman THEN 'intent_amount_mismatch' END,
          CASE WHEN s.id IS NOT NULL AND s.amount_toman<>i.amount_toman THEN 'result_amount_mismatch' END,
          CASE WHEN s.id IS NOT NULL AND (s.created_at<i.created_at OR s.created_at>=i.expires_at) THEN 'result_outside_intent_window' END,
          CASE WHEN COALESCE(f.refund_count,0)>0 AND
            (s.outcome<>'simulated_success' OR o.status<>'cancelled' OR f.refunded>s.amount_toman OR f.refund_count>50 OR f.first_refund<s.created_at)
            THEN 'refund_ledger_mismatch' END
        ],NULL)::text[] AS issues,
        CASE WHEN i.id IS NULL THEN 'no_intent'
          WHEN s.id IS NOT NULL THEN s.outcome
          WHEN o.status='cancelled' THEN 'cancelled'
          WHEN i.expires_at<=clock_timestamp() THEN 'expired'
          ELSE 'prepared' END AS simulation_status
      FROM commerce_operational_order_requests r
      JOIN commerce_orders o ON o.id=r.order_id
      LEFT JOIN commerce_operational_payment_intents i ON i.order_id=o.id
      LEFT JOIN commerce_operational_payment_simulations s ON s.intent_id=i.id
      LEFT JOIN LATERAL (
        SELECT SUM(amount_toman) AS refunded,COUNT(*) AS refund_count,MIN(created_at) AS first_refund
        FROM commerce_operational_payment_refunds WHERE simulation_id=s.id
      ) f ON true
    ), totals AS (
      SELECT COUNT(*)::text AS operational_orders,
        COUNT(*) FILTER (WHERE intent_id IS NOT NULL)::text AS intents,
        COUNT(*) FILTER (WHERE simulation_status='prepared')::text AS prepared,
        COUNT(*) FILTER (WHERE simulation_status='expired')::text AS expired,
        COUNT(*) FILTER (WHERE simulation_status='cancelled')::text AS cancelled_without_result,
        COUNT(*) FILTER (WHERE outcome='simulated_success')::text AS simulated_success,
        COUNT(*) FILTER (WHERE outcome='simulated_failure')::text AS simulated_failure,
        COUNT(*) FILTER (WHERE cardinality(issues)>0)::text AS inconsistent_orders,
        COALESCE(SUM(result_amount_toman::numeric) FILTER (WHERE outcome='simulated_success' AND cardinality(issues)=0),0)::text AS simulated_success_amount_toman,
        COALESCE(SUM(simulated_refunded_toman::numeric),0)::text AS simulated_refunded_amount_toman,
        COALESCE(SUM(refund_count::numeric),0)::text AS simulated_refund_count
      FROM records
    ), sample AS (
      SELECT * FROM records WHERE intent_id IS NOT NULL OR cardinality(issues)>0
      ORDER BY (cardinality(issues)>0) DESC,COALESCE(result_created_at,intent_created_at) DESC NULLS LAST,order_id
      LIMIT 50
    )
    SELECT row_to_json(totals) AS totals,
      COALESCE((SELECT json_agg(sample ORDER BY (cardinality(issues)>0) DESC,COALESCE(result_created_at,intent_created_at) DESC NULLS LAST,order_id) FROM sample),'[]'::json) AS rows,
      clock_timestamp()::text AS checked_at
    FROM totals
  `
  const report=rows[0]
  if (!report) throw new Error('Reconciliation report unavailable')
  return {totals:report.totals,rows:report.rows,checked_at:String(report.checked_at),limit:50,
    simulation_only:true as const,payment_verified:false as const,payment_enabled:false as const}
}
