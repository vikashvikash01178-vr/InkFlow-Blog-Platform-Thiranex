(function (global) {
  const TOKEN_KEY = 'inkflow_token';

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function setToken(token) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }

  async function request(url, options = {}) {
    const token = getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  const api = {
    getToken,
    setToken,
    register: (payload) =>
      request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
    login: (payload) =>
      request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
    me: () => request('/api/auth/me'),

    getPosts: (params = {}) => {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') qs.set(k, v);
      });
      const q = qs.toString();
      return request(`/api/posts${q ? `?${q}` : ''}`);
    },
    getPost: (id) => request(`/api/posts/${id}`),
    createPost: (payload) =>
      request('/api/posts', { method: 'POST', body: JSON.stringify(payload) }),
    updatePost: (id, payload) =>
      request(`/api/posts/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    deletePost: (id) => request(`/api/posts/${id}`, { method: 'DELETE' }),

    addComment: (postId, content) =>
      request(`/api/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      }),
    updateComment: (commentId, content) =>
      request(`/api/comments/${commentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ content }),
      }),
    deleteComment: (commentId) =>
      request(`/api/comments/${commentId}`, { method: 'DELETE' }),
  };

  global.InkFlowAPI = api;
})(window);
