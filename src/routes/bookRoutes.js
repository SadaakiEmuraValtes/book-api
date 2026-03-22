const express = require('express');
const { books, loans, nextId } = require('../db');
const { requireAuth, requireAdmin } = require('../auth');

const router = express.Router();

async function availableCopies(book) {
  const loanedCount = await loans.countAsync({ book_id: book.id, returned_at: null });
  return { ...omitMeta(book), available_copies: book.total_copies - loanedCount };
}

function omitMeta({ _id, ...rest }) { return rest; }

// GET /api/books — 一覧
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { title, author, genre, page = 1, limit = 20 } = req.query;
    const query = {};
    if (title)  query.title  = new RegExp(title,  'i');
    if (author) query.author = new RegExp(author, 'i');
    if (genre)  query.genre  = new RegExp(genre,  'i');

    const p = Math.max(1, Number(page));
    const l = Number(limit);

    const total = await books.countAsync(query);
    const raw = await books.findAsync(query).sort({ id: -1 }).skip((p - 1) * l).limit(l);
    const result = await Promise.all(raw.map(availableCopies));
    res.json({ total, page: p, limit: l, books: result });
  } catch (err) { next(err); }
});

// GET /api/books/:id
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const book = await books.findOneAsync({ id: Number(req.params.id) });
    if (!book) return res.status(404).json({ error: 'Book not found' });
    res.json(await availableCopies(book));
  } catch (err) { next(err); }
});

// POST /api/books
router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const { title, author, isbn, publisher, published, genre, total_copies = 1 } = req.body;
    if (!title || !author) {
      return res.status(400).json({ error: 'title and author are required' });
    }
    const id = await nextId('books');
    const doc = await books.insertAsync({
      id, title, author,
      isbn: isbn || null, publisher: publisher || null,
      published: published || null, genre: genre || null,
      total_copies: Number(total_copies),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    res.status(201).json(await availableCopies(doc));
  } catch (err) {
    if (err.errorType === 'uniqueViolated') {
      return res.status(409).json({ error: 'ISBN already registered' });
    }
    next(err);
  }
});

// PUT /api/books/:id
router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const book = await books.findOneAsync({ id: Number(req.params.id) });
    if (!book) return res.status(404).json({ error: 'Book not found' });

    const { title, author, isbn, publisher, published, genre, total_copies } = req.body;
    const update = {
      title:        title        ?? book.title,
      author:       author       ?? book.author,
      isbn:         isbn         !== undefined ? isbn        : book.isbn,
      publisher:    publisher    !== undefined ? publisher   : book.publisher,
      published:    published    !== undefined ? published   : book.published,
      genre:        genre        !== undefined ? genre       : book.genre,
      total_copies: total_copies !== undefined ? Number(total_copies) : book.total_copies,
      updated_at:   new Date().toISOString(),
    };
    await books.updateAsync({ id: book.id }, { $set: update });
    const updated = await books.findOneAsync({ id: book.id });
    res.json(await availableCopies(updated));
  } catch (err) { next(err); }
});

// DELETE /api/books/:id
router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const book = await books.findOneAsync({ id: Number(req.params.id) });
    if (!book) return res.status(404).json({ error: 'Book not found' });
    await books.removeAsync({ id: book.id }, {});
    res.json({ message: 'Book deleted', id: book.id });
  } catch (err) { next(err); }
});

module.exports = router;
