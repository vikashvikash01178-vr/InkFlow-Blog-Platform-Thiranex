const express = require('express');
const { hashPassword, verifyPassword, signJwt } = require('../utils/crypto');
const { validateRegistration, isValidEmail } = require('../utils/validate');

const AVATAR_COLORS = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6'];

function createAuthRouter(db, config, { authenticate }) {
  const router = express.Router();

  const findUserByEmail = db.prepare('SELECT * FROM users WHERE email = ?');
  const findUserById = db.prepare(
    'SELECT id, name, email, bio, avatar_color AS avatarColor, created_at AS createdAt FROM users WHERE id = ?'
  );
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, bio, avatar_color)
    VALUES (?, ?, ?, ?, ?)
  `);

  router.post('/register', (req, res) => {
    const { name, email, password, bio } = req.body || {};
    const errors = validateRegistration({ name, email, password });
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0], errors });
    }

    const cleanEmail = email.trim().toLowerCase();
    if (findUserByEmail.get(cleanEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const cleanBio = typeof bio === 'string' ? bio.trim().slice(0, 240) : '';
    const result = insertUser.run(name.trim(), cleanEmail, hashPassword(password), cleanBio, color);

    const user = findUserById.get(Number(result.lastInsertRowid));
    const token = signJwt(
      { sub: user.id, email: user.email },
      config.jwtSecret,
      config.jwtExpiresInSeconds
    );

    res.status(201).json({ token, user });
  });

  router.post('/login', (req, res) => {
    const { email, password } = req.body || {};
    if (!isValidEmail(email) || typeof password !== 'string' || password.length === 0) {
      return res.status(400).json({ error: 'Please provide both a valid email and password.' });
    }

    const row = findUserByEmail.get(email.trim().toLowerCase());
    if (!row || !verifyPassword(password, row.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = {
      id: row.id,
      name: row.name,
      email: row.email,
      bio: row.bio,
      avatarColor: row.avatar_color,
      createdAt: row.created_at,
    };

    const token = signJwt(
      { sub: user.id, email: user.email },
      config.jwtSecret,
      config.jwtExpiresInSeconds
    );

    res.json({ token, user });
  });

  router.get('/me', authenticate, (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}

module.exports = { createAuthRouter };
