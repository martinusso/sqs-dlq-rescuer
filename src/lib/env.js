/**
 * @param {NodeJS.ProcessEnv} env
 * @param {string} name
 * @returns {string}
 */
function getRequiredFromEnv(env, name) {
  const value = env[name]
  if (value === undefined || value === null || String(value).trim() === '') {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return String(value).trim()
}

/**
 * @param {string} name
 * @returns {string}
 */
function getRequiredEnv(name) {
  return getRequiredFromEnv(process.env, name)
}

/**
 * @param {string | undefined} raw
 * @param {boolean} [defaultValue=false]
 */
function parseBoolEnv(raw, defaultValue = false) {
  if (raw === undefined || raw === '') return defaultValue
  return ['1', 'true', 'yes', 'on'].includes(String(raw).toLowerCase())
}

/**
 * @param {string | undefined} raw
 * @param {number} fallback
 */
function parseIntEnv(raw, fallback) {
  if (raw === undefined || raw === '') return fallback
  const n = Number.parseInt(raw, 10)
  return Number.isNaN(n) ? fallback : n
}

module.exports = {
  getRequiredFromEnv,
  getRequiredEnv,
  parseBoolEnv,
  parseIntEnv,
}
