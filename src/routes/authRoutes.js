const express = require('express');
const bcrypt = require('bcryptjs');
const { users, nextId } = require('../db');
const { signToken, requireAuth } = require('../auth');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'name, email, password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'password must be at least 6 characters' });
    }

    const hash = bcrypt.hashSync(password, 10);
    const id = await nextId('users');
    const created_at = new Date().toISOString();
    const doc = await users.insertAsync({
      id, name, email: email.toLowerCase(), password: hash, role: 'member', created_at,
    });
    const { password: _, _id, ...user } = doc;
    res.status(201).json({ message: 'User registered', user });
  } catch (err) {
    if (err.errorType === 'uniqueViolated') {
      return res.status(409).json({ error: 'Email already in use' });
    }
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }
    const user = await users.findOneAsync({ email: email.toLowerCase() });
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const token = signToken({ id: user.id, email: user.email, role: user.role });
    res.json({
      token,
      expires_in: '24h',
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) { next(err); }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await users.findOneAsync({ id: req.user.id });
    if (!user) return res.status(404).json({ error: 'User not found' });
    const { password, _id, ...safe } = user;
    res.json(safe);
  } catch (err) { next(err); }
});

module.exports = router;
