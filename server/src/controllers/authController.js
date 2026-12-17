const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

function createToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

// Same shape for register and login so the frontend handles both identically.
function authResponse(user) {
  return {
    token: createToken(user._id),
    user: { id: user._id, name: user.name, email: user.email },
  };
}

// POST /api/auth/register
async function register(req, res) {
  // In Express 5 req.body is undefined when no body was sent, hence "|| {}".
  const { name, email, password } = req.body || {};

  // typeof checks also block NoSQL injection like { "email": { "$ne": null } }
  if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'Name, email and password are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  const passwordHash = await bcrypt.hash(password, 10); // 10 = hashing cost
  const user = await User.create({ name, email, passwordHash });

  res.status(201).json(authResponse(user));
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body || {};

  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() });
  const passwordMatches = user && (await bcrypt.compare(password, user.passwordHash));

  // Same message for "no such user" and "wrong password" so attackers can't tell which emails exist.
  if (!passwordMatches) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  res.json(authResponse(user));
}

module.exports = { register, login };
