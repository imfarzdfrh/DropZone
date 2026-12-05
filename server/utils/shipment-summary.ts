// A measurement summary, not a carrier quote or final packing plan.
export interface ShipmentPackageLine {
  variant_id: string
  sku: string
  quantity: number
  weight_grams: number
  length_mm: number
  width_mm: number
  height_mm: number
  fragile: boolean
  revision: number
}

export function summarizeShipment(lines: ShipmentPackageLine[]) {
  return {
    physical_units: lines.reduce((total, line) => total + line.quantity, 0),
    measured_weight_grams: lines.reduce((total, line) => total + line.weight_grams * line.quantity, 0),
    fragile_units: lines.reduce((total, line) => total + (line.fragile ? line.quantity : 0), 0),
    // Final carton count, consolidated weight and dimensional weight depend
    // on actual packing and the chosen carrier's published rules.
    final_parcel_count: null,
    carrier_fee_toman: null,
    lines,
  }
}
