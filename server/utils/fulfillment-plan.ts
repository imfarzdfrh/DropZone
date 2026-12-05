/** Read-only preparation contract, not authorization to deliver goods. */
export type FulfillmentKind='digital'|'physical'|'unknown'
export interface FulfillmentLine {
  sku:string
  title:string
  quantity:number
  kind:FulfillmentKind
}
export interface FulfillmentContext {
  status:string
  simulation_outcome:string|null
  shipping_snapshot:boolean
  shipping_address_present:boolean
  actual_payment_record:boolean
  existing_shipment:boolean
  owner_matches:boolean
}
export function normalizeFulfillmentKind(value:unknown):FulfillmentKind {
  return value==='digital'||value==='physical'?value:'unknown'
}
export function buildFulfillmentPlan(lines:readonly FulfillmentLine[],context:FulfillmentContext) {
  const groups=(['digital','physical','unknown'] as const).map(kind=>{
    const items=lines.filter(line=>line.kind===kind)
    return {kind,units:items.reduce((sum,line)=>sum+line.quantity,0),items}
  })
  const physical=lines.some(line=>line.kind==='physical')
  const issues:string[]=[]
  if(!lines.length)issues.push('missing_items')
  if(lines.some(line=>line.kind==='unknown'))issues.push('unknown_item_kind')
  if(physical&&(!context.shipping_snapshot||!context.shipping_address_present))issues.push('missing_shipping_snapshot')
  if(!physical&&!lines.some(line=>line.kind==='unknown')&&(context.shipping_snapshot||context.shipping_address_present))issues.push('unexpected_shipping_snapshot')
  if(!context.owner_matches)issues.push('owner_mismatch')
  if(context.actual_payment_record)issues.push('unexpected_payment_record')
  if(context.existing_shipment)issues.push('unexpected_shipment')
  if(!['pending_payment','cancelled'].includes(context.status))issues.push('unexpected_order_status')
  return {
    groups,issues,order_status:context.status,simulation_outcome:context.simulation_outcome,
    stage:issues.length?'needs_review':context.status==='cancelled'?'cancelled':'awaiting_verified_payment',
    live_fulfillment_enabled:false as const,payment_verified:false as const,
    digital_delivery_enabled:false as const,physical_dispatch_enabled:false as const,
  }
}
