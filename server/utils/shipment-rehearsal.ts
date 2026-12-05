import { createError } from 'h3'
import type postgres from 'postgres'
import { operationalRequestKey } from './operational-order'
import { rehearsalState } from './fulfillment-rehearsal'

type Tx=postgres.TransactionSql
const steps=['packed_test','dispatch_test','delivery_test'] as const
type Step=typeof steps[number]
type Parcel={weight_grams:number;length_mm:number;width_mm:number;height_mm:number}
const boundary={simulation_only:true as const,real_shipping_enabled:false as const,payment_verified:false as const}
function invalid():never{throw createError({statusCode:400,statusMessage:'Invalid shipment rehearsal input'})}
function object(value:unknown,keys:readonly string[]){
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!keys.includes(key)))invalid()
  return value as Record<string,unknown>
}
function integer(value:unknown,min:number,max:number){
  if(typeof value!=='number'||!Number.isInteger(value)||value<min||value>max)invalid()
  return value
}
export function shipmentRehearsalInput(body:unknown){
  const input=object(body,['request_key','parcels'])
  if(!Array.isArray(input.parcels)||input.parcels.length<1||input.parcels.length>30)invalid()
  const parcels:Parcel[]=input.parcels.map(value=>{
    const p=object(value,['weight_grams','length_mm','width_mm','height_mm'])
    return {weight_grams:integer(p.weight_grams,1,100000),length_mm:integer(p.length_mm,10,3000),
      width_mm:integer(p.width_mm,10,3000),height_mm:integer(p.height_mm,10,3000)}
  })
  return {key:operationalRequestKey(input.request_key),parcels}
}
export function shipmentEventInput(body:unknown){
  const input=object(body,['request_key','step'])
  if(!steps.some(step=>step===input.step))invalid()
  return {key:operationalRequestKey(input.request_key),step:input.step as Step}
}
export function nextShipmentStep(history:readonly string[]):Step|null{
  if(history.length>=steps.length||history.some((step,index)=>step!==steps[index]))return null
  return steps[history.length]??null
}
async function lockOrder(tx:Tx,id:string){
  const [order]=await tx`SELECT o.id FROM commerce_orders o JOIN commerce_operational_order_requests r ON r.order_id=o.id WHERE o.id=${id}::uuid FOR UPDATE OF o`
  if(!order)throw createError({statusCode:404,statusMessage:'Operational draft not found'})
}
export async function shipmentRehearsalState(tx:Tx,id:string){
  const state=await rehearsalState(tx,id)
  const physical=state.groups.find(group=>group.kind==='physical')
  const [shipment]=await tx`
    SELECT id::text AS id,parcel_count,total_weight_grams,created_at::text AS created_at
    FROM commerce_shipment_rehearsals WHERE order_id=${id}::uuid
  `
  const parcels=shipment?await tx`
    SELECT parcel_number,weight_grams,length_mm,width_mm,height_mm FROM commerce_shipment_rehearsal_parcels
    WHERE shipment_id=${String(shipment.id)}::uuid ORDER BY parcel_number
  `:[]
  const events=shipment?await tx`
    SELECT id::text AS id,step,created_at::text AS created_at FROM commerce_shipment_rehearsal_events
    WHERE shipment_id=${String(shipment.id)}::uuid ORDER BY created_at,id
  `:[]
  const eligible=state.eligible&&!!physical?.events.some(e=>e.step==='prepared')
  const handoff=physical?.events.map(e=>e.step).join(',')==='reviewed,prepared,handoff_rehearsed'
  const consistent=!shipment||(parcels.length===Number(shipment.parcel_count)&&
    parcels.reduce((sum,p)=>sum+Number(p.weight_grams),0)===Number(shipment.total_weight_grams))
  const next=eligible&&shipment&&consistent?nextShipmentStep(events.map(e=>String(e.step))):null
  return {order_id:id,order_status:state.order_status,has_physical:!!physical,eligible,
    can_create:eligible&&!shipment,shipment:shipment?{id:String(shipment.id),parcel_count:Number(shipment.parcel_count),total_weight_grams:Number(shipment.total_weight_grams),created_at:String(shipment.created_at),tracking_reference:'TEST-SHIP-'+String(shipment.id)}:null,
    parcels,events,consistent,next_step:next==='dispatch_test'&&!handoff?null:next,...boundary}
}
export async function createShipmentRehearsal(tx:Tx,adminId:string,id:string,input:ReturnType<typeof shipmentRehearsalInput>){
  await lockOrder(tx,id)
  const [prior]=await tx`SELECT id::text AS id,request_key FROM commerce_shipment_rehearsals WHERE order_id=${id}::uuid`
  if(prior){
    const state=await shipmentRehearsalState(tx,id)
    if(prior.request_key!==input.key||state.parcels.length!==input.parcels.length||
      state.parcels.some((p,i)=>{const q=input.parcels[i];return !q||Number(p.weight_grams)!==q.weight_grams||Number(p.length_mm)!==q.length_mm||Number(p.width_mm)!==q.width_mm||Number(p.height_mm)!==q.height_mm}))
      throw createError({statusCode:409,statusMessage:'Shipment rehearsal already exists with different input'})
    return {replayed:true,...state}
  }
  if(!(await shipmentRehearsalState(tx,id)).can_create)throw createError({statusCode:409,statusMessage:'Shipment rehearsal unavailable'})
  const total=input.parcels.reduce((sum,p)=>sum+p.weight_grams,0)
  const [created]=await tx`
    INSERT INTO commerce_shipment_rehearsals(order_id,request_key,admin_id,parcel_count,total_weight_grams)
    VALUES (${id}::uuid,${input.key},${adminId}::uuid,${input.parcels.length},${total}) RETURNING id::text AS id
  `
  if(!created)throw createError({statusCode:503,statusMessage:'Shipment rehearsal unavailable'})
  for(const [index,p] of input.parcels.entries())await tx`
    INSERT INTO commerce_shipment_rehearsal_parcels(shipment_id,parcel_number,weight_grams,length_mm,width_mm,height_mm)
    VALUES (${String(created.id)}::uuid,${index+1},${p.weight_grams},${p.length_mm},${p.width_mm},${p.height_mm})
  `
  return {replayed:false,...await shipmentRehearsalState(tx,id)}
}
export async function recordShipmentRehearsalEvent(tx:Tx,adminId:string,id:string,input:ReturnType<typeof shipmentEventInput>){
  await lockOrder(tx,id)
  const [shipment]=await tx`SELECT id::text AS id FROM commerce_shipment_rehearsals WHERE order_id=${id}::uuid`
  if(!shipment)throw createError({statusCode:409,statusMessage:'Shipment rehearsal unavailable'})
  const [prior]=await tx`SELECT id::text AS id,step FROM commerce_shipment_rehearsal_events WHERE shipment_id=${String(shipment.id)}::uuid AND request_key=${input.key}`
  if(prior){
    if(prior.step!==input.step)throw createError({statusCode:409,statusMessage:'Shipment event key already used'})
    return {event_id:String(prior.id),replayed:true,...await shipmentRehearsalState(tx,id)}
  }
  const state=await shipmentRehearsalState(tx,id)
  if(state.next_step!==input.step)throw createError({statusCode:409,statusMessage:'Shipment rehearsal step unavailable'})
  const [event]=await tx`
    INSERT INTO commerce_shipment_rehearsal_events(shipment_id,request_key,step,admin_id)
    VALUES (${String(shipment.id)}::uuid,${input.key},${input.step},${adminId}::uuid) RETURNING id::text AS id
  `
  if(!event)throw createError({statusCode:503,statusMessage:'Shipment event unavailable'})
  return {event_id:String(event.id),replayed:false,...await shipmentRehearsalState(tx,id)}
}
