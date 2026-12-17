# Cate-Pro API

Express 5 + MongoDB দিয়ে বানানো **modular** backend scaffold (ESM)।

## চালানো

```bash
cp .env.example .env   # Windows: Copy-Item .env.example .env
npm install
npm run dev            # node --watch
# বা
npm start
```

- Root: `http://localhost:5000`
- API base: `http://localhost:5000/api/v1`
- Health: `GET /api/v1/health`

MongoDB না চললেও server চলবে; health endpoint-এ `mongo: "disconnected"` দেখাবে।

## Folder structure

```
src/
├── config/        # environment variables (এক জায়গায়)
├── db/            # MongoClient singleton, connect/disconnect
├── middlewares/   # logger, 404, central error handler
├── modules/       # ফিচার-ভিত্তিক মডিউল (নিচে দেখুন)
└── utils/         # ApiError, asyncHandler, response helper
├── app.js         # express app + global middleware + module mount
└── server.js      # DB connect, listen, graceful shutdown
```

## নতুন মডিউল যোগ করুন

প্রতিটি মডিউল নিজের ফোল্ডারে থাকবে — **model / service / controller / routes / index**।

```
src/modules/<name>/
├── <name>.model.js       # MongoDB collection/schema helpers
├── <name>.service.js     # MongoDB querying + business logic
├── <name>.controller.js  # req/res handling
├── <name>.routes.js      # Router
└── index.js              # route export
```

তারপর দুিটা জায়গায় এডিট করুন:

1. `src/modules/index.js` → import + `router.use("/<name>", <name>Routes)`
2. (ঐচ্ছিক) `src/db/mongo.js` → collection/index setup, যদি প্রয়োজন হয়

মডিউলের ভেতরের সব async controller `asyncHandler()` দিয়ে wrapped করলে error automatically `errorHandler`-এ চলে যাবে। Error ফেরত দিতে `ApiError.badRequest()`, `ApiError.notFound()` ইত্যাদি ব্যবহার করুন।

## পরবর্তীতে

আপনি বলুন কোন কোন মডিউল চাই (যেমন user, auth, category, menu-item, order) — সেই অনুযায়ী উপরের pattern-এ বানিয়ে দেব।
