'use strict'

const { describe, test } = require('node:test')
const assert = require('node:assert/strict')

const {
  DEFAULT_FIFO_GROUP,
  FIFO_GROUP_SHARDS_MAX,
} = require('../../src/constants.js')
const { parseRescueConfig } = require('../../src/config/parsers.js')

/** Minimal valid env for a standard (non-FIFO) main queue. */
function baseEnv(overrides = {}) {
  return {
    AWS_REGION: 'us-east-1',
    MAIN_QUEUE_URL: 'https://sqs.us-east-1.amazonaws.com/123456789012/main-queue',
    DLQ_QUEUE_URL: 'https://sqs.us-east-1.amazonaws.com/123456789012/dlq',
    ...overrides,
  }
}

describe('parseRescueConfig', () => {
  describe('required environment variables', () => {
    test('throws when AWS_REGION is missing', () => {
      const env = baseEnv()
      delete env.AWS_REGION
      assert.throws(
        () => parseRescueConfig(env),
        (err) =>
          err instanceof Error &&
          err.message === 'Missing required environment variable: AWS_REGION',
      )
    })

    test('throws when MAIN_QUEUE_URL is missing', () => {
      const env = baseEnv()
      delete env.MAIN_QUEUE_URL
      assert.throws(
        () => parseRescueConfig(env),
        (err) =>
          err instanceof Error &&
          err.message === 'Missing required environment variable: MAIN_QUEUE_URL',
      )
    })

    test('throws when DLQ_QUEUE_URL is missing', () => {
      const env = baseEnv()
      delete env.DLQ_QUEUE_URL
      assert.throws(
        () => parseRescueConfig(env),
        (err) =>
          err instanceof Error &&
          err.message === 'Missing required environment variable: DLQ_QUEUE_URL',
      )
    })
  })

  describe('core config: region and queue URLs', () => {
    test('returns trimmed region and queue URLs from env', () => {
      const env = baseEnv({
        AWS_REGION: '  eu-west-1  ',
        MAIN_QUEUE_URL: '  https://example.com/main  ',
        DLQ_QUEUE_URL: '  https://example.com/dlq  ',
      })
      const { config } = parseRescueConfig(env)
      assert.equal(config.region, 'eu-west-1')
      assert.equal(config.mainQueueUrl, 'https://example.com/main')
      assert.equal(config.dlqQueueUrl, 'https://example.com/dlq')
    })
  })

  describe('SQS_MAX_MESSAGES_PER_POLL', () => {
    test('defaults to 10 when unset', () => {
      const { config } = parseRescueConfig(baseEnv())
      assert.equal(config.maxMessagesPerPoll, 10)
    })

    test('clamps parsed value to the inclusive range [1, 10]', () => {
      assert.equal(
        parseRescueConfig(baseEnv({ SQS_MAX_MESSAGES_PER_POLL: '1' })).config
          .maxMessagesPerPoll,
        1,
      )
      assert.equal(
        parseRescueConfig(baseEnv({ SQS_MAX_MESSAGES_PER_POLL: '10' })).config
          .maxMessagesPerPoll,
        10,
      )
      assert.equal(
        parseRescueConfig(baseEnv({ SQS_MAX_MESSAGES_PER_POLL: '0' })).config
          .maxMessagesPerPoll,
        1,
      )
      assert.equal(
        parseRescueConfig(baseEnv({ SQS_MAX_MESSAGES_PER_POLL: '999' })).config
          .maxMessagesPerPoll,
        10,
      )
    })

    test('uses fallback 10 when the value is not a valid integer', () => {
      const { config } = parseRescueConfig(
        baseEnv({ SQS_MAX_MESSAGES_PER_POLL: 'not-a-number' }),
      )
      assert.equal(config.maxMessagesPerPoll, 10)
    })
  })

  describe('SQS_WAIT_TIME_SECONDS', () => {
    test('defaults to 20 when unset', () => {
      const { config } = parseRescueConfig(baseEnv())
      assert.equal(config.waitTimeSeconds, 20)
    })

    test('clamps parsed value to the inclusive range [0, 20]', () => {
      assert.equal(
        parseRescueConfig(baseEnv({ SQS_WAIT_TIME_SECONDS: '0' })).config
          .waitTimeSeconds,
        0,
      )
      assert.equal(
        parseRescueConfig(baseEnv({ SQS_WAIT_TIME_SECONDS: '20' })).config
          .waitTimeSeconds,
        20,
      )
      assert.equal(
        parseRescueConfig(baseEnv({ SQS_WAIT_TIME_SECONDS: '100' })).config
          .waitTimeSeconds,
        20,
      )
    })

    test('treats negative parsed integers as 0 after clamping', () => {
      const { config } = parseRescueConfig(
        baseEnv({ SQS_WAIT_TIME_SECONDS: '-5' }),
      )
      assert.equal(config.waitTimeSeconds, 0)
    })
  })

  describe('SQS_MAX_TOTAL_MESSAGES', () => {
    test('is null when unset or empty string', () => {
      assert.equal(parseRescueConfig(baseEnv()).config.maxTotalMessages, null)
      assert.equal(
        parseRescueConfig(baseEnv({ SQS_MAX_TOTAL_MESSAGES: '' })).config
          .maxTotalMessages,
        null,
      )
    })

    test('parses a positive integer and applies a minimum of 1', () => {
      assert.equal(
        parseRescueConfig(baseEnv({ SQS_MAX_TOTAL_MESSAGES: '100' })).config
          .maxTotalMessages,
        100,
      )
      assert.equal(
        parseRescueConfig(baseEnv({ SQS_MAX_TOTAL_MESSAGES: '0' })).config
          .maxTotalMessages,
        1,
      )
    })

    test('uses fallback 1 when the value is not a valid integer', () => {
      const { config } = parseRescueConfig(
        baseEnv({ SQS_MAX_TOTAL_MESSAGES: 'invalid' }),
      )
      assert.equal(config.maxTotalMessages, 1)
    })
  })

  describe('DRY_RUN', () => {
    test('defaults to false when unset', () => {
      const { config } = parseRescueConfig(baseEnv())
      assert.equal(config.dryRun, false)
    })

    test('parses boolean using the same rules as parseBoolEnv', () => {
      const { config } = parseRescueConfig(baseEnv({ DRY_RUN: 'true' }))
      assert.equal(config.dryRun, true)
    })
  })

  describe('FIFO main queue detection and message group id', () => {
    test('sets isFifoMainQueue true when MAIN_QUEUE_URL contains .fifo', () => {
      const fifoMain =
        'https://sqs.us-east-1.amazonaws.com/123/my-queue.fifo'
      const { config } = parseRescueConfig(
        baseEnv({ MAIN_QUEUE_URL: fifoMain }),
      )
      assert.equal(config.isFifoMainQueue, true)
    })

    test('sets isFifoMainQueue false for a standard queue URL', () => {
      const { config } = parseRescueConfig(baseEnv())
      assert.equal(config.isFifoMainQueue, false)
    })

    test('clears messageGroupId when the main queue is not FIFO', () => {
      const { config, warnings } = parseRescueConfig(
        baseEnv({ SQS_MESSAGE_GROUP_ID: 'my-group' }),
      )
      assert.equal(config.messageGroupId, '')
      assert.ok(
        !warnings.some((w) => w.includes('FIFO queue: SQS_MESSAGE_GROUP_ID')),
      )
    })

    test('uses trimmed SQS_MESSAGE_GROUP_ID for a FIFO queue when set', () => {
      const fifoMain =
        'https://sqs.us-east-1.amazonaws.com/123/q.fifo'
      const { config, warnings } = parseRescueConfig(
        baseEnv({
          MAIN_QUEUE_URL: fifoMain,
          SQS_MESSAGE_GROUP_ID: '  my-prefix  ',
        }),
      )
      assert.equal(config.messageGroupId, 'my-prefix')
      assert.ok(
        !warnings.some((w) =>
          w.includes(`using "${DEFAULT_FIFO_GROUP}"`),
        ),
      )
    })

    test('uses default group id and warns when FIFO and SQS_MESSAGE_GROUP_ID is unset', () => {
      const fifoMain =
        'https://sqs.us-east-1.amazonaws.com/123/q.fifo'
      const { config, warnings } = parseRescueConfig(
        baseEnv({ MAIN_QUEUE_URL: fifoMain }),
      )
      assert.equal(config.messageGroupId, DEFAULT_FIFO_GROUP)
      assert.ok(
        warnings.some((w) =>
          w.includes('FIFO queue: SQS_MESSAGE_GROUP_ID not set') &&
          w.includes(DEFAULT_FIFO_GROUP),
        ),
      )
    })
  })

  describe('SQS_FIFO_GROUP_SHARDS (FIFO only)', () => {
    const fifoMain = 'https://sqs.us-east-1.amazonaws.com/123/q.fifo'

    test('defaults fifoGroupShards to 1 when unset', () => {
      const { config, warnings } = parseRescueConfig(
        baseEnv({ MAIN_QUEUE_URL: fifoMain }),
      )
      assert.equal(config.fifoGroupShards, 1)
      assert.ok(
        !warnings.some((w) => w.includes('parallel groups')),
      )
    })

    test('defaults fifoGroupShards to 1 when SQS_FIFO_GROUP_SHARDS is empty', () => {
      const { config } = parseRescueConfig(
        baseEnv({
          MAIN_QUEUE_URL: fifoMain,
          SQS_FIFO_GROUP_SHARDS: '',
        }),
      )
      assert.equal(config.fifoGroupShards, 1)
    })

    test('parses shards with minimum 1 and caps at FIFO_GROUP_SHARDS_MAX', () => {
      assert.equal(
        parseRescueConfig(
          baseEnv({
            MAIN_QUEUE_URL: fifoMain,
            SQS_FIFO_GROUP_SHARDS: '3',
          }),
        ).config.fifoGroupShards,
        3,
      )
      assert.equal(
        parseRescueConfig(
          baseEnv({
            MAIN_QUEUE_URL: fifoMain,
            SQS_FIFO_GROUP_SHARDS: '0',
          }),
        ).config.fifoGroupShards,
        1,
      )
      assert.equal(
        parseRescueConfig(
          baseEnv({
            MAIN_QUEUE_URL: fifoMain,
            SQS_FIFO_GROUP_SHARDS: String(FIFO_GROUP_SHARDS_MAX + 1),
          }),
        ).config.fifoGroupShards,
        FIFO_GROUP_SHARDS_MAX,
      )
    })

    test('adds a warning when fifoGroupShards is greater than 1', () => {
      const { warnings } = parseRescueConfig(
        baseEnv({
          MAIN_QUEUE_URL: fifoMain,
          SQS_FIFO_GROUP_SHARDS: '4',
          SQS_MESSAGE_GROUP_ID: 'prefix',
        }),
      )
      assert.ok(
        warnings.some(
          (w) =>
            w.includes('FIFO:') &&
            w.includes('MessageGroupId') &&
            w.includes('parallel groups'),
        ),
      )
      assert.ok(warnings.some((w) => w.includes('prefix-<0..3>')))
    })

    test('ignores SQS_FIFO_GROUP_SHARDS when the main queue is not FIFO', () => {
      const { config } = parseRescueConfig(
        baseEnv({ SQS_FIFO_GROUP_SHARDS: '99' }),
      )
      assert.equal(config.fifoGroupShards, 1)
    })
  })

  describe('warnings aggregation', () => {
    test('returns an empty warnings array when no optional rules apply', () => {
      const { warnings } = parseRescueConfig(baseEnv())
      assert.deepEqual(warnings, [])
    })
  })
})
