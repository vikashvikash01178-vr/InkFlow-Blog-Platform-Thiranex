const http = require('node:http');
const path = require('node:path');
const express = require('express');
const { getConfig } = require('./src/config');
const { createDatabase } = require('./src/db');
const { createAuthMiddleware } = require('./src/middleware/auth');
const { createAuthRouter } = require('./src/routes/auth');
const { createPostsRouter } = require('./src/routes/posts');
const { createCommentsRouter } = require('./src/routes/comments');

function createApp(overrides = {}) {
  const config = getConfig(overrides);
  const db = createDatabase(config.dbPath);
  const app = express();
  const server = http.createServer(app);
  const authMiddleware = createAuthMiddleware(db, config);

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', createAuthRouter(db, config, authMiddleware));
  app.use('/api/posts', createPostsRouter(db, authMiddleware));
  app.use('/api', createCommentsRouter(db, authMiddleware));

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const publicDir = path.join(__dirname, 'public');
  app.use(express.static(publicDir));

  app.use((req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  app.use((err, req, res, _next) => {
    console.error('Unhandled error:', err);
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    res.status(500).json({ error: 'Internal server error.' });
  });

  function close() {
    server.close();
    db.close();
  }

  return { app, server, db, config, close };
}

if (require.main === module) {
  const { server, config } = createApp();
  server.listen(config.port, () => {
    console.log(`InkFlow Blog Platform running at http://localhost:${config.port}`);
  });
}

module.exports = { createApp };
