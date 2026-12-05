export interface ApprovalState {
  fingerprint: string
  ready_for_review: boolean
  status: 'unreviewed' | 'approved' | 'stale' | 'revoked'
  checks: { active_product: boolean; image_saved: boolean; specifications_present: boolean; priced_and_available_variant: boolean }
  event: { supplier_name: string | null; review_note: string; created_at: string } | null
}
