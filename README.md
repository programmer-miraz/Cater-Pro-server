# Cate-Pro API

Express 5 + MongoDB + TypeScript দিয়ে বানানো ছোট ও পরিষ্কার backend (ESM)।

## চালানো

```bash
cp .env.example .env   # Windows: Copy-Item .env.example .env
npm install
npm run dev            # tsx watch (auto restart)
```

Production:

```bash
npm run build          # TypeScript → dist/
npm start              # node dist/server.js
```

অন্য scripts: `npm run type-check` (tsc --noEmit)।

- Root: `http://localhost:5000`
- API base: `http://localhost:5000/api/v1`
- Health: `GET /api/v1/health`

MongoDB না চললেও server চলবে; health endpoint-এ `mongo: "disconnected"` দেখাবে।

## Folder structure

```
src/
├── config.ts            # environment variables এক জায়গায়
├── db/
│   └── mongo.ts         # MongoClient singleton, connect/disconnect
├── middlewares/
│   ├── error-handler.ts # global error handler (500)
│   └── not-found.ts     # 404 JSON
├── modules/
│   └── health/
│       ├── health.controller.ts
│       └── health.routes.ts
├── app.ts               # express app + middleware + routes
└── server.ts            # DB connect, listen, graceful shutdown
```

## নতুন মডিউল যোগ করুন

প্রয়োজন হলে module-এর ভেতরে ফাইল বাড়ান — শুধু যা লাগবে:

```
src/modules/<name>/
├── <name>.controller.ts
└── <name>.routes.ts
```

তারপর `src/app.ts`-এ import করে এক লাইন যোগ করুন:

```ts
app.use(`${config.apiPrefix}/<name>`, <name>Routes);
```

## নোট

- সব environment variable `.env`-এ থাকবে (`.env` gitignored)।
- `.env.example`-এ শুধু placeholder — আসল credential কখনো commit করবেন না।
- Error হলে Express 5 async controller-এর error নিজেই ধরে `errorHandler`-এ পাঠায়।
