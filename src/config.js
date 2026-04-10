/**
 * @typedef {object} RescueConfig
 * @property {string} region
 * @property {string} mainQueueUrl
 * @property {string} dlqQueueUrl
 * @property {number} maxMessagesPerPoll
 * @property {number} waitTimeSeconds
 * @property {number|null} maxTotalMessages
 * @property {boolean} isFifoMainQueue
 * @property {string} messageGroupId
 * @property {number} fifoGroupShards
 * @property {boolean} dryRun
 */

const dotenv = require('dotenv')
const { parseRescueConfig } = require('./config/parsers')

function loadConfig() {
  dotenv.config()
  const { config, warnings } = parseRescueConfig(process.env)
  for (const w of warnings) {
    console.warn(w)
  }
  return config
}

module.exports = { loadConfig, parseRescueConfig }
