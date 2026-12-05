import { sweeperConfig, runSweeper } from './order-sweeper-runner.mjs'

try {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length === 1 && args[0] !== '--check'))
    throw new Error('Unsupported arguments')
  const config = sweeperConfig(process.env)
  if (args[0] === '--check') {
    // No network access, no secrets or destination printed.
    console.log(JSON.stringify({ configuration_valid:true, network_checked:false, payment_enabled:false }))
  } else {
    const report = await runSweeper(config)
    console.log(JSON.stringify({ ...report,payment_enabled:false }))
    if (report.outcome !== 'complete') process.exitCode = 1
  }
} catch {
  // Avoid raw fetch errors, URLs, response bodies and credentials in scheduler logs.
  console.error(JSON.stringify({ outcome:'failed', note:'Check configuration, endpoint availability and server logs; previous batches may have committed.' }))
  process.exitCode = 2
}
