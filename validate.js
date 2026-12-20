const VALID_CATEGORIES = [
  'Engineering',
  'Design',
  'Tutorials',
  'Career',
  'Lifestyle',
];

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validateRegistration({ name, email, password }) {
  const errors = [];
  if (!name || typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
    errors.push('Name must be between 2 and 60 characters.');
  }
  if (!isValidEmail(email)) {
    errors.push('Please enter a valid email address.');
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    errors.push('Password must be at least 6 characters long.');
  }
  return errors;
}

function validatePostInput(data, { partial = false } = {}) {
  const errors = [];

  if (!partial || data.title !== undefined) {
    if (typeof data.title !== 'string' || data.title.trim().length < 3 || data.title.trim().length > 160) {
      errors.push('Post title must be between 3 and 160 characters.');
    }
  }

  if (!partial || data.content !== undefined) {
    if (typeof data.content !== 'string' || data.content.trim().length < 10 || data.content.length > 20000) {
      errors.push('Post content must be between 10 and 20,000 characters.');
    }
  }

  if (data.category !== undefined) {
    if (typeof data.category !== 'string' || data.category.trim().length < 2 || data.category.trim().length > 40) {
      errors.push('Category must be between 2 and 40 characters.');
    }
  }

  if (data.excerpt !== undefined && data.excerpt !== null) {
    if (typeof data.excerpt !== 'string' || data.excerpt.length > 320) {
      errors.push('Excerpt must be 320 characters or fewer.');
    }
  }

  if (data.tags !== undefined && data.tags !== null) {
    if (!Array.isArray(data.tags) || data.tags.some((t) => typeof t !== 'string' || t.length > 24)) {
      errors.push('Tags must be an array of short strings (max 24 chars each).');
    }
  }

  return errors;
}

function validateCommentInput(data) {
  const errors = [];
  if (!data || typeof data.content !== 'string' || data.content.trim().length < 1 || data.content.length > 2000) {
    errors.push('Comment must be between 1 and 2,000 characters.');
  }
  return errors;
}

module.exports = {
  VALID_CATEGORIES,
  isValidEmail,
  validateRegistration,
  validatePostInput,
  validateCommentInput,
};
