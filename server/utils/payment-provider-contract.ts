/** Provider-neutral design boundary only. No provider registered, no network,
 * no settlement, and no authorization to alter an operational order.
 * A real implementation requires a separately reviewed provider integration.
 */
export const livePaymentCapabilities = Object.freeze({
  provider_selected: false,
  adapter_implemented: false,
  callback_verification_implemented: false,
  settlement_implemented: false,
  reconciliation_implemented: false,
  live_refund_implemented: false,
  payment_enabled: false,
  public_checkout_enabled: false,
} as const)

export type ProviderAmountUnit = 'toman' | 'rial'
export interface ProviderAmount {
  unit: ProviderAmountUnit
  value: string
}
const MAX_ORDER_TOMAN=900000000020000000n

/** Integer strings preserve exact amounts above JavaScript safe integer range.
 * Provider-specific accepted limits and currency/market still need verification.
 */
export function providerAmountFromToman(amount:unknown,unit:ProviderAmountUnit):ProviderAmount {
  if(typeof amount!=='string'||!/^[1-9][0-9]{0,17}$/.test(amount)||BigInt(amount)>MAX_ORDER_TOMAN)
    throw new Error('Invalid order amount')
  if(unit!=='toman'&&unit!=='rial')throw new Error('Unknown provider amount unit')
  return {unit,value:(BigInt(amount)*(unit==='rial'?10n:1n)).toString()}
}

export function matchesProviderAmount(expectedToman:unknown,amount:unknown,unit:ProviderAmountUnit):boolean {
  try {
    if(!amount||typeof amount!=='object'||Array.isArray(amount))return false
    const input=amount as Record<string,unknown>
    if(Object.keys(input).some(key=>key!=='unit'&&key!=='value'))return false
    const expected=providerAmountFromToman(expectedToman,unit)
    return input.unit===expected.unit && input.value===expected.value
  } catch {return false}
}

export interface ProviderPaymentRequest {
  order_id:string
  attempt_id:string
  idempotency_key:string
  amount:ProviderAmount
  expires_at:string
}
export interface ProviderPaymentSession {
  provider_code:string
  provider_session_id:string
  attempt_id:string
  expires_at:string
  redirect_url:string
}
export interface ProviderPaymentLookup {
  provider_session_id:string
  attempt_id:string
}
export type ProviderPaymentObservation =
  | {status:'pending'|'failed'|'unknown';provider_code:string;provider_session_id:string;observed_at:string}
  | {status:'captured';provider_code:string;provider_session_id:string;provider_transaction_id:string;
      attempt_id:string;amount:ProviderAmount;captured_at:string;observed_at:string}

/** A future adapter must authenticate its own transport and validate raw
 * provider responses against official documentation at runtime.
 * A callback or a typed observation alone is not settlement authorization.
 * Redirect origin, session/merchant binding, expiry, uniqueness, unknown
 * outcomes, refunds and reconciliation require independent review.
 */
export interface PaymentProviderAdapter {
  createSession(request:ProviderPaymentRequest,signal:AbortSignal):Promise<ProviderPaymentSession>
  lookupPayment(request:ProviderPaymentLookup,signal:AbortSignal):Promise<ProviderPaymentObservation>
}
