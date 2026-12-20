# InkFlow — Blog Platform with Comments

A full-stack blogging and discussion web application built with **Node.js**, **Express**, native **SQLite** (`node:sqlite`), and **HTML5/CSS3/JavaScript**.

## Key Features

- **User Registration, Login & Authentication**
  - Password hashing with `crypto.scryptSync` + per-user random salt and constant-time comparison (`crypto.timingSafeEqual`).
  - Signed HS256 JWT sessions and authentication middleware (`authenticate` / `optionalAuth`).
- **Blog Post Management (CRUD)**
  - Create, read, update, and delete blog posts with category filtering, tags, search, reading-time estimation, and published/private draft visibility.
  - Strict author-only authorization (`403 Forbidden`) for editing or deleting posts and viewing private drafts.
- **Interactive Comment Section**
  - Authenticated users can comment on articles, edit their own comments inline, and delete comments.
  - Post authors can moderate/remove comments on their own articles; deleting a post cascades to its comments.
- **Responsive Editorial UI**
  - Light/Dark mode toggle, responsive grid & reader layouts, mobile navigation drawer, and accessible modals.

## Tech Stack

- **Backend**: Node.js (`>=22.13`), Express 5, `node:sqlite`
- **Frontend**: Vanilla HTML5, CSS3, ES6+ JavaScript
- **Testing**: Node.js built-in test runner (`node --test`)

## RESTful API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new user account |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive JWT |
| `GET` | `/api/auth/me` | Bearer JWT | Get current authenticated profile |
| `GET` | `/api/posts` | Optional | List published posts (supports `?category=`, `?q=`, `?mine=true`) |
| `GET` | `/api/posts/:id` | Optional | Fetch single post and its comments |
| `POST` | `/api/posts` | Bearer JWT | Create a new blog post or draft |
| `PATCH` | `/api/posts/:id` | Author | Update post title, content, tags, or publish state |
| `DELETE` | `/api/posts/:id` | Author | Delete post and cascade its comments |
| `GET` | `/api/posts/:postId/comments` | Public | List comments for a post |
| `POST` | `/api/posts/:postId/comments` | Bearer JWT | Add a comment to a post |
| `PATCH` | `/api/comments/:id` | Comment Author | Edit an existing comment |
| `DELETE` | `/api/comments/:id` | Comment or Post Author | Delete a comment |

## Run Locally

```bash
npm install
npm start
```

Open <http://localhost:5000> in your browser.

### Demo Accounts (Seeded on First Run)
- **Author**: `author@inkflow.blog` / `Author@123`
- **Reader**: `reader@inkflow.blog` / `Reader@123`

## Run Automated Tests

```bash
npm test
```

## Security & Git Hygiene

- `.gitignore` excludes `node_modules/`, `data/`, `.env`, and local SQLite database files.
- Set a strong `JWT_SECRET` environment variable in production (see `.env.example`).
