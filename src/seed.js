/**
 * シードデータ投入スクリプト
 * npm run seed で実行
 */
const bcrypt = require('bcryptjs');
const { users, books, nextId } = require('./db');

async function seed() {
  console.log('🌱 Seeding database...');

  // ユーザー
  const userData = [
    { name: 'Admin User', email: 'admin@example.com',  password: 'admin123',  role: 'admin' },
    { name: '田中 太郎',  email: 'tanaka@example.com', password: 'member123', role: 'member' },
    { name: '鈴木 花子',  email: 'suzuki@example.com', password: 'member123', role: 'member' },
  ];
  for (const u of userData) {
    const exists = await users.findOneAsync({ email: u.email });
    if (!exists) {
      const id = await nextId('users');
      await users.insertAsync({
        id, name: u.name, email: u.email,
        password: bcrypt.hashSync(u.password, 10),
        role: u.role, created_at: new Date().toISOString(),
      });
    }
  }
  console.log(`  ✓ ${userData.length} users`);

  // 図書
  const bookData = [
    { title: 'JavaScript: The Good Parts', author: 'Douglas Crockford', isbn: '9780596517748', publisher: "O'Reilly",       published: '2008-05-01', genre: 'プログラミング', total_copies: 3 },
    { title: 'Clean Code',                 author: 'Robert C. Martin',  isbn: '9780132350884', publisher: 'Prentice Hall',  published: '2008-08-01', genre: 'プログラミング', total_copies: 2 },
    { title: 'The Pragmatic Programmer',   author: 'Andrew Hunt',       isbn: '9780135957059', publisher: 'Addison-Wesley', published: '2019-09-13', genre: 'プログラミング', total_copies: 2 },
    { title: 'Design Patterns',            author: 'Gang of Four',      isbn: '9780201633610', publisher: 'Addison-Wesley', published: '1994-10-31', genre: 'ソフトウェア設計', total_copies: 1 },
    { title: 'Refactoring',                author: 'Martin Fowler',     isbn: '9780134757599', publisher: 'Addison-Wesley', published: '2018-11-20', genre: 'プログラミング', total_copies: 2 },
    { title: 'ハリー・ポッターと賢者の石',  author: 'J.K. Rowling',     isbn: '9784915516207', publisher: '静山社',          published: '1999-12-01', genre: '小説',         total_copies: 4 },
    { title: '吾輩は猫である',             author: '夏目漱石',           isbn: '9784101010014', publisher: '新潮社',          published: '1905-01-01', genre: '文学',         total_copies: 3 },
    { title: '星の王子さま',               author: 'サン＝テグジュペリ',  isbn: '9784102122013', publisher: '新潮社',          published: '1953-01-01', genre: '文学',         total_copies: 3 },
  ];
  for (const b of bookData) {
    const exists = await books.findOneAsync({ isbn: b.isbn });
    if (!exists) {
      const id = await nextId('books');
      await books.insertAsync({
        id, ...b, total_copies: b.total_copies,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }
  }
  console.log(`  ✓ ${bookData.length} books`);

  console.log('\n✅ Seed complete!\n');
  console.log('Demo accounts:');
  console.log('  Admin : admin@example.com  / admin123');
  console.log('  Member: tanaka@example.com / member123');
  console.log('  Member: suzuki@example.com / member123');
  process.exit(0);
}

seed().catch(err => { console.error(err); process.exit(1); });
