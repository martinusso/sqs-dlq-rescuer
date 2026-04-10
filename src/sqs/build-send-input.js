const { randomInt, randomUUID } = require('crypto')
const { toSendMessageAttributes } = require('./message-attributes')

/**
 * @typedef {import('@aws-sdk/client-sqs').Message} SqsMessage
 */

/**
 * Builds SendMessage input from a message received on the DLQ.
 * @param {SqsMessage} message
 * @param {Pick<import('../config').RescueConfig, 'mainQueueUrl' | 'isFifoMainQueue' | 'messageGroupId' | 'fifoGroupShards'>} config
 */
function buildSendMessageInput(message, config) {
  const body = message.Body
  if (!body) {
    throw new Error('Message has no Body')
  }

  const messageAttributes = toSendMessageAttributes(message.MessageAttributes)

  /** @type {import('@aws-sdk/client-sqs').SendMessageCommandInput} */
  const input = {
    QueueUrl: config.mainQueueUrl,
    MessageBody: body,
  }

  if (messageAttributes) {
    input.MessageAttributes = messageAttributes
  }

  if (config.isFifoMainQueue) {
    const base = config.messageGroupId
    const shards = config.fifoGroupShards ?? 1
    input.MessageGroupId =
      shards > 1 ? `${base}-${randomInt(shards)}` : base
    input.MessageDeduplicationId = `dlq-rescue-${message.MessageId ?? 'unknown'}-${randomUUID()}`
  }

  return input
}

module.exports = { buildSendMessageInput }
