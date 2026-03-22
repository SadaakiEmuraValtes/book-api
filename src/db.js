/**
 * NeDB データストア設定
 * @seald-io/nedb — ピュアJS組み込みDB（ファイル永続化）
 * 各コレクションは data/*.db に保存される
 */
const Datastore = require('@seald-io/nedb');
const path = require('path');
const fs = require('fs');

const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);

function store(name) {
  return new Datastore({
    filename: path.join(dataDir, `${name}.db`),
    autoload: true,
  });
}

const users = store('users');
const books = store('books');
const loans = store('loans');

// ユニークインデックス
users.ensureIndex({ fieldName: 'email', unique: true });
books.ensureIndex({ fieldName: 'isbn', unique: true, sparse: true });

// 自動インクリメント用ヘルパー
// NeDB の _id は文字列だが、REST APIとして数値 id を返すために別途管理
const counters = store('counters');

async function nextId(collection) {
  const doc = await counters.findOneAsync({ _id: collection });
  const next = doc ? doc.seq + 1 : 1;
  await counters.updateAsync(
    { _id: collection },
    { $set: { seq: next } },
    { upsert: true }
  );
  return next;
}

module.exports = { users, books, loans, nextId };
