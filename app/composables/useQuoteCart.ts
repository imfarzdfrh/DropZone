/** Client cart contains IDs and quantities only. Server validates every item and price. */
export function useQuoteCart() {
 const items=useState<Record<string,number>>('dz-real-cart',()=>({}));
 const initialized=useState('dz-real-cart-initialized',()=>false);
 const count=computed(()=>Object.values(items.value).reduce((sum,quantity)=>sum+quantity,0));
 function persist(){
   if (!import.meta.client) return;
   try {localStorage.setItem('dz-real-cart-v1',JSON.stringify(items.value));}catch { /* Storage unavailable */ }
 }
 function set(id:number,quantity:number){
   if (!Number.isSafeInteger(id) || id<=0 || !Number.isInteger(quantity) || quantity<0 || quantity>10) return;
   const key=String(id);
   const copy=Object.fromEntries(Object.entries(items.value).filter(([savedId])=>savedId!==key));
   if (quantity!==0) copy[key]=quantity;
   items.value=copy;
   persist();
 }
 function add(id:number){set(id,Math.min(10,(items.value[String(id)]||0)+1));}
 function clear(){items.value={};persist();}
 onMounted(()=>{
   if(initialized.value) return;
   initialized.value=true;
   try {
     const json=JSON.parse(localStorage.getItem('dz-real-cart-v1')||'{}');
     if (!json || typeof json!=='object' || Array.isArray(json)) return;
     const safe:Record<string,number>={};
     for (const [key,value] of Object.entries(json)){
       if (/^[1-9][0-9]{0,14}$/.test(key) && Number.isSafeInteger(Number(key)) &&
         typeof value==='number' && Number.isInteger(value) && value>0 && value<=10 &&
         Object.keys(safe).length<20) safe[key]=value;
     }
     items.value=safe;
   }catch {/* Malformed storage becomes an empty cart */}
 });
 return {items,count,add,set,clear};
}
