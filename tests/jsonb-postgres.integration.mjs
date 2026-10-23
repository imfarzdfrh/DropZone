// Regression test against REAL PostgreSQL. Never runs against the owner's database.
// Used only with an ephemeral Postgres service in CI.
import assert from 'node:assert/strict'
import postgres from 'postgres'

const url = process.env.DROPZONE_TEST_DATABASE_URL
if (!url) throw new Error('Set DROPZONE_TEST_DATABASE_URL to a disposable test database')

const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 5 })
try {
  await sql.begin(async tx => {
    await tx`
      CREATE TEMP TABLE jsonb_regression_check (
        specifications jsonb NOT NULL CHECK (jsonb_typeof(specifications) = 'object'),
        options jsonb NOT NULL CHECK (jsonb_typeof(options) = 'object')
      ) ON COMMIT DROP
    `
    for (const specs of [{}, { refreshRateHz: '180', resolution: '1920x1080' }]) {
      const [inserted] = await tx`
        INSERT INTO jsonb_regression_check (specifications, options)
        VALUES (${tx.json(specs)}, ${tx.json({})})
        RETURNING jsonb_typeof(specifications) AS specification_type,
                  jsonb_typeof(options) AS options_type,
                  specifications
      `
      assert.equal(inserted.specification_type, 'object')
      assert.equal(inserted.options_type, 'object')
      assert.deepEqual(inserted.specifications, specs)
    }
  })
  console.log('PASS: Postgres.js object parameters satisfy real PostgreSQL JSONB constraints')
} finally {
  await sql.end()
}
