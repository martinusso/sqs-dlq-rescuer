/**
 * Converts ReceiveMessage MessageAttributes to the SendMessage format.
 * @param {Record<string, import('@aws-sdk/client-sqs').MessageAttributeValue> | undefined} attrs
 * @returns {Record<string, import('@aws-sdk/client-sqs').MessageAttributeValue> | undefined}
 */
function toSendMessageAttributes(attrs) {
  if (!attrs || typeof attrs !== 'object') return undefined

  /** @type {Record<string, import('@aws-sdk/client-sqs').MessageAttributeValue>} */
  const out = {}

  for (const [key, meta] of Object.entries(attrs)) {
    if (!meta || meta.DataType === undefined || meta.StringValue === undefined) {
      continue
    }
    /** @type {import('@aws-sdk/client-sqs').MessageAttributeValue} */
    const entry = {
      DataType: meta.DataType,
      StringValue: meta.StringValue,
    }
    if (meta.BinaryValue !== undefined) {
      entry.BinaryValue = meta.BinaryValue
    }
    out[key] = entry
  }

  return Object.keys(out).length > 0 ? out : undefined
}

module.exports = { toSendMessageAttributes }
