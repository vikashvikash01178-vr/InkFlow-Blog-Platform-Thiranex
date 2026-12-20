const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server');

let instance;
let baseUrl;

async function apiFetch(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe('InkFlow Blog Platform REST API & SQLite Integration', () => {
  before(async () => {
    instance = createApp({ dbPath: ':memory:', port: 0, jwtSecret: 'test-blog-secret' });
    await new Promise((resolve) => {
      instance.server.listen(0, '127.0.0.1', () => {
        const addr = instance.server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(() => {
    instance.close();
  });

  let userAToken;
  let userBToken;
  let createdPostId;
  let draftPostId;
  let commentByBId;

  it('serves seeded blog posts publicly and rejects unauthenticated writes', async () => {
    const feed = await apiFetch('/api/posts');
    assert.equal(feed.status, 200);
    assert.ok(feed.data.posts.length >= 3);

    const unauthPost = await apiFetch('/api/posts', {
      method: 'POST',
      body: { title: 'Blocked', content: 'Should not succeed without auth.' },
    });
    assert.equal(unauthPost.status, 401);
  });

  it('registers users, prevents duplicate emails, and verifies login & /api/auth/me', async () => {
    const regA = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: { name: 'Writer One', email: 'writer1@test.dev', password: 'Password123' },
    });
    assert.equal(regA.status, 201);
    assert.ok(regA.data.token);
    userAToken = regA.data.token;

    const dup = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: { name: 'Writer One Dup', email: 'writer1@test.dev', password: 'Password123' },
    });
    assert.equal(dup.status, 409);

    const regB = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: { name: 'Commenter Two', email: 'commenter2@test.dev', password: 'Password123' },
    });
    assert.equal(regB.status, 201);
    userBToken = regB.data.token;

    const loginA = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: 'writer1@test.dev', password: 'Password123' },
    });
    assert.equal(loginA.status, 200);

    const me = await apiFetch('/api/auth/me', { token: userAToken });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, 'writer1@test.dev');
  });

  it('supports full post CRUD, draft privacy, and author-only edit/delete guards', async () => {
    // User A creates a published post
    const createRes = await apiFetch('/api/posts', {
      method: 'POST',
      token: userAToken,
      body: {
        title: 'REST API Design Patterns',
        category: 'Engineering',
        tags: ['REST', 'Express'],
        content: 'Detailed article content covering clean REST API architecture and SQLite persistence.',
        published: true,
      },
    });
    assert.equal(createRes.status, 201);
    createdPostId = createRes.data.post.id;
    assert.equal(createRes.data.post.published, true);

    // User A creates a private draft
    const draftRes = await apiFetch('/api/posts', {
      method: 'POST',
      token: userAToken,
      body: {
        title: 'Secret Unpublished Draft',
        category: 'Engineering',
        content: 'Draft content that only Writer One can view before publishing.',
        published: false,
      },
    });
    assert.equal(draftRes.status, 201);
    draftPostId = draftRes.data.post.id;

    // User B cannot view User A's private draft
    const bDraftView = await apiFetch(`/api/posts/${draftPostId}`, { token: userBToken });
    assert.equal(bDraftView.status, 403);

    // User B cannot edit or delete User A's published post
    const bEdit = await apiFetch(`/api/posts/${createdPostId}`, {
      method: 'PATCH',
      token: userBToken,
      body: { title: 'Hijacked Title' },
    });
    assert.equal(bEdit.status, 403);

    const bDelete = await apiFetch(`/api/posts/${createdPostId}`, {
      method: 'DELETE',
      token: userBToken,
    });
    assert.equal(bDelete.status, 403);

    // User A updates own post
    const aEdit = await apiFetch(`/api/posts/${createdPostId}`, {
      method: 'PATCH',
      token: userAToken,
      body: { title: 'REST API Design Patterns (Updated)' },
    });
    assert.equal(aEdit.status, 200);
    assert.equal(aEdit.data.post.title, 'REST API Design Patterns (Updated)');
  });

  it('supports adding, editing, and moderating comments with proper authorization', async () => {
    // User B posts a comment on User A's article
    const addComment = await apiFetch(`/api/posts/${createdPostId}/comments`, {
      method: 'POST',
      token: userBToken,
      body: { content: 'Very helpful guide on Express REST routes!' },
    });
    assert.equal(addComment.status, 201);
    commentByBId = addComment.data.comment.id;

    // User A cannot edit User B's comment
    const aEditBComment = await apiFetch(`/api/comments/${commentByBId}`, {
      method: 'PATCH',
      token: userAToken,
      body: { content: 'Edited by post owner' },
    });
    assert.equal(aEditBComment.status, 403);

    // User B can edit their own comment
    const bEditOwn = await apiFetch(`/api/comments/${commentByBId}`, {
      method: 'PATCH',
      token: userBToken,
      body: { content: 'Very helpful guide on Express REST routes! (Edited)' },
    });
    assert.equal(bEditOwn.status, 200);
    assert.equal(bEditOwn.data.comment.content, 'Very helpful guide on Express REST routes! (Edited)');

    // Post owner (User A) can moderate/delete a comment on their own post
    const aModerateDelete = await apiFetch(`/api/comments/${commentByBId}`, {
      method: 'DELETE',
      token: userAToken,
    });
    assert.equal(aModerateDelete.status, 200);
    assert.equal(aModerateDelete.data.deleted, true);

    // Clean up User A's posts
    const delPub = await apiFetch(`/api/posts/${createdPostId}`, {
      method: 'DELETE',
      token: userAToken,
    });
    assert.equal(delPub.status, 200);

    const delDraft = await apiFetch(`/api/posts/${draftPostId}`, {
      method: 'DELETE',
      token: userAToken,
    });
    assert.equal(delDraft.status, 200);
  });
});
