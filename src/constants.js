/** Default FIFO MessageGroupId prefix when SQS_MESSAGE_GROUP_ID is unset. */
const DEFAULT_FIFO_GROUP = 'dlq-rescue'

/** Upper bound for SQS_FIFO_GROUP_SHARDS (typo guard; real parallelism is usually far lower). */
const FIFO_GROUP_SHARDS_MAX = 10_000

/** Consecutive empty polls before stopping (DLQ is drained). */
const MAX_CONSECUTIVE_EMPTY_POLLS = 3

module.exports = {
  DEFAULT_FIFO_GROUP,
  FIFO_GROUP_SHARDS_MAX,
  MAX_CONSECUTIVE_EMPTY_POLLS,
}
