'use strict'

const { describe, test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')

const { credentialsFromEnv } = require('../../src/lib/credentials-from-env.js')

describe('credentialsFromEnv', () => {
  const keys = [
    'AWS_ACCESS_KEY_ID',
    'AWS_SECRET_ACCESS_KEY',
    'AWS_SESSION_TOKEN',
  ]

  let snapshot

  beforeEach(() => {
    snapshot = {}
    for (const k of keys) {
      snapshot[k] = process.env[k]
    }
  })

  afterEach(() => {
    for (const k of keys) {
      if (snapshot[k] === undefined) {
        delete process.env[k]
      } else {
        process.env[k] = snapshot[k]
      }
    }
  })

  test('returns undefined when AWS_ACCESS_KEY_ID is missing', () => {
    delete process.env.AWS_ACCESS_KEY_ID
    process.env.AWS_SECRET_ACCESS_KEY = 'secret'

    assert.equal(credentialsFromEnv(), undefined)
  })

  test('returns undefined when AWS_SECRET_ACCESS_KEY is missing', () => {
    process.env.AWS_ACCESS_KEY_ID = 'AKIA'
    delete process.env.AWS_SECRET_ACCESS_KEY

    assert.equal(credentialsFromEnv(), undefined)
  })

  test('returns undefined when either id or secret is only whitespace after trim', () => {
    process.env.AWS_ACCESS_KEY_ID = '   '
    process.env.AWS_SECRET_ACCESS_KEY = 'secret'

    assert.equal(credentialsFromEnv(), undefined)
  })

  test('returns access key and secret when both are set (trimmed)', () => {
    process.env.AWS_ACCESS_KEY_ID = '  AKIA123  '
    process.env.AWS_SECRET_ACCESS_KEY = '  mysecret  '
    delete process.env.AWS_SESSION_TOKEN

    const creds = credentialsFromEnv()

    assert.deepEqual(creds, {
      accessKeyId: 'AKIA123',
      secretAccessKey: 'mysecret',
    })
  })

  test('includes sessionToken when AWS_SESSION_TOKEN is non-empty', () => {
    process.env.AWS_ACCESS_KEY_ID = 'AKIA'
    process.env.AWS_SECRET_ACCESS_KEY = 'SECRET'
    process.env.AWS_SESSION_TOKEN = '  sts-token  '

    const creds = credentialsFromEnv()

    assert.deepEqual(creds, {
      accessKeyId: 'AKIA',
      secretAccessKey: 'SECRET',
      sessionToken: 'sts-token',
    })
  })

  test('omits sessionToken when AWS_SESSION_TOKEN is unset or whitespace-only', () => {
    process.env.AWS_ACCESS_KEY_ID = 'AKIA'
    process.env.AWS_SECRET_ACCESS_KEY = 'SECRET'
    process.env.AWS_SESSION_TOKEN = '   '

    assert.deepEqual(credentialsFromEnv(), {
      accessKeyId: 'AKIA',
      secretAccessKey: 'SECRET',
    })
  })
})
