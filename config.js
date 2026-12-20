const path = require('node:path');
const crypto = require('node:crypto');

const EPHEMERAL_DEV_SECRET = crypto.randomBytes(32).toString('hex');

function getConfig(overrides = {}) {
  return {
    port: Number(overrides.port ?? process.env.PORT ?? 5000),
    jwtSecret: overrides.jwtSecret ?? process.env.JWT_SECRET ?? EPHEMERAL_DEV_SECRET,
    jwtExpiresInSeconds: Number(overrides.jwtExpiresInSeconds ?? 60 * 60 * 24 * 7),
    dbPath:
      overrides.dbPath ??
      process.env.DB_PATH ??
      path.join(__dirname, '..', 'data', 'blog.db'),
  };
}

module.exports = { getConfig };
