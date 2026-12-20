const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('./utils/crypto');

function createDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '',
      avatar_color TEXT NOT NULL DEFAULT '#6366f1',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      excerpt TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Engineering',
      tags_json TEXT NOT NULL DEFAULT '[]',
      published INTEGER NOT NULL DEFAULT 1,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author_id);
    CREATE INDEX IF NOT EXISTS idx_posts_category ON posts(category);
    CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);
  `);

  seedInitialData(db);
  return db;
}

function seedInitialData(db) {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, bio, avatar_color)
    VALUES (?, ?, ?, ?, ?)
  `);

  const author1 = insertUser.run(
    'Vikash S',
    'author@inkflow.blog',
    hashPassword('Author@123'),
    'Computer Science Engineering student writing about full-stack web architecture and clean UI design.',
    '#6366f1'
  );
  const author2 = insertUser.run(
    'Ananya Dev',
    'reader@inkflow.blog',
    hashPassword('Reader@123'),
    'Frontend engineer and developer advocate exploring modern JavaScript and accessibility.',
    '#ec4899'
  );

  const id1 = Number(author1.lastInsertRowid);
  const id2 = Number(author2.lastInsertRowid);

  const insertPost = db.prepare(`
    INSERT INTO posts (title, slug, excerpt, content, category, tags_json, published, author_id)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?)
  `);

  const p1 = insertPost.run(
    'Designing Clean RESTful APIs with Node.js and Express',
    'designing-clean-restful-apis-nodejs-express',
    'Practical principles for resource modeling, status codes, validation, and authentication middleware in Express.',
    `Building maintainable RESTful APIs starts with clear resource boundaries and predictable HTTP semantics.\n\nFirst, keep routes focused on nouns rather than verbs—such as /api/posts and /api/posts/:id/comments—so clients immediately understand how to create, read, update, and delete resources.\n\nSecond, validate request payloads early before touching your database. Returning descriptive 400 Bad Request errors saves hours of debugging on the frontend.\n\nFinally, separate authentication from authorization: verify the user's JWT in middleware, then enforce ownership checks (for example, allowing only the original author to edit or delete a post) directly inside the route handler.`,
    'Engineering',
    JSON.stringify(['Node.js', 'REST API', 'Backend']),
    id1
  );

  const p2 = insertPost.run(
    'Building Interactive Comment Sections That Feel Instant',
    'building-interactive-comment-sections',
    'How optimistic UI feedback, inline editing, and thoughtful authorization rules elevate user discussions.',
    `A great blog platform lives or dies by the conversations happening beneath each article.\n\nWhen designing a comment system, focus on three details:\n1. Clear ownership controls: users should be able to edit or delete their own comments, while article authors should also be able to moderate comments on their posts.\n2. Safe rendering: always escape HTML entities when rendering user-generated content to prevent XSS vulnerabilities.\n3. Frictionless flow: keep the comment composer accessible right inside the article view so authenticated readers can join the discussion without navigating away.`,
    'Design',
    JSON.stringify(['UI/UX', 'JavaScript', 'Security']),
    id2
  );

  const p3 = insertPost.run(
    'Getting Started with Embedded SQLite in Modern Node.js',
    'getting-started-embedded-sqlite-nodejs',
    'Why Node.js built-in SQLite support makes full-stack prototyping fast, reliable, and zero-dependency.',
    `Modern Node.js ships with a built-in node:sqlite module that lets you persist relational data using standard SQL without configuring an external database daemon.\n\nWith foreign keys enabled (PRAGMA foreign_keys = ON;), deleting a blog post automatically cascades and cleans up its associated comments.\n\nPair relational tables with clean JSON formatting in your API layer, and you have a production-grade foundation that runs everywhere.`,
    'Tutorials',
    JSON.stringify(['SQLite', 'Database', 'Full-Stack']),
    id1
  );

  const insertComment = db.prepare(`
    INSERT INTO comments (post_id, author_id, content)
    VALUES (?, ?, ?)
  `);

  insertComment.run(
    Number(p1.lastInsertRowid),
    id2,
    'Great breakdown! Separating authentication from ownership authorization keeps route handlers super readable.'
  );
  insertComment.run(
    Number(p1.lastInsertRowid),
    id1,
    'Thanks Ananya! Feel free to test creating and editing posts right from the dashboard.'
  );
  insertComment.run(
    Number(p2.lastInsertRowid),
    id1,
    'Escaping user comments before rendering is such an essential detail. Loved this write-up.'
  );
}

module.exports = { createDatabase };
