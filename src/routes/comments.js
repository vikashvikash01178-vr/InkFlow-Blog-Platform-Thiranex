const express = require('express');
const { validateCommentInput } = require('../utils/validate');

function formatComment(row) {
  return {
    id: row.id,
    postId: row.post_id,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    author: {
      id: row.author_id,
      name: row.author_name,
      avatarColor: row.author_avatar_color,
    },
  };
}

const COMMENT_SELECT_SQL = `
  SELECT
    c.*,
    u.name AS author_name,
    u.avatar_color AS author_avatar_color
  FROM comments c
  JOIN users u ON u.id = c.author_id
`;

function createCommentsRouter(db, { authenticate }) {
  const router = express.Router();

  const selectPostById = db.prepare('SELECT id, author_id, published FROM posts WHERE id = ?');
  const selectCommentById = db.prepare(`${COMMENT_SELECT_SQL} WHERE c.id = ?`);

  router.get('/posts/:postId/comments', (req, res) => {
    const postId = Number(req.params.postId);
    if (!Number.isInteger(postId)) {
      return res.status(400).json({ error: 'Invalid post ID.' });
    }

    const post = selectPostById.get(postId);
    if (!post) {
      return res.status(404).json({ error: 'Blog post not found.' });
    }

    const rows = db
      .prepare(`${COMMENT_SELECT_SQL} WHERE c.post_id = ? ORDER BY c.id ASC`)
      .all(postId);
    res.json({ comments: rows.map(formatComment) });
  });

  router.post('/posts/:postId/comments', authenticate, (req, res) => {
    const postId = Number(req.params.postId);
    if (!Number.isInteger(postId)) {
      return res.status(400).json({ error: 'Invalid post ID.' });
    }

    const post = selectPostById.get(postId);
    if (!post) {
      return res.status(404).json({ error: 'Blog post not found.' });
    }
    if (!post.published && post.author_id !== req.user.id) {
      return res.status(403).json({ error: 'Cannot comment on a private draft.' });
    }

    const errors = validateCommentInput(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0], errors });
    }

    const result = db
      .prepare('INSERT INTO comments (post_id, author_id, content) VALUES (?, ?, ?)')
      .run(postId, req.user.id, req.body.content.trim());

    const created = selectCommentById.get(Number(result.lastInsertRowid));
    res.status(201).json({ comment: formatComment(created) });
  });

  router.patch('/comments/:id', authenticate, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid comment ID.' });
    }

    const existing = selectCommentById.get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Comment not found.' });
    }

    if (existing.author_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: you can only edit your own comments.' });
    }

    const errors = validateCommentInput(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors[0], errors });
    }

    db.prepare(
      "UPDATE comments SET content = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(req.body.content.trim(), id);

    const updated = selectCommentById.get(id);
    res.json({ comment: formatComment(updated) });
  });

  router.delete('/comments/:id', authenticate, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid comment ID.' });
    }

    const existing = selectCommentById.get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Comment not found.' });
    }

    const post = selectPostById.get(existing.post_id);
    const isCommentAuthor = existing.author_id === req.user.id;
    const isPostAuthor = post && post.author_id === req.user.id;

    if (!isCommentAuthor && !isPostAuthor) {
      return res.status(403).json({
        error: 'Forbidden: only the comment author or post author can delete this comment.',
      });
    }

    db.prepare('DELETE FROM comments WHERE id = ?').run(id);
    res.json({ deleted: true, id });
  });

  return router;
}

module.exports = { createCommentsRouter };
