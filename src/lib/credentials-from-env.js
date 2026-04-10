/**
 * Explicit credentials from the environment (e.g. `.env` via dotenv).
 * If `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` are not set,
 * returns `undefined` and the SDK uses the default chain (profile, IAM role, etc.).
 *
 * Includes `AWS_SESSION_TOKEN` when present (STS, assume role, exported SSO, etc.).
 *
 * @returns {{ accessKeyId: string, secretAccessKey: string, sessionToken?: string } | undefined}
 */
function credentialsFromEnv() {
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim()
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim()

  if (!accessKeyId || !secretAccessKey) {
    return undefined
  }

  /** @type {{ accessKeyId: string, secretAccessKey: string, sessionToken?: string }} */
  const credentials = {
    accessKeyId,
    secretAccessKey,
  }

  const sessionToken = process.env.AWS_SESSION_TOKEN?.trim()
  if (sessionToken) {
    credentials.sessionToken = sessionToken
  }

  return credentials
}

module.exports = { credentialsFromEnv }
