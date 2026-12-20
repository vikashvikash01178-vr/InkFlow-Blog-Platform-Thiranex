const { verifyJwt } = require('../utils/crypto');

function createAuthMiddleware(db, config) {
  const selectUserById = db.prepare(
    'SELECT id, name, email, bio, avatar_color AS avatarColor, created_at AS createdAt FROM users WHERE id = ?'
  );

  function extractUser(req) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) return null;

    const payload = verifyJwt(token, config.jwtSecret);
    if (!payload || !payload.sub) return null;

    return selectUserById.get(Number(payload.sub)) || null;
  }

  function authenticate(req, res, next) {
    const user = extractUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }
    req.user = user;
    next();
  }

  function optionalAuth(req, _res, next) {
    req.user = extractUser(req);
    next();
  }

  return { authenticate, optionalAuth };
}

module.exports = { createAuthMiddleware };
