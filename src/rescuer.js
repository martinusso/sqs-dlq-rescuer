#!/usr/bin/env node
const { SQSClient } = require('@aws-sdk/client-sqs')
const { loadConfig } = require('./config')
const { credentialsFromEnv } = require('./lib/credentials-from-env')
const { redriveDlq } = require('./redrive')

function getSqsClient(config) {
  const credentials = credentialsFromEnv()
  return new SQSClient({
    region: config.region,
    ...(credentials ? { credentials } : {}),
  })
}

async function main() {
  const config = loadConfig()
  const client = getSqsClient(config)
  await redriveDlq(client, config)
  await client.destroy()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
