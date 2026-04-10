'use strict'

const {
  ReceiveMessageCommand,
  SendMessageCommand,
  DeleteMessageCommand,
} = require('@aws-sdk/client-sqs')

const { describe, test } = require('node:test')
const assert = require('node:assert/strict')

const { redriveDlq } = require('../src/redrive.js')

/** Minimal config for redriveDlq (mirrors fields used in redrive + buildSendMessageInput). */
function baseConfig(overrides = {}) {
  return {
    mainQueueUrl: 'https://sqs.us-east-1.amazonaws.com/123/main',
    dlqQueueUrl: 'https://sqs.us-east-1.amazonaws.com/123/dlq',
    maxMessagesPerPoll: 10,
    waitTimeSeconds: 20,
    maxTotalMessages: null,
    dryRun: false,
    isFifoMainQueue: false,
    messageGroupId: '',
    fifoGroupShards: 1,
    ...overrides,
  }
}

function validMessage(overrides = {}) {
  return {
    MessageId: 'msg-1',
    Body: '{"k":"v"}',
    ReceiptHandle: 'rh-1',
    ...overrides,
  }
}

/**
 * Fake SQS client: `receiveBatches[i]` is the Messages array for poll i (default []).
 * Records command class names in order for assertions.
 */
function createFakeSqsClient(receiveBatches) {
  const commandNames = []
  let pollIndex = 0

  return {
    commandNames,
    async send(command) {
      const name = command.constructor.name
      commandNames.push(name)

      if (command instanceof ReceiveMessageCommand) {
        const messages = receiveBatches[pollIndex] ?? []
        pollIndex += 1
        return { Messages: messages }
      }

      if (
        command instanceof SendMessageCommand ||
        command instanceof DeleteMessageCommand
      ) {
        return {}
      }

      throw new Error(`Unexpected command in fake client: ${name}`)
    },
  }
}

describe('redriveDlq', () => {
  test('returns 0 and stops after consecutive empty polls with no messages', async () => {
    const client = createFakeSqsClient([[], [], []])

    const total = await redriveDlq(client, baseConfig())

    assert.equal(total, 0)
    assert.deepEqual(client.commandNames, [
      'ReceiveMessageCommand',
      'ReceiveMessageCommand',
      'ReceiveMessageCommand',
    ])
  })

  test('sends to main and deletes from DLQ for each valid message, then stops after empty polls', async () => {
    const msg = validMessage()
    const client = createFakeSqsClient([[msg], [], [], []])

    const total = await redriveDlq(client, baseConfig())

    assert.equal(total, 1)
    assert.deepEqual(client.commandNames, [
      'ReceiveMessageCommand',
      'SendMessageCommand',
      'DeleteMessageCommand',
      'ReceiveMessageCommand',
      'ReceiveMessageCommand',
      'ReceiveMessageCommand',
    ])
  })

  test('dry run: polls messages but does not send or delete', async () => {
    const msg = validMessage()
    const client = createFakeSqsClient([[msg], [], [], []])

    const total = await redriveDlq(
      client,
      baseConfig({ dryRun: true }),
    )

    assert.equal(total, 1)
    assert.ok(
      client.commandNames.every((n) => n === 'ReceiveMessageCommand'),
      'only ReceiveMessageCommand should be used in dry run',
    )
    assert.equal(client.commandNames.length, 4)
  })

  test('does not count toward total when Body or ReceiptHandle is missing', async () => {
    const bad = { MessageId: 'no-body' }
    const client = createFakeSqsClient([[bad], [], [], []])

    const total = await redriveDlq(client, baseConfig())

    assert.equal(total, 0)
    assert.deepEqual(client.commandNames, [
      'ReceiveMessageCommand',
      'ReceiveMessageCommand',
      'ReceiveMessageCommand',
      'ReceiveMessageCommand',
    ])
  })

  test('stops when maxTotalMessages is reached (does not process remaining messages in the same batch)', async () => {
    const first = validMessage({ MessageId: 'a', ReceiptHandle: 'r1' })
    const second = validMessage({ MessageId: 'b', ReceiptHandle: 'r2' })
    const client = createFakeSqsClient([[first, second]])

    const total = await redriveDlq(
      client,
      baseConfig({ maxTotalMessages: 1 }),
    )

    assert.equal(total, 1)
    const sends = client.commandNames.filter((n) => n === 'SendMessageCommand')
    const deletes = client.commandNames.filter((n) => n === 'DeleteMessageCommand')
    assert.equal(sends.length, 1)
    assert.equal(deletes.length, 1)
  })
})
