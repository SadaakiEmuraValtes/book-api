# 📚 Book API — 図書館管理デモ REST API

> **⚠️ 免責事項 / Disclaimer**
>
> 本APIは**学習・デモ目的のみ**を対象としたサンプル実装です。
> - 実運用環境・本番システムへの適用は想定していません。
> - セキュリティ要件（暗号化、レート制限、監査ログ等）は最小限です。
> - データの保全・可用性・正確性を保証しません。
> - 本ソフトウェアの使用により生じた損害について、作者は一切の責任を負いません。
>
> *This API is a demo/learning sample only. Not intended for production use. No warranties provided.*

---

## 概要

Node.js + Express + SQLite で構築した図書館向け REST API です。
JWT 認証・CRUD 操作・貸出管理の基本的な API 設計を学ぶためのサンプルです。

| 機能 | 内容 |
|------|------|
| 認証 | JWT Bearer トークン（24時間有効） |
| ユーザー管理 | 登録・ログイン・プロフィール取得・更新・削除 |
| 図書管理 | 登録・一覧・検索・更新・削除・在庫管理 |
| 貸出管理 | 貸出・返却・貸出状況確認・延滞検出 |
| ロール制御 | `admin` / `member` の2ロール |

---

## 技術スタック

- **Runtime**: Node.js 18+
- **Framework**: Express 4
- **Database**: SQLite（[better-sqlite3](https://github.com/WiseLibs/better-sqlite3)）
- **認証**: JWT（[jsonwebtoken](https://github.com/auth0/node-jsonwebtoken)）
- **パスワードハッシュ**: bcryptjs

---

## セットアップ

```bash
# 1. 依存関係インストール
cd book-api
npm install

# 2. シードデータ投入（デモユーザー・書籍データ）
npm run seed

# 3. サーバー起動
npm start
# → http://localhost:3000
```

ポート変更は環境変数で指定：

```bash
PORT=8080 npm start
```

### デモアカウント

| ロール | メール | パスワード |
|--------|--------|-----------|
| admin  | admin@example.com  | admin123  |
| member | tanaka@example.com | member123 |
| member | suzuki@example.com | member123 |

---

## 認証フロー

```
1. POST /api/auth/login  →  JWT トークン取得
2. 以降のリクエストに  Authorization: Bearer <token>  を付与
```

```bash
# ログイン
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"admin123"}'

# レスポンス例
{
  "token": "eyJhbGci...",
  "expires_in": "24h",
  "user": { "id": 1, "name": "Admin User", "email": "admin@example.com", "role": "admin" }
}
```

---

## API エンドポイント一覧

### ヘルスチェック

| Method | Path | 認証 | 説明 |
|--------|------|------|------|
| GET | `/api/health` | 不要 | サーバー稼働確認 |

---

### 認証 `/api/auth`

| Method | Path | 認証 | 説明 |
|--------|------|------|------|
| POST | `/api/auth/register` | 不要 | 新規ユーザー登録 |
| POST | `/api/auth/login` | 不要 | ログイン・トークン発行 |
| GET | `/api/auth/me` | 必要 | 自分のプロフィール取得 |

---

### 図書 `/api/books`

| Method | Path | 認証 | ロール | 説明 |
|--------|------|------|--------|------|
| GET | `/api/books` | 必要 | 全員 | 一覧取得（検索・ページング） |
| GET | `/api/books/:id` | 必要 | 全員 | 詳細取得 |
| POST | `/api/books` | 必要 | admin | 図書登録 |
| PUT | `/api/books/:id` | 必要 | admin | 図書更新 |
| DELETE | `/api/books/:id` | 必要 | admin | 図書削除 |

**クエリパラメータ（GET /api/books）**

| パラメータ | 説明 | 例 |
|-----------|------|-----|
| `title` | タイトル部分一致 | `?title=JavaScript` |
| `author` | 著者名部分一致 | `?author=Fowler` |
| `genre` | ジャンル部分一致 | `?genre=プログラミング` |
| `page` | ページ番号（デフォルト: 1） | `?page=2` |
| `limit` | 件数（デフォルト: 20） | `?limit=5` |

---

### 貸出 `/api/loans`

| Method | Path | 認証 | ロール | 説明 |
|--------|------|------|--------|------|
| GET | `/api/loans` | 必要 | admin: 全件 / member: 自分のみ | 貸出一覧 |
| GET | `/api/loans/:id` | 必要 | admin or 本人 | 貸出詳細 |
| POST | `/api/loans` | 必要 | 全員 | 貸出申請 |
| PATCH | `/api/loans/:id/return` | 必要 | admin or 本人 | 返却 |
| DELETE | `/api/loans/:id` | 必要 | admin | 貸出記録削除 |

**クエリパラメータ（GET /api/loans）**

| パラメータ | 値 | 説明 |
|-----------|-----|------|
| `status` | `active` | 貸出中（未返却・期限内） |
| `status` | `returned` | 返却済み |
| `status` | `overdue` | 延滞中（未返却・期限超過） |

---

### ユーザー `/api/users`

| Method | Path | 認証 | ロール | 説明 |
|--------|------|------|--------|------|
| GET | `/api/users` | 必要 | admin | ユーザー一覧 |
| GET | `/api/users/:id` | 必要 | admin or 本人 | ユーザー詳細 |
| PUT | `/api/users/:id` | 必要 | admin or 本人 | ユーザー更新 |
| DELETE | `/api/users/:id` | 必要 | admin | ユーザー削除 |

---

## リクエスト / レスポンス例

### ユーザー登録

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "山田 一郎",
    "email": "yamada@example.com",
    "password": "pass123"
  }'
```

```json
{
  "message": "User registered",
  "user": {
    "id": 4,
    "name": "山田 一郎",
    "email": "yamada@example.com",
    "role": "member",
    "created_at": "2026-03-22 10:00:00"
  }
}
```

---

### 図書一覧（ページング付き）

```bash
TOKEN="eyJhbGci..."

curl http://localhost:3000/api/books?genre=プログラミング&page=1&limit=3 \
  -H "Authorization: Bearer $TOKEN"
```

```json
{
  "total": 5,
  "page": 1,
  "limit": 3,
  "books": [
    {
      "id": 5,
      "title": "Refactoring",
      "author": "Martin Fowler",
      "isbn": "9780134757599",
      "genre": "プログラミング",
      "total_copies": 2,
      "available_copies": 2
    }
  ]
}
```

---

### 図書登録（管理者）

```bash
curl -X POST http://localhost:3000/api/books \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Domain-Driven Design",
    "author": "Eric Evans",
    "isbn": "9780321125217",
    "publisher": "Addison-Wesley",
    "published": "2003-08-22",
    "genre": "ソフトウェア設計",
    "total_copies": 2
  }'
```

---

### 貸出申請

```bash
curl -X POST http://localhost:3000/api/loans \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"book_id": 1}'
```

```json
{
  "id": 1,
  "user_id": 2,
  "book_id": 1,
  "loaned_at": "2026-03-22 10:00:00",
  "due_at": "2026-04-05",
  "returned_at": null,
  "overdue": false,
  "user": { "id": 2, "name": "田中 太郎", "email": "tanaka@example.com" },
  "book": { "id": 1, "title": "JavaScript: The Good Parts", "author": "Douglas Crockford", "isbn": "9780596517748" }
}
```

---

### 返却

```bash
curl -X PATCH http://localhost:3000/api/loans/1/return \
  -H "Authorization: Bearer $TOKEN"
```

---

## エラーレスポンス

全エラーは以下の形式で返ります：

```json
{ "error": "エラーメッセージ" }
```

| ステータス | 説明 |
|-----------|------|
| 400 | 必須パラメータ不足・バリデーションエラー |
| 401 | 未認証・トークン無効/期限切れ |
| 403 | 権限不足 |
| 404 | リソースが存在しない |
| 409 | 競合（メール重複・在庫なし等） |
| 500 | サーバー内部エラー |

---

## データモデル

```
users
  id, name, email, password(bcrypt), role(admin|member), created_at

books
  id, title, author, isbn, publisher, published, genre, total_copies, created_at, updated_at

loans
  id, user_id → users, book_id → books, loaned_at, due_at, returned_at(NULL=貸出中)
```

---

## ディレクトリ構成

```
book-api/
├── src/
│   ├── server.js          # エントリポイント・ミドルウェア
│   ├── db.js              # SQLite 接続・テーブル初期化
│   ├── auth.js            # JWT 署名・検証・ミドルウェア
│   ├── seed.js            # デモデータ投入
│   └── routes/
│       ├── authRoutes.js  # /api/auth
│       ├── bookRoutes.js  # /api/books
│       ├── loanRoutes.js  # /api/loans
│       └── userRoutes.js  # /api/users
├── data/                  # SQLite DB ファイル（.gitignore 対象）
├── package.json
├── .gitignore
└── README.md
```

---

## 環境変数

| 変数 | デフォルト | 説明 |
|------|-----------|------|
| `PORT` | `3000` | リスンポート |
| `JWT_SECRET` | `demo-secret-change-in-production` | JWT 署名シークレット（**本番では必ず変更**） |

```bash
# .env ファイル例（dotenv 未使用のため手動で export）
export JWT_SECRET="your-strong-random-secret"
export PORT=3000
```

---

*Built for learning purposes — not for production use.*
