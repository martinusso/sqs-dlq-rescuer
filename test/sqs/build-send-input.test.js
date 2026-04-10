'use strict'

const { describe, test } = require('node:test')
const assert = require('node:assert/strict')

const { buildSendMessageInput } = require('../../src/sqs/build-send-input.js')

function baseConfig(overrides = {}) {
  return {
    mainQueueUrl: 'https://sqs.us-east-1.amazonaws.com/123/main',
    isFifoMainQueue: false,
    messageGroupId: '',
    fifoGroupShards: 1,
    ...overrides,
  }
}

describe('buildSendMessageInput', () => {
  describe('validation', () => {
    test('throws when the message has no Body', () => {
      const message = { MessageId: 'm1' }

      assert.throws(
        () => buildSendMessageInput(message, baseConfig()),
        (err) => err instanceof Error && err.message === 'Message has no Body',
      )
    })

    test('throws when Body is an empty string', () => {
      assert.throws(
        () => buildSendMessageInput({ Body: '' }, baseConfig()),
        (err) => err instanceof Error && err.message === 'Message has no Body',
      )
    })
  })

  describe('standard queue', () => {
    test('sets QueueUrl and MessageBody from config and message', () => {
      const input = buildSendMessageInput(
        {
          MessageId: 'abc',
          Body: '{"x":1}',
          MessageAttributes: {
            Kind: { DataType: 'String', StringValue: 'event' },
          },
        },
        baseConfig({ mainQueueUrl: 'https://example/q' }),
      )

      assert.equal(input.QueueUrl, 'https://example/q')
      assert.equal(input.MessageBody, '{"x":1}')
      assert.deepEqual(input.MessageAttributes, {
        Kind: { DataType: 'String', StringValue: 'event' },
      })
    })

    test('omits MessageAttributes when the DLQ message has none', () => {
      const input = buildSendMessageInput(
        { MessageId: 'x', Body: '{}' },
        baseConfig(),
      )

      assert.equal(input.MessageAttributes, undefined)
    })

    test('does not set FIFO-only fields when isFifoMainQueue is false', () => {
      const input = buildSendMessageInput(
        { MessageId: 'x', Body: '{}' },
        baseConfig({ isFifoMainQueue: false }),
      )

      assert.equal(input.MessageGroupId, undefined)
      assert.equal(input.MessageDeduplicationId, undefined)
    })
  })

  describe('FIFO queue', () => {
    test('sets MessageGroupId to messageGroupId when fifoGroupShards is 1', () => {
      const input = buildSendMessageInput(
        { MessageId: 'msg-99', Body: '{}' },
        baseConfig({
          isFifoMainQueue: true,
          messageGroupId: 'orders',
          fifoGroupShards: 1,
        }),
      )

      assert.equal(input.MessageGroupId, 'orders')
      assert.match(
        input.MessageDeduplicationId,
        /^dlq-rescue-msg-99-[0-9a-f-]{36}$/,
      )
    })

    test('uses "unknown" in the deduplication id when MessageId is missing', () => {
      const input = buildSendMessageInput(
        { Body: '{}' },
        baseConfig({
          isFifoMainQueue: true,
          messageGroupId: 'g',
        }),
      )

      assert.match(
        input.MessageDeduplicationId,
        /^dlq-rescue-unknown-[0-9a-f-]{36}$/,
      )
    })

    test('appends a shard suffix to MessageGroupId when fifoGroupShards is greater than 1', () => {
      const input = buildSendMessageInput(
        { MessageId: 'm', Body: '{}' },
        baseConfig({
          isFifoMainQueue: true,
          messageGroupId: 'prefix',
          fifoGroupShards: 4,
        }),
      )

      assert.match(input.MessageGroupId, /^prefix-[0-3]$/)
    })

    test('defaults fifoGroupShards to 1 when undefined (single group id)', () => {
      const cfg = baseConfig({
        isFifoMainQueue: true,
        messageGroupId: 'only-one',
      })
      delete cfg.fifoGroupShards

      const input = buildSendMessageInput({ MessageId: 'z', Body: '{}' }, cfg)

      assert.equal(input.MessageGroupId, 'only-one')
    })
  })
})
