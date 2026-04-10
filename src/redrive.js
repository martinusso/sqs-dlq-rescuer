const { MAX_CONSECUTIVE_EMPTY_POLLS } = require('./constants')
const {
  receiveBatch,
  deleteMessageFromDlq,
  sendToMain,
} = require('./sqs/operations')
const { buildSendMessageInput } = require('./sqs/build-send-input')

function processDryRunOnly(config, message) {
  console.log('[DRY_RUN] would send to main and delete from DLQ', {
    messageId: message.MessageId,
    bodyPreview: message.Body?.slice(0, 200),
  })
  return { moved: true }
}

async function processRedrive(client, config, message, receipt) {
  const sendInput = buildSendMessageInput(message, config)
  await sendToMain(client, sendInput)
  await deleteMessageFromDlq(client, config.dlqQueueUrl, receipt)
  return { moved: true }
}

async function processMessage(client, config, message) {
  const receipt = message.ReceiptHandle

  if (!message.Body || !receipt) {
    console.warn('Skipping message without Body or ReceiptHandle', {
      messageId: message.MessageId,
    })
    return { moved: false }
  }

  if (config.dryRun) {
    return processDryRunOnly(config, message)
  }

  return processRedrive(client, config, message, receipt)
}

function logRedriveStartup(config) {
  if (config.dryRun) {
    console.log('[DRY_RUN] Simulating DLQ → main (no send/delete).')
  } else {
    console.log('Starting DLQ → main queue rescue...')
  }

  console.log({
    mainQueueUrl: config.mainQueueUrl,
    dlqQueueUrl: config.dlqQueueUrl,
    maxMessagesPerPoll: config.maxMessagesPerPoll,
    waitTimeSeconds: config.waitTimeSeconds,
    maxTotalMessages: config.maxTotalMessages,
    dryRun: config.dryRun,
  })
}

async function redriveDlq(client, config) {
  logRedriveStartup(config)

  let totalMoved = 0
  let consecutiveEmptyPolls = 0

  while (true) {
    const shouldStop = config.maxTotalMessages !== null && totalMoved >= config.maxTotalMessages
    if (shouldStop) {
      console.log(
        'Stopping: limit reached.',
        { limit: config.maxTotalMessages, moved: totalMoved },
      )
      break
    }

    const messages = await receiveBatch(client, config)

    if (messages.length === 0) {
      consecutiveEmptyPolls += 1
      if (consecutiveEmptyPolls >= MAX_CONSECUTIVE_EMPTY_POLLS) {
        console.log('Stopping: no more messages in DLQ.')
        break
      }
      continue
    }

    consecutiveEmptyPolls = 0

    for (const message of messages) {
      if (
        config.maxTotalMessages !== null &&
        totalMoved >= config.maxTotalMessages
      ) {
        break
      }

      const result = await processMessage(client, config, message)
      if (result.moved) {
        totalMoved += 1
      }
    }
  }

  console.log(`Finished. Total moved: ${totalMoved}`)
  return totalMoved
}

module.exports = { redriveDlq }
