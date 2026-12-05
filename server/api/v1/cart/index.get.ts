import { defineEventHandler } from 'h3'
import { cartDb, cartSession, cartSnapshot, noStore } from '../../../utils/commerce-cart'

export default defineEventHandler(async (event) => {
  noStore(event)
  const sql = cartDb()
  return sql.begin(async (tx) => {
    const session = await cartSession(event, tx)
    return cartSnapshot(tx, session)
  })
})
