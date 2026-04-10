const {
  DEFAULT_FIFO_GROUP,
  FIFO_GROUP_SHARDS_MAX,
} = require('../constants')
const {
  getRequiredFromEnv,
  parseBoolEnv,
  parseIntEnv,
} = require('../lib/env')

/**
 * Pure parse of env into {@link import('../config').RescueConfig} plus deferred warnings.
 * @param {NodeJS.ProcessEnv} env
 * @returns {{ config: import('../config').RescueConfig, warnings: string[] }}
 */
function parseRescueConfig(env) {
  const warnings = []

  const region = getRequiredFromEnv(env, 'AWS_REGION')
  const mainQueueUrl = getRequiredFromEnv(env, 'MAIN_QUEUE_URL')
  const dlqQueueUrl = getRequiredFromEnv(env, 'DLQ_QUEUE_URL')

  const maxMessagesPerPoll = Math.min(
    10,
    Math.max(1, parseIntEnv(env.SQS_MAX_MESSAGES_PER_POLL, 10)),
  )
  const waitTimeSeconds = Math.min(
    20,
    Math.max(0, parseIntEnv(env.SQS_WAIT_TIME_SECONDS, 20)),
  )

  const maxTotalRaw = env.SQS_MAX_TOTAL_MESSAGES
  const maxTotalMessages =
    maxTotalRaw === undefined || maxTotalRaw === ''
      ? null
      : Math.max(1, parseIntEnv(maxTotalRaw, 1))

  const dryRun = parseBoolEnv(env.DRY_RUN, false)

  const isFifoMainQueue = mainQueueUrl.includes('.fifo')

  let messageGroupId = env.SQS_MESSAGE_GROUP_ID
    ? String(env.SQS_MESSAGE_GROUP_ID).trim()
    : ''

  if (isFifoMainQueue && messageGroupId === '') {
    messageGroupId = DEFAULT_FIFO_GROUP
    warnings.push(
      `FIFO queue: SQS_MESSAGE_GROUP_ID not set; using "${DEFAULT_FIFO_GROUP}".`,
    )
  }

  if (!isFifoMainQueue) {
    messageGroupId = ''
  }

  let fifoGroupShards = 1
  if (isFifoMainQueue) {
    const shardsRaw = env.SQS_FIFO_GROUP_SHARDS
    if (shardsRaw !== undefined && shardsRaw !== '') {
      fifoGroupShards = Math.max(1, parseIntEnv(shardsRaw, 1))
      fifoGroupShards = Math.min(fifoGroupShards, FIFO_GROUP_SHARDS_MAX)
    }
    if (fifoGroupShards > 1) {
      warnings.push(
        `FIFO: per-message MessageGroupId = "${messageGroupId}-<0..${fifoGroupShards - 1}>" (${fifoGroupShards} parallel groups).`,
      )
    }
  }

  /** @type {import('../config').RescueConfig} */
  const config = {
    region,
    mainQueueUrl,
    dlqQueueUrl,
    maxMessagesPerPoll,
    waitTimeSeconds,
    maxTotalMessages,
    isFifoMainQueue,
    messageGroupId,
    fifoGroupShards,
    dryRun,
  }

  return { config, warnings }
}

module.exports = { parseRescueConfig }
