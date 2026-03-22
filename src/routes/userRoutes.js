const express = require('express');
const bcrypt = require('bcryptjs');
const { users } = require('../db');
const { requireAuth, requireAdmin } = require('../auth');

const router = express.Router();

function safe({ _id, password, ...rest }) { return rest; }

// GET /api/users（管理者のみ）
router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const p = Math.max(1, Number(page));
    const l = Number(limit);
    const total = await users.countAsync({});
    const raw = await users.findAsync({}).sort({ id: -1 }).skip((p - 1) * l).limit(l);
    res.json({ total, page: p, limit: l, users: raw.map(safe) });
  } catch (err) { next(err); }
});

// GET /api/users/:id（管理者 or 本人）
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const tid = Number(req.params.id);
    if (req.user.role !== 'admin' && req.user.id !== tid) {
      return res.status(403).json({ error: 'Access denied' });
    }
    const user = await users.findOneAsync({ id: tid });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(safe(user));
  } catch (err) { next(err); }
});

// PUT /api/users/:id（管理者 or 本人）
router.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const tid = Number(req.params.id);
    if (req.user.role !== 'admin' && req.user.id !== tid) {
      return res.status(403).json({ error: 'Access denied' });
    }
    const user = await users.findOneAsync({ id: tid });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { name, email, password, role } = req.body;
    const update = {
      name:     name     ?? user.name,
      email:    email    ? email.toLowerCase() : user.email,
      password: password ? bcrypt.hashSync(password, 10) : user.password,
      role:     (req.user.role === 'admin' && role) ? role : user.role,
    };
    try {
      await users.updateAsync({ id: tid }, { $set: update });
    } catch (err) {
      if (err.errorType === 'uniqueViolated') {
        return res.status(409).json({ error: 'Email already in use' });
      }
      throw err;
    }
    const updated = await users.findOneAsync({ id: tid });
    res.json(safe(updated));
  } catch (err) { next(err); }
});

// DELETE /api/users/:id（管理者のみ）
router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const tid = Number(req.params.id);
    if (req.user.id === tid) {
      return res.status(400).json({ error: 'Cannot delete yourself' });
    }
    const user = await users.findOneAsync({ id: tid });
    if (!user) return res.status(404).json({ error: 'User not found' });
    await users.removeAsync({ id: tid }, {});
    res.json({ message: 'User deleted', id: tid });
  } catch (err) { next(err); }
});

module.exports = router;
