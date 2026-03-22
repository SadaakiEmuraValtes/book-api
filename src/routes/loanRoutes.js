const express = require('express');
const { loans, books, users, nextId } = require('../db');
const { requireAuth, requireAdmin } = require('../auth');

const router = express.Router();

const LOAN_DAYS = 14;

function addDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function withDetails(loan) {
  const [user, book] = await Promise.all([
    users.findOneAsync({ id: loan.user_id }),
    books.findOneAsync({ id: loan.book_id }),
  ]);
  const overdue = !loan.returned_at && new Date(loan.due_at) < new Date();
  const { _id, ...loanClean } = loan;
  return {
    ...loanClean,
    overdue,
    user:  user  ? { id: user.id,  name: user.name,  email: user.email  } : null,
    book:  book  ? { id: book.id,  title: book.title, author: book.author, isbn: book.isbn } : null,
  };
}

// GET /api/loans
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const p = Math.max(1, Number(page));
    const l = Number(limit);

    const query = req.user.role === 'admin' ? {} : { user_id: req.user.id };
    if (status === 'active')   { query.returned_at = null; }
    if (status === 'returned') { query.returned_at = { $ne: null }; }

    let raw = await loans.findAsync(query).sort({ id: -1 });

    // 延滞フィルタはJS側で（NeDBはDate比較が文字列比較になるため）
    if (status === 'overdue') {
      raw = raw.filter(l => !l.returned_at && new Date(l.due_at) < new Date());
    }
    if (status === 'active') {
      raw = raw.filter(l => !l.returned_at && new Date(l.due_at) >= new Date());
    }

    const total = raw.length;
    const paged = raw.slice((p - 1) * l, p * l);
    const result = await Promise.all(paged.map(withDetails));
    res.json({ total, page: p, limit: l, loans: result });
  } catch (err) { next(err); }
});

// GET /api/loans/:id
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const loan = await loans.findOneAsync({ id: Number(req.params.id) });
    if (!loan) return res.status(404).json({ error: 'Loan not found' });
    if (req.user.role !== 'admin' && loan.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    res.json(await withDetails(loan));
  } catch (err) { next(err); }
});

// POST /api/loans — 貸出申請
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const book_id = Number(req.body.book_id);
    const user_id = (req.user.role === 'admin' && req.body.user_id)
      ? Number(req.body.user_id)
      : req.user.id;

    if (!book_id) return res.status(400).json({ error: 'book_id is required' });

    const book = await books.findOneAsync({ id: book_id });
    if (!book) return res.status(404).json({ error: 'Book not found' });

    // 在庫確認
    const loanedCount = await loans.countAsync({ book_id, returned_at: null });
    if (loanedCount >= book.total_copies) {
      return res.status(409).json({ error: 'No copies available' });
    }

    // 重複貸出チェック
    const existing = await loans.findOneAsync({ user_id, book_id, returned_at: null });
    if (existing) {
      return res.status(409).json({ error: 'You already have this book on loan' });
    }

    const id = await nextId('loans');
    const doc = await loans.insertAsync({
      id, user_id, book_id,
      loaned_at:   new Date().toISOString(),
      due_at:      addDays(LOAN_DAYS),
      returned_at: null,
    });
    res.status(201).json(await withDetails(doc));
  } catch (err) { next(err); }
});

// PATCH /api/loans/:id/return
router.patch('/:id/return', requireAuth, async (req, res, next) => {
  try {
    const loan = await loans.findOneAsync({ id: Number(req.params.id) });
    if (!loan) return res.status(404).json({ error: 'Loan not found' });
    if (req.user.role !== 'admin' && loan.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }
    if (loan.returned_at) {
      return res.status(409).json({ error: 'Already returned' });
    }
    await loans.updateAsync({ id: loan.id }, { $set: { returned_at: new Date().toISOString() } });
    const updated = await loans.findOneAsync({ id: loan.id });
    res.json(await withDetails(updated));
  } catch (err) { next(err); }
});

// DELETE /api/loans/:id（管理者のみ）
router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const loan = await loans.findOneAsync({ id: Number(req.params.id) });
    if (!loan) return res.status(404).json({ error: 'Loan not found' });
    await loans.removeAsync({ id: loan.id }, {});
    res.json({ message: 'Loan record deleted', id: loan.id });
  } catch (err) { next(err); }
});

module.exports = router;
