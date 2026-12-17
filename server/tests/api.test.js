process.env.JWT_SECRET = 'test-secret'; // must be set before the app handles any request

const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const User = require('../src/models/User');
const { Application } = require('../src/models/Application');

let memoryServer;

beforeAll(async () => {
  // By default the tests start a throwaway in-memory MongoDB, so your real data is never touched.
  // Set TEST_MONGODB_URI to use a database you already have running instead.
  let uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
  }
  await mongoose.connect(uri);
  await Promise.all([User.init(), Application.init()]); // make sure indexes exist
});

afterAll(async () => {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
});

// Start every test with empty collections so tests don't affect each other.
beforeEach(async () => {
  await User.deleteMany({});
  await Application.deleteMany({});
});

// ---------- helpers ----------
const validUser = { name: 'Test User', email: 'test@example.com', password: 'secret123' };

async function registerAndGetToken(overrides = {}) {
  const res = await request(app).post('/api/auth/register').send({ ...validUser, ...overrides });
  return res.body.token;
}

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

async function createApplication(token, overrides = {}) {
  return request(app)
    .post('/api/applications')
    .set(bearer(token))
    .send({ company: 'Acme', role: 'SDE Intern', ...overrides });
}

// ---------- auth ----------
describe('Auth', () => {
  test('register returns a token and the user (never the password)', async () => {
    const res = await request(app).post('/api/auth/register').send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user).toMatchObject({ name: 'Test User', email: 'test@example.com' });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });

  test('the stored password is hashed, not plain text', async () => {
    await request(app).post('/api/auth/register').send(validUser);
    const user = await User.findOne({ email: validUser.email });
    expect(user.passwordHash).not.toBe(validUser.password);
  });

  test('register rejects a duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send(validUser);
    const res = await request(app).post('/api/auth/register').send(validUser);
    expect(res.status).toBe(409);
  });

  test('register rejects a short password and an invalid email with 400', async () => {
    const shortPw = await request(app).post('/api/auth/register').send({ ...validUser, password: '123' });
    expect(shortPw.status).toBe(400);

    const badEmail = await request(app).post('/api/auth/register').send({ ...validUser, email: 'not-an-email' });
    expect(badEmail.status).toBe(400);
  });

  test('login works with correct credentials', async () => {
    await request(app).post('/api/auth/register').send(validUser);
    const res = await request(app).post('/api/auth/login').send({ email: validUser.email, password: validUser.password });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test('login fails with 401 for a wrong password or unknown email', async () => {
    await request(app).post('/api/auth/register').send(validUser);

    const wrongPw = await request(app).post('/api/auth/login').send({ email: validUser.email, password: 'wrong-password' });
    expect(wrongPw.status).toBe(401);

    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'secret123' });
    expect(unknown.status).toBe(401);
  });

  test('login blocks NoSQL injection attempts with 400', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: { $ne: null }, password: 'x' });
    expect(res.status).toBe(400);
  });
});

// ---------- applications ----------
describe('Applications', () => {
  test('all routes reject requests without a valid token (401)', async () => {
    const noToken = await request(app).get('/api/applications');
    expect(noToken.status).toBe(401);

    const badToken = await request(app).get('/api/applications').set(bearer('garbage'));
    expect(badToken.status).toBe(401);
  });

  test('create saves the application with default status "Applied"', async () => {
    const token = await registerAndGetToken();
    const res = await createApplication(token);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ company: 'Acme', role: 'SDE Intern', status: 'Applied' });

    // Check the database directly, not just the API response.
    expect(await Application.countDocuments()).toBe(1);
  });

  test('create rejects missing fields and invalid values with 400', async () => {
    const token = await registerAndGetToken();

    const noCompany = await createApplication(token, { company: '' });
    expect(noCompany.status).toBe(400);
    expect(noCompany.body.message).toMatch(/company/i);

    const badStatus = await createApplication(token, { status: 'Maybe' });
    expect(badStatus.status).toBe(400);

    const badLink = await createApplication(token, { link: 'javascript:alert(1)' });
    expect(badLink.status).toBe(400);

    const badDate = await createApplication(token, { appliedDate: 'not-a-date' });
    expect(badDate.status).toBe(400);

    expect(await Application.countDocuments()).toBe(0);
  });

  test('a client cannot choose the owner of an application', async () => {
    const token = await registerAndGetToken();
    const otherId = new mongoose.Types.ObjectId().toString();
    const res = await createApplication(token, { user: otherId });

    expect(res.status).toBe(201);
    expect(res.body.user).not.toBe(otherId);
  });

  test('list returns only the logged-in user\'s applications', async () => {
    const alice = await registerAndGetToken({ email: 'alice@example.com' });
    const bob = await registerAndGetToken({ email: 'bob@example.com' });
    await createApplication(alice, { company: 'Alice Co' });
    await createApplication(bob, { company: 'Bob Co' });

    const res = await request(app).get('/api/applications').set(bearer(alice));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].company).toBe('Alice Co');
  });

  test('list can be filtered by status and searched by company name', async () => {
    const token = await registerAndGetToken();
    await createApplication(token, { company: 'Google', status: 'Interview' });
    await createApplication(token, { company: 'Goldman Sachs', status: 'Applied' });
    await createApplication(token, { company: 'Microsoft', status: 'Applied' });

    const byStatus = await request(app).get('/api/applications?status=Applied').set(bearer(token));
    expect(byStatus.body).toHaveLength(2);

    const bySearch = await request(app).get('/api/applications?search=go').set(bearer(token));
    expect(bySearch.body.map((a) => a.company).sort()).toEqual(['Goldman Sachs', 'Google']);

    const both = await request(app).get('/api/applications?status=Applied&search=go').set(bearer(token));
    expect(both.body).toHaveLength(1);

    const badStatus = await request(app).get('/api/applications?status=Nope').set(bearer(token));
    expect(badStatus.status).toBe(400);
  });

  test('search treats special characters as plain text (no regex errors)', async () => {
    const token = await registerAndGetToken();
    await createApplication(token, { company: 'A.B Corp' });

    const res = await request(app).get('/api/applications?search=(').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(0);
  });

  test('update changes the status and saves it in the database', async () => {
    const token = await registerAndGetToken();
    const created = await createApplication(token);

    const res = await request(app)
      .put(`/api/applications/${created.body._id}`)
      .set(bearer(token))
      .send({ status: 'Offer' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('Offer');
    expect((await Application.findById(created.body._id)).status).toBe('Offer');
  });

  test('update validates input, bad ids and unknown ids', async () => {
    const token = await registerAndGetToken();
    const created = await createApplication(token);
    const url = `/api/applications/${created.body._id}`;

    const badStatus = await request(app).put(url).set(bearer(token)).send({ status: 'Maybe' });
    expect(badStatus.status).toBe(400);

    const emptyCompany = await request(app).put(url).set(bearer(token)).send({ company: '' });
    expect(emptyCompany.status).toBe(400);

    const badId = await request(app).put('/api/applications/123').set(bearer(token)).send({ status: 'Offer' });
    expect(badId.status).toBe(400);

    const missing = await request(app)
      .put(`/api/applications/${new mongoose.Types.ObjectId()}`)
      .set(bearer(token))
      .send({ status: 'Offer' });
    expect(missing.status).toBe(404);
  });

  test('a user cannot update or delete another user\'s application (404)', async () => {
    const alice = await registerAndGetToken({ email: 'alice@example.com' });
    const bob = await registerAndGetToken({ email: 'bob@example.com' });
    const created = await createApplication(alice);
    const url = `/api/applications/${created.body._id}`;

    const update = await request(app).put(url).set(bearer(bob)).send({ status: 'Rejected' });
    expect(update.status).toBe(404);

    const remove = await request(app).delete(url).set(bearer(bob));
    expect(remove.status).toBe(404);

    // Alice's data is untouched.
    expect((await Application.findById(created.body._id)).status).toBe('Applied');
  });

  test('PUT cannot forge the owner via the user field', async () => {
    const token = await registerAndGetToken();
    const created = await createApplication(token);
    const originalUserId = created.body.user;
    const otherId = new mongoose.Types.ObjectId().toString();
    const url = `/api/applications/${created.body._id}`;

    const res = await request(app)
      .put(url)
      .set(bearer(token))
      .send({ status: 'Offer', user: otherId });

    expect(res.status).toBe(200);
    expect(res.body.user).toBe(originalUserId);
    expect(res.body.user).not.toBe(otherId);

    const inDb = await Application.findById(created.body._id);
    expect(inDb.user.toString()).toBe(originalUserId);
  });

  test('PUT rejects notes longer than 1000 characters with 400', async () => {
    const token = await registerAndGetToken();
    const created = await createApplication(token);
    const url = `/api/applications/${created.body._id}`;

    const longNotes = 'a'.repeat(1001);
    const res = await request(app)
      .put(url)
      .set(bearer(token))
      .send({ notes: longNotes });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/notes/i);
  });

  test('delete removes the application', async () => {
    const token = await registerAndGetToken();
    const created = await createApplication(token);

    const res = await request(app).delete(`/api/applications/${created.body._id}`).set(bearer(token));
    expect(res.status).toBe(200);
    expect(await Application.countDocuments()).toBe(0);

    const again = await request(app).delete(`/api/applications/${created.body._id}`).set(bearer(token));
    expect(again.status).toBe(404);
  });

  test('summary counts applications per status (including zeros)', async () => {
    const token = await registerAndGetToken();
    await createApplication(token, { status: 'Applied' });
    await createApplication(token, { status: 'Applied' });
    await createApplication(token, { status: 'Interview' });

    const res = await request(app).get('/api/applications/summary').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      total: 3,
      byStatus: { Wishlist: 0, Applied: 2, Interview: 1, Offer: 0, Rejected: 0 },
    });
  });
});

// ---------- general error handling ----------
describe('Error handling', () => {
  test('unknown routes return a JSON 404', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/not found/i);
  });

  test('malformed JSON returns 400 instead of crashing', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
  });

  test('a request with no body returns 400 instead of a 500', async () => {
    const res = await request(app).post('/api/auth/login');
    expect(res.status).toBe(400);
  });
});
