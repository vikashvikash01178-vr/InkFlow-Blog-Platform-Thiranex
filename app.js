(function () {
  const api = window.InkFlowAPI;

  const state = {
    user: null,
    navScope: 'all', // 'all' | 'mine'
    category: 'All',
    q: '',
    posts: [],
    categories: [],
    activePost: null,
    comments: [],
    editingCommentId: null,
    pendingAction: null,
  };

  const els = {
    feedView: document.getElementById('feedView'),
    articleView: document.getElementById('articleView'),
    postsGrid: document.getElementById('postsGrid'),
    categoryPills: document.getElementById('categoryPills'),
    feedPostCount: document.getElementById('feedPostCount'),
    feedScopeLabel: document.getElementById('feedScopeLabel'),

    searchInput: document.getElementById('searchInput'),
    mobileSearchInput: document.getElementById('mobileSearchInput'),
    navMyPostsBtn: document.getElementById('navMyPostsBtn'),
    mobileMyPostsBtn: document.getElementById('mobileMyPostsBtn'),
    mobileLogoutBtn: document.getElementById('mobileLogoutBtn'),
    mobileMenuBtn: document.getElementById('mobileMenuBtn'),
    mobileDrawer: document.getElementById('mobileDrawer'),

    themeToggleBtn: document.getElementById('themeToggleBtn'),
    iconSun: document.getElementById('iconSun'),
    iconMoon: document.getElementById('iconMoon'),

    guestActions: document.getElementById('guestActions'),
    userActions: document.getElementById('userActions'),
    userAvatar: document.getElementById('userAvatar'),
    userNameDisplay: document.getElementById('userNameDisplay'),
    openAuthBtn: document.getElementById('openAuthBtn'),
    logoutBtn: document.getElementById('logoutBtn'),
    writePostBtn: document.getElementById('writePostBtn'),

    backToFeedBtn: document.getElementById('backToFeedBtn'),
    articleOwnerActions: document.getElementById('articleOwnerActions'),
    editArticleBtn: document.getElementById('editArticleBtn'),
    deleteArticleBtn: document.getElementById('deleteArticleBtn'),
    articleBodyCard: document.getElementById('articleBodyCard'),

    commentsCount: document.getElementById('commentsCount'),
    commentComposerWrap: document.getElementById('commentComposerWrap'),
    commentsList: document.getElementById('commentsList'),

    authModal: document.getElementById('authModal'),
    tabLogin: document.getElementById('tabLogin'),
    tabRegister: document.getElementById('tabRegister'),
    loginForm: document.getElementById('loginForm'),
    registerForm: document.getElementById('registerForm'),
    authError: document.getElementById('authError'),
    demoAuthorBtn: document.getElementById('demoAuthorBtn'),
    demoReaderBtn: document.getElementById('demoReaderBtn'),

    postModal: document.getElementById('postModal'),
    postModalTitle: document.getElementById('postModalTitle'),
    postForm: document.getElementById('postForm'),
    postFormError: document.getElementById('postFormError'),
    postIdInput: document.getElementById('postIdInput'),
    postTitleInput: document.getElementById('postTitleInput'),
    postCategoryInput: document.getElementById('postCategoryInput'),
    postTagsInput: document.getElementById('postTagsInput'),
    postExcerptInput: document.getElementById('postExcerptInput'),
    postContentInput: document.getElementById('postContentInput'),
    postPublishedInput: document.getElementById('postPublishedInput'),
    savePostBtn: document.getElementById('savePostBtn'),

    deletePostModal: document.getElementById('deletePostModal'),
    deletePostTitleText: document.getElementById('deletePostTitleText'),
    confirmDeletePostBtn: document.getElementById('confirmDeletePostBtn'),

    toastStack: document.getElementById('toastStack'),
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initials(name) {
    return String(name || '?')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
  }

  function formatDate(iso) {
    if (!iso) return '';
    const parsed = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function showToast(msg, type = 'info') {
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.textContent = msg;
    els.toastStack.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  function openModal(id) {
    document.getElementById(id)?.classList.remove('hidden');
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.add('hidden');
  }

  async function init() {
    initTheme();
    bindEvents();

    if (api.getToken()) {
      try {
        const { user } = await api.me();
        state.user = user;
      } catch {
        api.setToken(null);
      }
    }

    updateAuthUI();
    await loadFeed();
  }

  function initTheme() {
    const saved = localStorage.getItem('inkflow_theme') || 'light';
    applyTheme(saved);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('inkflow_theme', theme);
    els.iconSun.classList.toggle('hidden', theme === 'light');
    els.iconMoon.classList.toggle('hidden', theme === 'dark');
  }

  function updateAuthUI() {
    const u = state.user;
    els.guestActions.classList.toggle('hidden', Boolean(u));
    els.userActions.classList.toggle('hidden', !u);
    els.navMyPostsBtn.classList.toggle('hidden', !u);
    els.mobileMyPostsBtn.classList.toggle('hidden', !u);
    els.mobileLogoutBtn.classList.toggle('hidden', !u);

    if (u) {
      els.userAvatar.textContent = initials(u.name);
      els.userAvatar.style.backgroundColor = u.avatarColor || '#4f46e5';
      els.userNameDisplay.textContent = u.name;
    } else if (state.navScope === 'mine') {
      state.navScope = 'all';
    }
  }

  // ==================== FEED ====================
  async function loadFeed() {
    const { posts, categories } = await api.getPosts({
      category: state.category === 'All' ? '' : state.category,
      q: state.q,
      mine: state.navScope === 'mine' ? 'true' : '',
    });

    state.posts = posts;
    state.categories = ['All', ...categories];
    renderFeed();
  }

  function renderFeed() {
    els.feedPostCount.textContent = state.posts.filter((p) => p.published).length;
    els.feedScopeLabel.textContent =
      state.navScope === 'mine' ? 'Showing your posts & drafts' : 'Showing all published posts';

    els.categoryPills.innerHTML = state.categories
      .map(
        (cat) =>
          `<button type="button" class="cat-pill ${cat === state.category ? 'active' : ''}" data-category="${escapeHtml(
            cat
          )}">${escapeHtml(cat)}</button>`
      )
      .join('');

    if (state.posts.length === 0) {
      els.postsGrid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">No articles found. Try clearing your filters or write the first post!</div>`;
      return;
    }

    els.postsGrid.innerHTML = state.posts
      .map(
        (p) => `
        <article class="post-card" data-post-id="${p.id}">
          <div class="post-card-top">
            <span class="cat-badge">${escapeHtml(p.category)}</span>
            ${
              !p.published
                ? '<span class="draft-badge">Draft</span>'
                : `<span class="read-time">${p.readingMinutes} min read</span>`
            }
          </div>

          <h2 class="post-title open-post-trigger" data-id="${p.id}">${escapeHtml(p.title)}</h2>
          <p class="post-excerpt">${escapeHtml(p.excerpt)}</p>

          ${
            p.tags && p.tags.length > 0
              ? `<div class="tag-row">${p.tags.map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join('')}</div>`
              : ''
          }

          <div class="post-footer">
            <div class="author-mini">
              <span class="avatar" style="background:${escapeHtml(p.author.avatarColor)}">${escapeHtml(
          initials(p.author.name)
        )}</span>
              <div class="author-mini-meta">
                <span class="author-mini-name">${escapeHtml(p.author.name)}</span>
                <span class="post-date">${escapeHtml(formatDate(p.createdAt))}</span>
              </div>
            </div>
            <button type="button" class="comment-count-btn open-post-trigger" data-id="${p.id}" aria-label="Read post and view comments">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
              </svg>
              <span>${p.commentCount}</span>
            </button>
          </div>
        </article>
      `
      )
      .join('');
  }

  // ==================== ARTICLE READER & COMMENTS ====================
  async function openPostDetail(postId) {
    try {
      const { post, comments } = await api.getPost(postId);
      state.activePost = post;
      state.comments = comments;
      state.editingCommentId = null;

      els.feedView.classList.add('hidden');
      els.articleView.classList.remove('hidden');
      renderArticle();
      renderComments();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function showFeedView() {
    state.activePost = null;
    els.articleView.classList.add('hidden');
    els.feedView.classList.remove('hidden');
  }

  function renderArticle() {
    const p = state.activePost;
    if (!p) return;

    const isOwner = state.user && state.user.id === p.author.id;
    els.articleOwnerActions.classList.toggle('hidden', !isOwner);

    const paragraphs = p.content
      .split(/\n{2,}/)
      .map((para) => `<p>${escapeHtml(para).replace(/\n/g, '<br />')}</p>`)
      .join('');

    els.articleBodyCard.innerHTML = `
      <div class="article-meta-head">
        <span class="cat-badge">${escapeHtml(p.category)}</span>
        ${!p.published ? '<span class="draft-badge">Private Draft</span>' : ''}
        <span class="read-time">${p.readingMinutes} min read</span>
        <span class="read-time">&middot; ${escapeHtml(formatDate(p.createdAt))}</span>
      </div>

      <h1 class="article-title">${escapeHtml(p.title)}</h1>

      <div class="article-author-bar">
        <span class="avatar" style="width:38px;height:38px;background:${escapeHtml(p.author.avatarColor)}">${escapeHtml(
      initials(p.author.name)
    )}</span>
        <div>
          <div style="font-weight:700;font-size:0.95rem">${escapeHtml(p.author.name)}</div>
          ${p.author.bio ? `<div class="muted" style="font-size:0.82rem">${escapeHtml(p.author.bio)}</div>` : ''}
        </div>
      </div>

      <div class="article-body">${paragraphs}</div>

      ${
        p.tags && p.tags.length > 0
          ? `<div class="tag-row" style="margin-top:24px;margin-bottom:0">${p.tags
              .map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`)
              .join('')}</div>`
          : ''
      }
    `;
  }

  function renderComments() {
    const p = state.activePost;
    els.commentsCount.textContent = state.comments.length;

    if (state.user) {
      els.commentComposerWrap.innerHTML = `
        <form id="commentForm">
          <label for="commentInput">Add a comment as <strong>${escapeHtml(state.user.name)}</strong></label>
          <textarea id="commentInput" rows="3" placeholder="Share your thoughts or ask a question..." required></textarea>
          <div class="comment-form-actions">
            <button type="submit" class="btn btn-primary btn-sm">Post Comment</button>
          </div>
        </form>
      `;
    } else {
      els.commentComposerWrap.innerHTML = `
        <div class="signin-prompt">
          <span class="muted">Sign in to join the conversation and post a comment.</span>
          <button type="button" id="commentSignInBtn" class="btn btn-primary btn-sm">Sign In to Comment</button>
        </div>
      `;
    }

    if (state.comments.length === 0) {
      els.commentsList.innerHTML = `<div class="empty-state" style="padding:28px">No comments yet. Start the discussion above!</div>`;
      return;
    }

    els.commentsList.innerHTML = state.comments
      .map((c) => {
        const isCommentOwner = state.user && state.user.id === c.author.id;
        const isPostOwner = state.user && p && state.user.id === p.author.id;
        const isEditing = state.editingCommentId === c.id;

        return `
          <div class="comment-item" data-comment-id="${c.id}">
            <div class="comment-header">
              <div class="comment-author">
                <span class="avatar" style="width:26px;height:26px;font-size:0.72rem;background:${escapeHtml(
                  c.author.avatarColor
                )}">${escapeHtml(initials(c.author.name))}</span>
                <strong style="font-size:0.88rem">${escapeHtml(c.author.name)}</strong>
                <span class="post-date">${escapeHtml(formatDate(c.createdAt))}</span>
              </div>
              <div class="comment-actions">
                ${
                  isCommentOwner && !isEditing
                    ? `<button type="button" class="comment-link-btn edit-comment-btn" data-id="${c.id}">Edit</button>`
                    : ''
                }
                ${
                  (isCommentOwner || isPostOwner) && !isEditing
                    ? `<button type="button" class="comment-link-btn delete delete-comment-btn" data-id="${c.id}">Delete</button>`
                    : ''
                }
              </div>
            </div>
            ${
              isEditing
                ? `<div class="comment-edit-box">
                     <textarea class="edit-comment-textarea" data-id="${c.id}" rows="3">${escapeHtml(c.content)}</textarea>
                     <div class="comment-edit-actions">
                       <button type="button" class="btn btn-outline btn-sm cancel-edit-comment-btn">Cancel</button>
                       <button type="button" class="btn btn-primary btn-sm save-edit-comment-btn" data-id="${c.id}">Save</button>
                     </div>
                   </div>`
                : `<p class="comment-text">${escapeHtml(c.content)}</p>`
            }
          </div>
        `;
      })
      .join('');
  }

  // ==================== POST EDITOR ====================
  function openPostEditor(post = null) {
    if (!state.user) {
      state.pendingAction = () => openPostEditor(null);
      openModal('authModal');
      showToast('Please sign in to write a blog post.', 'info');
      return;
    }

    els.postFormError.classList.add('hidden');
    if (post) {
      els.postModalTitle.textContent = 'Edit Blog Post';
      els.savePostBtn.textContent = 'Update Post';
      els.postIdInput.value = post.id;
      els.postTitleInput.value = post.title;
      els.postCategoryInput.value = post.category;
      els.postTagsInput.value = (post.tags || []).join(', ');
      els.postExcerptInput.value = post.excerpt || '';
      els.postContentInput.value = post.content;
      els.postPublishedInput.checked = Boolean(post.published);
    } else {
      els.postModalTitle.textContent = 'Write New Blog Post';
      els.savePostBtn.textContent = 'Publish Post';
      els.postForm.reset();
      els.postIdInput.value = '';
      els.postCategoryInput.value = 'Engineering';
      els.postPublishedInput.checked = true;
    }

    openModal('postModal');
    els.postTitleInput.focus();
  }

  // ==================== EVENTS ====================
  function bindEvents() {
    // Theme toggle
    els.themeToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(current === 'light' ? 'dark' : 'light');
    });

    // Mobile drawer
    els.mobileMenuBtn.addEventListener('click', () => {
      const hidden = els.mobileDrawer.classList.toggle('hidden');
      els.mobileMenuBtn.setAttribute('aria-expanded', hidden ? 'false' : 'true');
    });

    // Brand Home Link
    document.getElementById('brandHomeLink').addEventListener('click', async (e) => {
      e.preventDefault();
      state.navScope = 'all';
      showFeedView();
      syncNavTabs();
      await loadFeed();
    });

    // Global delegated clicks
    document.addEventListener('click', async (e) => {
      const closeTarget = e.target.closest('[data-close-modal]');
      if (closeTarget) {
        closeModal(closeTarget.dataset.closeModal);
        return;
      }

      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        const nextScope = navBtn.dataset.nav;
        if (nextScope === 'mine' && !state.user) {
          openModal('authModal');
          return;
        }
        state.navScope = nextScope;
        syncNavTabs();
        showFeedView();
        els.mobileDrawer.classList.add('hidden');
        els.mobileMenuBtn.setAttribute('aria-expanded', 'false');
        await loadFeed();
        return;
      }

      const catBtn = e.target.closest('.cat-pill');
      if (catBtn) {
        state.category = catBtn.dataset.category;
        await loadFeed();
        return;
      }

      const openPostBtn = e.target.closest('.open-post-trigger');
      if (openPostBtn) {
        await openPostDetail(Number(openPostBtn.dataset.id));
      }
    });

    // Search
    let searchTimer = null;
    const onSearch = (val) => {
      state.q = val;
      els.searchInput.value = val;
      els.mobileSearchInput.value = val;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        showFeedView();
        loadFeed();
      }, 200);
    };
    els.searchInput.addEventListener('input', (e) => onSearch(e.target.value));
    els.mobileSearchInput.addEventListener('input', (e) => onSearch(e.target.value));

    // Auth Modal & Forms
    els.openAuthBtn.addEventListener('click', () => openModal('authModal'));

    function switchAuthTab(tab) {
      els.authError.classList.add('hidden');
      const isLogin = tab === 'login';
      els.tabLogin.classList.toggle('active', isLogin);
      els.tabRegister.classList.toggle('active', !isLogin);
      els.tabLogin.setAttribute('aria-selected', isLogin ? 'true' : 'false');
      els.tabRegister.setAttribute('aria-selected', isLogin ? 'false' : 'true');
      els.loginForm.classList.toggle('hidden', !isLogin);
      els.registerForm.classList.toggle('hidden', isLogin);
    }
    els.tabLogin.addEventListener('click', () => switchAuthTab('login'));
    els.tabRegister.addEventListener('click', () => switchAuthTab('register'));

    async function completeAuth(authPromise) {
      els.authError.classList.add('hidden');
      try {
        const { token, user } = await authPromise;
        api.setToken(token);
        state.user = user;
        updateAuthUI();
        closeModal('authModal');
        showToast(`Welcome, ${user.name}!`, 'success');
        if (state.activePost) {
          renderArticle();
          renderComments();
        }
        await loadFeed();
        if (state.pendingAction) {
          const fn = state.pendingAction;
          state.pendingAction = null;
          await fn();
        }
      } catch (err) {
        els.authError.textContent = err.message;
        els.authError.classList.remove('hidden');
      }
    }

    els.loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      completeAuth(
        api.login({
          email: document.getElementById('loginEmail').value,
          password: document.getElementById('loginPassword').value,
        })
      );
    });

    els.registerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      completeAuth(
        api.register({
          name: document.getElementById('regName').value,
          email: document.getElementById('regEmail').value,
          password: document.getElementById('regPassword').value,
          bio: document.getElementById('regBio').value,
        })
      );
    });

    els.demoAuthorBtn.addEventListener('click', () =>
      completeAuth(api.login({ email: 'author@inkflow.blog', password: 'Author@123' }))
    );
    els.demoReaderBtn.addEventListener('click', () =>
      completeAuth(api.login({ email: 'reader@inkflow.blog', password: 'Reader@123' }))
    );

    const doLogout = async () => {
      api.setToken(null);
      state.user = null;
      updateAuthUI();
      syncNavTabs();
      if (state.activePost) {
        if (!state.activePost.published) showFeedView();
        else {
          renderArticle();
          renderComments();
        }
      }
      await loadFeed();
      showToast('Signed out.', 'info');
    };
    els.logoutBtn.addEventListener('click', doLogout);
    els.mobileLogoutBtn.addEventListener('click', doLogout);

    // Post Create / Edit / Delete
    els.writePostBtn.addEventListener('click', () => openPostEditor(null));
    els.backToFeedBtn.addEventListener('click', async () => {
      showFeedView();
      await loadFeed();
    });
    els.editArticleBtn.addEventListener('click', () => {
      if (state.activePost) openPostEditor(state.activePost);
    });
    els.deleteArticleBtn.addEventListener('click', () => {
      if (!state.activePost) return;
      els.deletePostTitleText.textContent = `"${state.activePost.title}"`;
      openModal('deletePostModal');
    });

    els.confirmDeletePostBtn.addEventListener('click', async () => {
      if (!state.activePost) return;
      try {
        await api.deletePost(state.activePost.id);
        closeModal('deletePostModal');
        showToast('Blog post deleted.', 'success');
        showFeedView();
        await loadFeed();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    els.postForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      els.postFormError.classList.add('hidden');
      const id = els.postIdInput.value;
      const tags = els.postTagsInput.value
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const payload = {
        title: els.postTitleInput.value,
        category: els.postCategoryInput.value,
        tags,
        excerpt: els.postExcerptInput.value,
        content: els.postContentInput.value,
        published: els.postPublishedInput.checked,
      };

      try {
        if (id) {
          const { post } = await api.updatePost(id, payload);
          closeModal('postModal');
          showToast('Post updated.', 'success');
          if (state.activePost && state.activePost.id === post.id) {
            state.activePost = post;
            renderArticle();
          }
          await loadFeed();
        } else {
          const { post } = await api.createPost(payload);
          closeModal('postModal');
          showToast('Post created!', 'success');
          await loadFeed();
          await openPostDetail(post.id);
        }
      } catch (err) {
        els.postFormError.textContent = err.message;
        els.postFormError.classList.remove('hidden');
      }
    });

    // Comments interaction
    els.commentComposerWrap.addEventListener('click', (e) => {
      if (e.target.id === 'commentSignInBtn') {
        openModal('authModal');
      }
    });

    els.commentComposerWrap.addEventListener('submit', async (e) => {
      if (e.target.id !== 'commentForm') return;
      e.preventDefault();
      const input = document.getElementById('commentInput');
      const text = input?.value?.trim() || '';
      if (!text || !state.activePost) return;

      try {
        const { comment } = await api.addComment(state.activePost.id, text);
        state.comments.push(comment);
        renderComments();
        showToast('Comment posted!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    els.commentsList.addEventListener('click', async (e) => {
      const editBtn = e.target.closest('.edit-comment-btn');
      if (editBtn) {
        state.editingCommentId = Number(editBtn.dataset.id);
        renderComments();
        return;
      }

      if (e.target.closest('.cancel-edit-comment-btn')) {
        state.editingCommentId = null;
        renderComments();
        return;
      }

      const saveBtn = e.target.closest('.save-edit-comment-btn');
      if (saveBtn) {
        const commentId = Number(saveBtn.dataset.id);
        const ta = els.commentsList.querySelector(`.edit-comment-textarea[data-id="${commentId}"]`);
        const newContent = ta?.value?.trim() || '';
        if (!newContent) {
          showToast('Comment cannot be empty.', 'error');
          return;
        }
        try {
          const { comment } = await api.updateComment(commentId, newContent);
          state.comments = state.comments.map((c) => (c.id === commentId ? comment : c));
          state.editingCommentId = null;
          renderComments();
          showToast('Comment updated.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
        return;
      }

      const delBtn = e.target.closest('.delete-comment-btn');
      if (delBtn) {
        const commentId = Number(delBtn.dataset.id);
        try {
          await api.deleteComment(commentId);
          state.comments = state.comments.filter((c) => c.id !== commentId);
          renderComments();
          showToast('Comment deleted.', 'info');
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  }

  function syncNavTabs() {
    document.querySelectorAll('.nav-tab[data-nav]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.nav === state.navScope);
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
