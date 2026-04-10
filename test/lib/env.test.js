'use strict'

const { describe, test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')

const {
  getRequiredFromEnv,
  getRequiredEnv,
  parseBoolEnv,
  parseIntEnv,
} = require('../../src/lib/env.js')

describe('getRequiredFromEnv', () => {
  test('returns the trimmed string when the variable is present and non-empty', () => {
    const env = { MY_VAR: '  value  ' }
    assert.equal(getRequiredFromEnv(env, 'MY_VAR'), 'value')
  })

  test('coerces non-string values to string and trims', () => {
    const env = { NUM: 42 }
    assert.equal(getRequiredFromEnv(env, 'NUM'), '42')
  })

  test('throws when the variable is missing', () => {
    const env = {}
    assert.throws(
      () => getRequiredFromEnv(env, 'MISSING'),
      (err) =>
        err instanceof Error &&
        err.message === 'Missing required environment variable: MISSING',
    )
  })

  test('throws when the variable is undefined', () => {
    const env = { X: undefined }
    assert.throws(() => getRequiredFromEnv(env, 'X'), Error)
  })

  test('throws when the variable is null', () => {
    const env = { X: null }
    assert.throws(() => getRequiredFromEnv(env, 'X'), Error)
  })

  test('throws when the variable is an empty string', () => {
    const env = { X: '' }
    assert.throws(() => getRequiredFromEnv(env, 'X'), Error)
  })

  test('throws when the variable is only whitespace', () => {
    const env = { X: '   \t  ' }
    assert.throws(() => getRequiredFromEnv(env, 'X'), Error)
  })
})

describe('getRequiredEnv', () => {
  const keyPrefix = 'DLQ_RESCUER_TEST_GET_REQUIRED_ENV_'

  let key
  let previous

  beforeEach(() => {
    key = `${keyPrefix}${Date.now()}_${Math.random().toString(16).slice(2)}`
    previous = process.env[key]
  })

  afterEach(() => {
    if (previous === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = previous
    }
  })

  test('reads from process.env and returns the trimmed value', () => {
    process.env[key] = '  from-process  '
    assert.equal(getRequiredEnv(key), 'from-process')
  })

  test('throws with the same message as getRequiredFromEnv when the variable is unset', () => {
    assert.throws(
      () => getRequiredEnv(key),
      (err) =>
        err instanceof Error &&
        err.message === `Missing required environment variable: ${key}`,
    )
  })
})

describe('parseBoolEnv', () => {
  test('returns false by default when raw is undefined', () => {
    assert.equal(parseBoolEnv(undefined), false)
  })

  test('returns the provided default when raw is undefined', () => {
    assert.equal(parseBoolEnv(undefined, true), true)
  })

  test('returns the default when raw is an empty string', () => {
    assert.equal(parseBoolEnv('', false), false)
    assert.equal(parseBoolEnv('', true), true)
  })

  test('returns true for accepted truthy tokens, case-insensitive', () => {
    const truthy = ['1', 'true', 'yes', 'on', 'TRUE', 'Yes', 'ON']
    for (const raw of truthy) {
      assert.equal(parseBoolEnv(raw), true, `expected true for ${JSON.stringify(raw)}`)
    }
  })

  test('returns false for other non-empty strings', () => {
    assert.equal(parseBoolEnv('0'), false)
    assert.equal(parseBoolEnv('false'), false)
    assert.equal(parseBoolEnv('no'), false)
    assert.equal(parseBoolEnv('off'), false)
    assert.equal(parseBoolEnv('maybe'), false)
  })
})

describe('parseIntEnv', () => {
  test('returns the fallback when raw is undefined', () => {
    assert.equal(parseIntEnv(undefined, 10), 10)
  })

  test('returns the fallback when raw is an empty string', () => {
    assert.equal(parseIntEnv('', 7), 7)
  })

  test('returns the parsed integer in base 10 when raw is valid', () => {
    assert.equal(parseIntEnv('42', 0), 42)
  })

  test('returns the fallback when the value is not a valid integer', () => {
    assert.equal(parseIntEnv('not-a-number', 99), 99)
  })

  test('uses parseInt semantics for partial numeric prefixes', () => {
    // Same as Number.parseInt('99 bottles', 10) === 99
    assert.equal(parseIntEnv('99 bottles', 0), 99)
  })

  test('truncates toward zero for decimal strings', () => {
    assert.equal(parseIntEnv('3.9', 0), 3)
  })
})
