import type { ShipmentPackageLine } from './shipment-summary'

/** Carrier pricing is separate from order creation, payment and booking. */
export const carrierRateCapabilities = {
  manual: true,
  automatic: false,
  booking: false,
  tracking: false,
  amount_unit: 'toman',
  currency: 'IRT',
} as const

export interface CarrierRateRequest {
  request_id: string
  cart_fingerprint: string
  destination: { province: string; city: string }
  // Verified individual package measurements, not final consolidated parcels.
  packages: readonly ShipmentPackageLine[]
}

export interface CarrierRateOffer {
  carrier_name: string
  service_name: string
  source_reference: string
  fee_toman: string
}

/** Future provider adapter boundary. No provider is registered or invoked.
 * Implementations must map the carrier response into this contract, verify
 * currency, destination, expiry and actual parcel assumptions before use.
 * An adapter result is never itself an approved customer quote.
 */
export interface CarrierRateCandidate extends CarrierRateOffer {
  request_id: string
  cart_fingerprint: string
  destination: CarrierRateRequest['destination']
  provider_code: string
  amount_unit: 'toman'
  currency: 'IRT'
  expires_at: string
}

export interface CarrierRateProvider {
  quote(request: CarrierRateRequest, signal: AbortSignal): Promise<readonly CarrierRateCandidate[]>
}

export function validCarrierText(value: unknown, min: number, max: number): value is string {
  return typeof value === 'string' && value.trim().length >= min &&
    value.trim().length <= max && ![...value].some(char => char.charCodeAt(0) < 32)
}

export function validCarrierFee(value: unknown): value is string {
  return typeof value === 'string' && /^(0|[1-9][0-9]{0,7})$/.test(value) &&
    BigInt(value) <= 20000000n
}

export function validateManualCarrierRate(input: unknown):
  { ok: true; offer: CarrierRateOffer } | { ok: false; reason: string } {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    return { ok: false, reason: 'Expected verified carrier quote' }
  const value = input as Record<string, unknown>
  const fields = ['carrier_name', 'service_name', 'source_reference', 'fee_toman', 'source_confirmed']
  if (Object.keys(value).some(key => !fields.includes(key)))
    return { ok: false, reason: 'Unexpected carrier quote field' }
  if (value.source_confirmed !== true)
    return { ok: false, reason: 'Human confirmation of an external rate is required' }
  if (!validCarrierText(value.carrier_name, 2, 100))
    return { ok: false, reason: 'Invalid carrier' }
  if (!validCarrierText(value.service_name, 2, 100))
    return { ok: false, reason: 'Invalid service' }
  if (!validCarrierText(value.source_reference, 3, 200))
    return { ok: false, reason: 'Invalid quote evidence reference' }
  if (!validCarrierFee(value.fee_toman))
    return { ok: false, reason: 'Invalid shipping fee in toman' }
  return {
    ok: true,
    offer: {
      carrier_name: value.carrier_name.trim(),
      service_name: value.service_name.trim(),
      source_reference: value.source_reference.trim(),
      fee_toman: value.fee_toman,
    },
  }
}
