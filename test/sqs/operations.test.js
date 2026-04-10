'use strict'

const {
  ReceiveMessageCommand,
  SendMessageCommand,
  DeleteMessageCommand,
} = require('@aws-sdk/client-sqs')

const { describe, test } = require('node:test')
const assert = require('node:assert/strict')

const {
  receiveBatch,
  deleteMessageFromDlq,
  sendToMain,
} = require('../../src/sqs/operations.js')

function sqsClientStub(handler) {
  return {
    async send(command) {
      return handler(command)
    },
  }
}

describe('receiveBatch', () => {
  test('sends ReceiveMessageCommand with queue URL and polling options from config', async () => {
    let seen
    const client = sqsClientStub((command) => {
      seen = command
      return { Messages: [] }
    })

    const config = {
      dlqQueueUrl: 'https://sqs.example/dlq',
      maxMessagesPerPoll: 5,
      waitTimeSeconds: 12,
    }

    await receiveBatch(client, config)

    assert.ok(seen instanceof ReceiveMessageCommand)
    assert.deepEqual(seen.input, {
      QueueUrl: config.dlqQueueUrl,
      MaxNumberOfMessages: 5,
      WaitTimeSeconds: 12,
      MessageAttributeNames: ['All'],
      AttributeNames: ['All'],
    })
  })

  test('returns an empty array when the response has no Messages', async () => {
    const client = sqsClientStub(() => ({}))

    const messages = await receiveBatch(client, {
      dlqQueueUrl: 'u',
      maxMessagesPerPoll: 1,
      waitTimeSeconds: 0,
    })

    assert.deepEqual(messages, [])
  })

  test('returns Messages from the response when present', async () => {
    const batch = [{ MessageId: '1', Body: '{}' }]
    const client = sqsClientStub(() => ({ Messages: batch }))

    const messages = await receiveBatch(client, {
      dlqQueueUrl: 'u',
      maxMessagesPerPoll: 10,
      waitTimeSeconds: 20,
    })

    assert.deepEqual(messages, batch)
  })
})

describe('deleteMessageFromDlq', () => {
  test('sends DeleteMessageCommand with queue URL and receipt handle', async () => {
    let seen
    const client = sqsClientStub((command) => {
      seen = command
    })

    await deleteMessageFromDlq(
      client,
      'https://sqs.example/dlq',
      'receipt-handle-xyz',
    )

    assert.ok(seen instanceof DeleteMessageCommand)
    assert.deepEqual(seen.input, {
      QueueUrl: 'https://sqs.example/dlq',
      ReceiptHandle: 'receipt-handle-xyz',
    })
  })
})

describe('sendToMain', () => {
  test('sends SendMessageCommand with the provided input', async () => {
    let seen
    const client = sqsClientStub((command) => {
      seen = command
    })

    const input = {
      QueueUrl: 'https://sqs.example/main',
      MessageBody: '{"a":1}',
      MessageGroupId: 'g',
    }

    await sendToMain(client, input)

    assert.ok(seen instanceof SendMessageCommand)
    assert.deepEqual(seen.input, input)
  })
})
