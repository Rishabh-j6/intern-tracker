# Intern Tracker

A small full-stack MERN app that helps students keep track of internship applications: where they applied, what stage each application is at, and how many are in each stage.

**Problem it solves:** when you apply to many internships, it is easy to lose track of which companies you applied to, who replied, and what to follow up on. Spreadsheets get messy; this gives each student a private, searchable tracker with a status summary.

## Features

- **Register and log in.** Passwords are hashed; sessions use a JWT.
- **Add an application:** company, role, location, applied date, job link, notes, and status.
- **Update status quickly** from a dropdown in the list (Wishlist, Applied, Interview, Offer, Rejected), or edit all fields.
- **Delete** an application (with a confirmation).
- **Filter and search:** by status (dropdown or by clicking a summary card) and by company name.
- **Summary dashboard:** total applications and a count per status.
- **Private data:** each user only ever sees and changes their own applications.

### User workflow

`Register / log in -> Add application -> Change status as things progress -> Filter / search -> Check the summary counts`

## Technologies used

| Layer | Tech |
|---|---|
| Database | MongoDB with Mongoose (v9) |
| Backend | Node.js, Express 5, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv` |
| Frontend | React 19, Vite, plain CSS (no UI library) |
| Testing | Jest, Supertest, `mongodb-memory-server` |

## Application architecture

```
Browser (React + Vite)
   |  fetch("/api/...") with  Authorization: Bearer <token>
   v
Express app  ->  route  ->  requireAuth middleware  ->  controller  ->  Mongoose model  ->  MongoDB
                                                           |
                                          errorHandler turns any error into a JSON response
```

### Folder structure

```
intern-tracker/
├── server/
│   ├── src/
│   │   ├── index.js              starts the server (loads .env, connects to MongoDB, listens)
│   │   ├── app.js                builds the Express app (middleware + routes)
│   │   ├── config/db.js          MongoDB connection
│   │   ├── models/               User.js, Application.js (schemas and validation rules)
│   │   ├── routes/               authRoutes.js, applicationRoutes.js (URL -> controller)
│   │   ├── controllers/          authController.js, applicationController.js (the logic)
│   │   └── middleware/           auth.js (JWT check), errorHandler.js
│   └── tests/api.test.js         22 automated API tests
├── client/
│   └── src/
│       ├── main.jsx, App.jsx     entry point; shows AuthPage or Dashboard
│       ├── api.js                every backend call lives here
│       ├── context/AuthContext.jsx   login state (token + user), saved in localStorage
│       ├── pages/                AuthPage.jsx, Dashboard.jsx
│       └── components/           Summary.jsx, ApplicationForm.jsx, ApplicationList.jsx
└── docs/screenshots/
```

### API endpoints

All `/api/applications` routes require the header `Authorization: Bearer <token>`.

| Method | URL | Purpose | Success | Common errors |
|---|---|---|---|---|
| POST | `/api/auth/register` | Create account | 201 `{ token, user }` | 400 invalid input, 409 email taken |
| POST | `/api/auth/login` | Log in | 200 `{ token, user }` | 400 bad input, 401 wrong credentials |
| GET | `/api/applications?status=&search=` | List own applications | 200 array | 400 bad status, 401 |
| GET | `/api/applications/summary` | Counts per status | 200 `{ total, byStatus }` | 401 |
| POST | `/api/applications` | Create | 201 application | 400 validation, 401 |
| PUT | `/api/applications/:id` | Update any fields (incl. status) | 200 application | 400, 401, 404 |
| DELETE | `/api/applications/:id` | Delete | 200 message | 400, 401, 404 |
| GET | `/api/health` | Health check | 200 `{ status: "ok" }` | |

### Data model

- **User:** `name`, `email` (unique, lowercase), `passwordHash`, timestamps.
- **Application:** `user` (reference to the owner), `company`, `role`, `status` (one of Wishlist / Applied / Interview / Offer / Rejected), `location`, `appliedDate`, `link`, `notes`, timestamps.

## Setup and installation

**Prerequisites:** Node.js 22 LTS (what this was built and tested on) and a MongoDB database, either [MongoDB Community](https://www.mongodb.com/try/download/community) running locally or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster.

```bash
git clone <your-repo-url>
cd intern-tracker

# 1. Backend
cd server
npm install
cp .env.example .env        # Windows: copy .env.example .env
# open .env and set MONGODB_URI and JWT_SECRET

# 2. Frontend (in a second terminal)
cd client
npm install
```

`server/.env` values:

| Variable | Meaning |
|---|---|
| `PORT` | Port for the API (default 5000) |
| `MONGODB_URI` | MongoDB connection string, e.g. `mongodb://127.0.0.1:27017/intern-tracker` |
| `JWT_SECRET` | Long random string used to sign tokens |
| `CLIENT_URL` | Frontend origin allowed by CORS, e.g. `http://localhost:5173` |

## Running the application

Use two terminals:

```bash
# Terminal 1 - API on http://localhost:5000
cd server
npm run dev

# Terminal 2 - React app on http://localhost:5173
cd client
npm run dev
```

Open http://localhost:5173, create an account, and add your first application. In development, Vite forwards `/api` requests to the Express server, so no extra configuration is needed.

## Testing

### Automated backend tests

```bash
cd server
npm test
```

The 22 tests use Jest and Supertest against a throwaway in-memory MongoDB, so your real data is never touched. (The first run downloads a MongoDB binary, which can take a few minutes.) To use a MongoDB you already have running instead, point the tests at a **dedicated test database**; the tests empty its `users` and `applications` collections:

```bash
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/intern-tracker-test npm test      # macOS / Linux
set TEST_MONGODB_URI=mongodb://127.0.0.1:27017/intern-tracker-test && npm test   # Windows cmd
```

What they cover:

- **Auth:** register, password stored as a hash, duplicate email (409), short password / bad email (400), login success, wrong password / unknown email (401), NoSQL-injection attempt (400).
- **Applications:** all routes need a valid token (401); create with defaults; validation errors (missing company, bad status, bad link, bad date); owner cannot be forged; users only see their own data; filter by status and search by company; special characters in search don't break; update status and confirm it is saved in the database; bad id (400) and unknown id (404); one user cannot update or delete another user's data; delete; summary counts including zeros.
- **Error handling:** unknown route (404), malformed JSON (400), request with no body (400, not 500).

### Manual UI checklist

1. Register a new account, so the dashboard shows an empty-state message.
2. Add an application; it appears in the list and the summary total becomes 1.
3. Add one with only spaces as the company name; the form shows the server's validation error.
4. Change a status from the dropdown; the summary counts update immediately.
5. Refresh the page; you stay logged in and the data is still there.
6. Click a summary card, use the status dropdown, and type in the search box; the list filters each time.
7. Edit an application and save; Delete one and confirm.
8. Log out, try a wrong password (error shown), then log in correctly.
9. Stop the backend and reload; the app shows "Cannot reach the server".

### Development notes (bugs found and fixed)

- Running the tests showed a Mongoose deprecation warning for the `new: true` option on updates. Fixed by switching to `returnDocument: 'after'`.
- In the first screenshots the "Applied" date wrapped onto two lines. Fixed with `white-space: nowrap` on that column.

## Screenshots

| Login | Dashboard | Editing an application |
|---|---|---|
| ![Login](docs/screenshots/01-login.png) | ![Dashboard](docs/screenshots/02-dashboard.png) | ![Edit form](docs/screenshots/03-edit-form.png) |

## Known limitations

- The JWT is kept in `localStorage`, which is simple but readable by any script on the page (an XSS risk). A production app would use an httpOnly cookie.
- Tokens last 7 days and cannot be revoked on logout; there are no refresh tokens.
- No rate limiting on login/register, no email verification, and no password reset.
- The list is not paginated; it returns all of a user's applications.
- Search only matches company names and is not backed by an index (fine at this scale).
- The allowed statuses are defined twice (server model and `client/src/api.js`) and must be kept in sync by hand.
- Automated tests cover the backend only; the React UI is verified with the manual checklist above.
- CORS allows any origin unless `CLIENT_URL` is set.
- Not deployed; runs locally.

## AI development experience

> **TODO before submitting:** this section must describe what *I actually did*. Replace every placeholder below with real details, and delete any block you didn't use. Keep 3 to 5 activities.

### Tools used

- **Code0 (VS Code extension):** used for the activities listed below.
- **Claude (chat):** used to draft the initial project scaffold and tests. I then read, ran, and modified the code in VS Code, and used Code0 for the activities below.

### Code0 activities

#### 1. TODO: title (e.g. "Understanding the authentication flow")
- **What I asked Code0:**
- **How it helped:**
- **What I verified independently:**
- **Outcome:**

#### 2. TODO: title (e.g. "Debugging a broken route")
- **What I asked Code0:**
- **How it helped:**
- **What I verified independently:**
- **Outcome:**

#### 3. TODO: title (e.g. "Adding or improving tests")
- **What I asked Code0:**
- **How it helped:**
- **What I verified independently:**
- **Outcome:**

### What I learned about working with AI tools

TODO: two or three honest sentences, e.g. where the tool was wrong or too generic and how you caught it.
