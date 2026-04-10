const {
  ReceiveMessageCommand,
  SendMessageCommand,
  DeleteMessageCommand,
} = require('@aws-sdk/client-sqs')

/**
 * @param {import('@aws-sdk/client-sqs').SQSClient} client
 * @param {import('../config').RescueConfig} config
 */
async function receiveBatch(client, config) {
  const response = await client.send(
    new ReceiveMessageCommand({
      QueueUrl: config.dlqQueueUrl,
      MaxNumberOfMessages: config.maxMessagesPerPoll,
      WaitTimeSeconds: config.waitTimeSeconds,
      MessageAttributeNames: ['All'],
      AttributeNames: ['All'],
    }),
  )
  return response.Messages ?? []
}

/**
 * @param {import('@aws-sdk/client-sqs').SQSClient} client
 * @param {string} queueUrl
 * @param {string} receiptHandle
 */
async function deleteMessageFromDlq(client, queueUrl, receiptHandle) {
  await client.send(
    new DeleteMessageCommand({
      QueueUrl: queueUrl,
      ReceiptHandle: receiptHandle,
    }),
  )
}

/**
 * @param {import('@aws-sdk/client-sqs').SQSClient} client
 * @param {import('@aws-sdk/client-sqs').SendMessageCommandInput} input
 */
async function sendToMain(client, input) {
  await client.send(new SendMessageCommand(input))
}

module.exports = {
  receiveBatch,
  deleteMessageFromDlq,
  sendToMain,
}
