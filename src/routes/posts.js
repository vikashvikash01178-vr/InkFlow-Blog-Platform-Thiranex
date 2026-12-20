const express = require('express');
const { validatePostInput } = require('../utils/validate');

function toSlug(title) {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 75);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'post'}-${suffix}`;
}

function estimateReadingMinutes(content) {
  const words = String(content || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

function formatPost(row) {
  let tags = [];
  try {
    tags = JSON.parse(row.tags_json || '[]');
  } catch {
    tags = [];
  }

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    content: row.content,
    category: row.category,
    tags,
    published: Boolean(row.published),
    readingMinutes: estimateReadingMinutes(row.content),
    commentCount: Number(row.comment_count || 0),
    author: {
      id: row.author_id,
      name: row.author_name,
      bio: row.author_bio || '',
      avatarColor: row.author_avatar_color || '#6366f1',
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const POST_SELECT_SQL = `
  SELECT
    p.*,
    u.name AS author_name,
    u.bio AS author_bio,
    u.avatar_color AS author_avatar_color,
    (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
  FROM posts p
  JOIN users u ON u.id = p.author_id
`;

function createPostsRouter(db, { authenticate, optionalAuth }) {
  const router = express.Router();
  const selectOnePost = db.prepare(`${POST_SELECT_SQL} WHERE p.id = ?`);

  router.get('/', optionalAuth, (req, res) => {
    const { category, q, mine } = req.query;
    const conditions = [];
    const params = [];

    if (mine === 'true' && req.user) {
      conditions.push('p.author_id = ?');
      params.push(req.user.id);
    } else if (req.user) {
      conditions.push('(p.published = 1 OR p.author_id = ?)');
      params.push(req.user.id);
    } else {
      conditions.push('p.published = 1');
    }

    if (category && typeof category === 'string' && category !== 'All') {
      conditions.push('p.category = ?');
      params.push(category.trim());
    }

    if (q && typeof q === 'string' && q.trim().length > 0) {
      const term = `%${q.trim()}%`;
      conditions.push('(p.title LIKE ? OR p.excerpt LIKE ? OR p.content LIKE ? OR p.tags_json LIKE ?)');
      params.push(term, term, term, term);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db
      .prepare(`${POST_SELECT_SQL} ${where} ORDER BY p.id DESC`)
      .all(...params);

    const catRows = db
      .prepare('SELECT DISTINCT category FROM posts WHERE published = 1 ORDER BY category ASC')
      .all();

    res.json({
      posts: rows.map(formatPost),
      categories: catRows.map((c) => c.category),
    });
  });

  router.get('/:id', optionalAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid post ID.' });
    }

    const row = selectOnePost.get(id);
    if (!row) {
      return res.status(404).json({ error: 'Blog post not found.' });
    }

    if (!row.published && (!req.user || req.user.id !== row.author_id)) {
      return res.status(403).json({ error: 'This draft post is private.' });
    }

    const comments = db
      .prepare(
        `SELECT
           c.id,
           c.post_id AS postId,
           c.content,
           c.created_at AS createdAt,
           c.updated_at AS updatedAt,
           u.id AS authorId,
           u.name AS authorName,
           u.avatar_color AS authorAvatarColor
         FROM comments c
         JOIN users u ON u.id = c.author_id
         WHERE c.post_id = ?
         ORDER BY c.id ASC`
      )
      .all(id)
      .map((c) => ({
        id: c.id,
        postId: c.postId,
        content: c.content,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        author: {
          id: c.authorId,
          name: c.authorName,
          avatarColor: c.authorAvatarColor,
        },
      }));

    res.json({ post: formatPost(row), comments });
  });

  router.post('/', authenticate, (req, res) => {
    const body = req.body || {};
    const errors = validatePostInput(body, { partial: false });
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0], errors });
    }

    const cleanContent = body.content.trim();
    const cleanExcerpt =
      body.excerpt && body.excerpt.trim().length > 0
        ? body.excerpt.trim()
        : `${cleanContent.replace(/\s+/g, ' ').slice(0, 155)}${cleanContent.length > 155 ? '...' : ''}`;

    const cleanTags = Array.isArray(body.tags)
      ? body.tags.map((t) => t.trim()).filter(Boolean).slice(0, 6)
      : [];

    const publishedFlag = body.published === false ? 0 : 1;

    const result = db
      .prepare(
        `INSERT INTO posts (title, slug, excerpt, content, category, tags_json, published, author_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        body.title.trim(),
        toSlug(body.title),
        cleanExcerpt,
        cleanContent,
        (body.category || 'Engineering').trim(),
        JSON.stringify(cleanTags),
        publishedFlag,
        req.user.id
      );

    const created = selectOnePost.get(Number(result.lastInsertRowid));
    res.status(201).json({ post: formatPost(created) });
  });

  function handleUpdate(req, res) {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid post ID.' });
    }

    const existing = selectOnePost.get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Blog post not found.' });
    }

    if (existing.author_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: only the post author can edit this post.' });
    }

    const body = req.body || {};
    const errors = validatePostInput(body, { partial: true });
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0], errors });
    }

    const nextTitle = body.title !== undefined ? body.title.trim() : existing.title;
    const nextContent = body.content !== undefined ? body.content.trim() : existing.content;
    const nextExcerpt =
      body.excerpt !== undefined
        ? body.excerpt.trim() || `${nextContent.replace(/\s+/g, ' ').slice(0, 155)}...`
        : existing.excerpt;
    const nextCategory = body.category !== undefined ? body.category.trim() : existing.category;
    const nextTagsJson =
      body.tags !== undefined
        ? JSON.stringify(
            Array.isArray(body.tags)
              ? body.tags.map((t) => t.trim()).filter(Boolean).slice(0, 6)
              : []
          )
        : existing.tags_json;
    const nextPublished =
      body.published !== undefined ? (body.published ? 1 : 0) : existing.published;

    db.prepare(
      `UPDATE posts
       SET title = ?, excerpt = ?, content = ?, category = ?, tags_json = ?, published = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(nextTitle, nextExcerpt, nextContent, nextCategory, nextTagsJson, nextPublished, id);

    const updated = selectOnePost.get(id);
    res.json({ post: formatPost(updated) });
  }

  router.patch('/:id', authenticate, handleUpdate);
  router.put('/:id', authenticate, handleUpdate);

  router.delete('/:id', authenticate, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid post ID.' });
    }

    const existing = selectOnePost.get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Blog post not found.' });
    }

    if (existing.author_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: only the post author can delete this post.' });
    }

    db.prepare('DELETE FROM posts WHERE id = ?').run(id);
    res.json({ deleted: true, id });
  });

  return router;
}

module.exports = { createPostsRouter };
