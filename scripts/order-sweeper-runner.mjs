// A bounded, one-shot scheduler client. No automatic scheduling or DB credentials.
export function sweeperConfig(env) {
  const secret = env.DROPZONE_INTERNAL_SWEEPER_SECRET || ''
  const raw = env.DROPZONE_SWEEPER_ORIGIN || ''
  let origin
  try { origin = new URL(raw) } catch { throw new Error('Invalid sweeper origin') }
  const local = ['localhost','127.0.0.1','[::1]'].includes(origin.hostname)
  if (origin.username || origin.password || origin.pathname !== '/' ||
      origin.search || origin.hash ||
      !(origin.protocol === 'https:' || (origin.protocol === 'http:' && local)))
    throw new Error('Sweeper origin must be HTTPS or loopback HTTP without a path')
  if (!/^[\x21-\x7e]{32,512}$/.test(secret))
    throw new Error('Invalid scheduler secret configuration')
  const batches = env.DROPZONE_SWEEPER_MAX_BATCHES ?? '3'
  if (!/^[1-5]$/.test(batches)) throw new Error('Invalid batch limit')
  return { endpoint: origin.origin + '/api/v1/internal/orders/sweep-expired',
    secret, maxBatches: Number(batches) }
}

export function parseSweepResponse(response) {
  const data = response?.data
  if (response?.payment_enabled !== false || !data ||
      !['expired_orders','examined','reconciliation_required'].every(key =>
        Number.isSafeInteger(data[key]) && data[key] >= 0 && data[key] <= 50) ||
      data.expired_orders + data.reconciliation_required > data.examined ||
      typeof data.remaining_possible !== 'boolean')
    throw new Error('Invalid sweep response')
  return data
}

export async function runSweeper(config, fetcher = fetch) {
  const report = { batches:0, examined:0, expired_orders:0, reconciliation_required:0,
    remaining_possible:false, outcome:'complete' }
  for (let i=0;i<config.maxBatches;i++) {
    // No redirect: the authorization credential must never reach another host.
    const response = await fetcher(config.endpoint, {
      method:'POST', headers:{ Authorization:'Bearer '+config.secret, Accept:'application/json' },
      redirect:'error', signal:AbortSignal.timeout(20000),
    })
    if (!response.ok) throw new Error('Sweep endpoint rejected request')
    const data = parseSweepResponse(await response.json())
    report.batches++
    report.examined += data.examined
    report.expired_orders += data.expired_orders
    report.reconciliation_required += data.reconciliation_required
    report.remaining_possible = data.remaining_possible
    if (data.reconciliation_required > 0) {
      report.outcome = 'reconciliation_required'
      break
    }
    if (!data.remaining_possible) break
    if (!data.expired_orders) {
      report.outcome = 'no_progress'
      break
    }
    report.outcome = 'backlog'
  }
  if (!report.remaining_possible && !report.reconciliation_required) report.outcome='complete'
  return report
}
