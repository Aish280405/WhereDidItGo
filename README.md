# WhereDidItGo

> Save it now. Find it when you need it.

WhereDidItGo is a personal digital library. Useful things tend to end up scattered across browser bookmarks, screenshots, downloads and note apps. WhereDidItGo keeps **links, notes, images and PDFs** in one place, so you can organise them into collections and find them again with a fast search.

It is a full-stack MERN application: React and Vite on the frontend, Express and MongoDB on the backend, with Cloudinary for file storage. Search uses conventional MongoDB text indexes and queries. The app has no AI features.

- **Live app:** _add your Vercel URL here after deploying_
- **API:** _add your Render URL here_ (health check at `/api/health`)

---

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Running locally](#running-locally)
- [Environment variables](#environment-variables)
- [Testing](#testing)
- [API reference](#api-reference)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)

---

## Features

**Saving things**
- **Links:** paste a URL and the app reads the page's title, description, favicon and preview image from its Open Graph tags. Every extracted field can be edited before or after saving.
- **Notes:** a title and free-text content.
- **Images and PDFs:** upload JPEG, PNG, GIF, WebP or PDF files up to 10 MB. You can drag and drop them, or paste a screenshot straight into the dialog. Files are stored in Cloudinary.
- **Shared fields:** every item can have a description, up to 20 tags, an optional collection and a favourite flag, and it records when it was created and last edited.

**Finding things**
- **Universal search** runs on the server across titles, descriptions, note content, tags and website domains. It searches as you type, with a 300 ms debounce, and highlights matching words.
- If no whole word matches, for example while "kube" is still half-typed, search falls back to partial matching.
- **Search operators:** `#react` filters by tag and `site:github.com` filters by domain, including subdomains.
- **Filters and sorting:** filter by type (one or several), collection or "not in a collection", favourites, tags and domain. Sort by best match, newest, oldest or A to Z and Z to A. Results come in pages.
- **Shareable URLs:** every filter is kept in the URL, so a filtered view can be bookmarked and the back button works.

**Organising**
- **Collections:** create, rename, describe and delete them. Deleting a collection **keeps its items** and just removes them from it.
- **Favourites:** a dedicated page lists starred items.
- **Recent:** one view lists items by when they were added, grouped as Today, Yesterday, This week and so on. Another lists items you opened recently, tracked with `lastViewedAt`.
- **Dashboard:** totals by type, favourites, a type breakdown, recently added and viewed items, and your collections. All of it comes from MongoDB aggregation.

**Interface**
- A sidebar layout inspired by Notion, Raindrop.io and Linear, with grid and list views and a separate preview style for each type.
- Works on phones, tablets and desktops.
- Loading, empty, no-results and error states, confirmation dialogs and toasts.
- Keyboard shortcuts: `/` or `⌘K` focuses search, `N` opens the Add dialog, and `⌘/Ctrl+Enter` saves a note.

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS v4, React Router, Axios, Lucide icons, React Hot Toast |
| Backend | Node.js (22.12+), Express 5, Mongoose 9, Zod 4, Multer, JSON Web Tokens, bcrypt, Helmet, express-rate-limit |
| Database | MongoDB Atlas |
| File storage | Cloudinary |
| Testing | Node's built-in test runner, Supertest, mongodb-memory-server, Postman and Newman |

The whole project is written in JavaScript.

---

## Project structure

The repository is an npm workspaces monorepo.

```
WhereDidItGo/
├── client/                    React app (Vite)
│   ├── src/
│   │   ├── components/        UI building blocks
│   │   │   ├── ui/            Button, Input, Modal, Menu, Select, States…
│   │   │   ├── resources/     cards, rows, previews, filter bar, Add/Edit form
│   │   │   └── collections/   collection form
│   │   ├── context/           auth, library-change notifications, Add/Edit dialog
│   │   ├── hooks/             useAsync, useDebounce, useResourceActions…
│   │   ├── layouts/           AppLayout (sidebar + top bar), AuthLayout
│   │   ├── pages/             one file per route
│   │   ├── services/          Axios API client, one module per API area
│   │   └── utils/             formatting, file rules, type metadata
│   └── vercel.json            SPA rewrite for Vercel
├── server/                    Express API
│   ├── config/                env validation, MongoDB, Cloudinary
│   ├── controllers/           HTTP in and out only
│   ├── middleware/            auth, validation, uploads, rate limits, errors
│   ├── models/                User, Resource, Collection, RevokedToken
│   ├── routes/                route definitions
│   ├── services/              business logic: auth, resources, search, storage, link previews
│   ├── validators/            Zod schemas
│   ├── utils/                 ApiError, HTML scanner, network guard, file sniffing
│   ├── scripts/dev-memory.js  run the API on a throwaway in-memory database
│   └── tests/                 112 automated tests
├── docs/postman/              Postman collection, environment and sample files
├── render.yaml                Render blueprint for the API
└── package.json               workspace scripts
```

Each request goes through **route → middleware (auth, validation) → controller → service → model**. Controllers never touch the database directly, and services never touch `req` or `res`.

---

## How it works

### Data model

| Model | Fields |
|---|---|
| **User** | `name`, `email` (unique, lowercased), `password` (bcrypt hash, never returned), timestamps |
| **Resource** | `userId`, `title`, `description`, `type` (`link`, `note`, `image` or `pdf`), `url`, `content`, `fileUrl`, `metadata { domain, favicon, previewImage, originalName, mimeType, sizeBytes, publicId }`, `tags[]`, `collectionId`, `isFavourite`, `lastViewedAt`, timestamps |
| **Collection** | `userId`, `name` (unique per user, ignoring case), `description`, timestamps |
| **RevokedToken** | `jti`, `expiresAt`, with a TTL index, so logged-out tokens are cleared automatically once they would have expired |

The model enforces each type's required field, so a link needs a `url`, a note needs `content` and a file needs a `fileUrl`. Tags are lowercased and de-duplicated.

### Indexes

Every index starts with `userId`, so each query only scans the current user's data.

- `{ userId, createdAt }` for the library and recently added items
- `{ userId, type, createdAt }`, `{ userId, collectionId, createdAt }` and `{ userId, isFavourite, createdAt }` for the filters
- `{ userId, lastViewedAt }` for recently viewed items
- `{ userId, tags }` and `{ userId, metadata.domain }` for tag and domain matching
- A **weighted text index** over `title` (10), `tags` (6), `metadata.domain` (4), `description` (3) and `content` (1). Because it is prefixed by `userId`, MongoDB requires every `$text` query to include the user's id, so search can't cross between accounts.

### Search

`GET /api/resources/search` builds one MongoDB query from the request:

1. `#tag` and `site:domain` tokens are taken out of `q` and become exact filters.
2. The remaining words run through `$text` and are ranked by `textScore` (best match).
3. If that finds nothing, the same words run as an escaped, case-insensitive partial match on the same fields. The response's `meta.mode` reports `text`, `partial` or `browse`.
4. Type, collection, favourite, tag and domain filters, sorting and pagination are applied in the database. The client never downloads the whole library.

### Security

- **Passwords:** hashed with bcrypt at cost 12. Login does the same amount of work for unknown emails, so response timing doesn't reveal which emails are registered.
- **JWT:** HS256 is pinned. Each token has a `jti`, and logout revokes that token on the server.
- **Ownership:** every query includes the authenticated user's id. Another user's item returns **404**, as if it didn't exist, and an item can't be put into another user's collection.
- **Validation:** Zod checks every body, query and parameter, and unknown fields are stripped. That stops mass assignment of fields like `userId`, `type` or `fileUrl`. Search input is regex-escaped.
- **Uploads:** only allowed MIME types up to 10 MB are accepted. The file's **actual bytes** must match its declared type, so a renamed `.exe` is rejected. Folder paths are stripped from file names. If saving the record fails, the stored file is deleted again.
- **Link previews (SSRF protection):**
  - Only http and https on ports 80 and 443 are allowed, and URLs can't contain a username or password.
  - Localhost, `.local` and `.internal` names, private, link-local, CGNAT and reserved ranges, the cloud metadata address, and their IPv6, IPv4-mapped and NAT64 forms are all refused.
  - The address check runs **inside the DNS lookup the socket uses**, which defeats DNS rebinding.
  - Every redirect is checked again, with a maximum of five.
  - The whole fetch has an 8 second deadline and reads at most 1 MB after decompression.
  - HTML is read by a linear-time scanner, so hostile pages can't stall the server.
- **Rate limits:**
  - Login and register: 20 per IP per 15 minutes.
  - Link previews: 30 per user per minute.
  - Saving items: 60 per user per minute.
  - Uploads: 60 per user per hour.
  - The whole API also has a loose per-IP ceiling.
- **Headers and configuration:** Helmet sets security headers, and CORS only allows `CLIENT_ORIGIN`. Errors go through one central handler that never leaks stack traces. All secrets come from environment variables, and the frontend never sees database, JWT or Cloudinary secrets.

---

## Running locally

**Requirements:** Node.js 22.12 or newer and npm 10 or newer. For data that persists, you also need a MongoDB Atlas database and a Cloudinary account (both have free tiers).

```bash
git clone https://github.com/Aish280405/WhereDidItGo.git
cd WhereDidItGo
npm install                               # installs client and server
cp server/.env.example server/.env        # then fill it in (see below)
cp client/.env.example client/.env
npm run dev                               # API on :5050, app on :5173
```

Open http://localhost:5173. In development, Vite proxies `/api` to the API, so you don't need any CORS setup.

**Trying it without Atlas:** `npm run dev:memory -w server` starts the API on a temporary in-memory database, which is wiped when it stops. Run `npm run dev -w client` in a second terminal.

### Setting up the services

1. **MongoDB Atlas:**
   - Create a free cluster and follow the "Connect" dialog.
   - Create a database user and allow your IP address.
   - Pick **Drivers** and copy the connection string.
   - Put the database name after `.mongodb.net/`, for example `/wheredidit-go?retryWrites=…`.
2. **Cloudinary:**
   - Go to Settings → API Keys and copy the **cloud name**, **API key** and **API secret**. Use a key with permission to upload and delete assets, such as the default *Root* key.
   - On free accounts, turn on **Settings → Security → "Allow delivery of PDF and ZIP files"**. Without it, uploaded PDFs return 401 when opened.
3. **JWT secret:** generate one with:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

### Scripts

Run these from the repository root:

| Command | What it does |
|---|---|
| `npm run dev` | API and client together, with reload |
| `npm run build` | Production build of the client into `client/dist` |
| `npm start` | Start the API |
| `npm test` | Backend test suite, offline, on an in-memory MongoDB |
| `npm run test:api` | Postman collection through Newman, against a running API on :5050 |
| `npm run lint -w client` | Lint the client |

---

## Environment variables

**`server/.env`**

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB connection string, including the database name |
| `JWT_SECRET` | yes | At least 32 random characters |
| `JWT_EXPIRES_IN` | no | Token lifetime, `7d` by default |
| `CLIENT_ORIGIN` | yes in production | Allowed browser origin(s), comma-separated. Defaults to `http://localhost:5173` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | for uploads | Without them, uploads return a clear 503 and everything else works |
| `PORT` | no | `5050` by default |
| `NODE_ENV` | no | `development`, `test` or `production` |
| `TRUST_PROXY` | no | Number of proxies in front of the API. Defaults to 1 in production |

The server validates these on startup and exits with a readable message if one is missing or malformed.

**`client/.env`**

| Variable | Description |
|---|---|
| `VITE_API_URL` | API base URL. Use `/api` locally, or the full Render URL in production, e.g. `https://wheredidit-go-api.onrender.com/api` |

---

## Testing

### Automated backend tests: `npm test`

The suite has 112 tests that run against a throwaway in-memory MongoDB, with Cloudinary and DNS replaced by test doubles, so it needs no credentials or internet. They cover:

| Area | Examples |
|---|---|
| Registration and login | Hashing, duplicate emails, field errors, the same 401 for wrong password and unknown email |
| Auth and protected routes | Missing, tampered, expired, `alg:none` and wrong-secret tokens; deleted users; logout revocation |
| Saving all four types | Links (domain derived, auto-preview), notes, image and PDF uploads |
| Editing and deleting | Partial updates, fields that don't fit the type rejected, type and owner unchangeable, files removed from storage |
| Search and filtering | Text, stemming, partial fallback, `#tag` and `site:`, type, collection and favourite filters, every sort order, pagination, regex escaping |
| Collections | CRUD, case-insensitive unique names, deleting keeps resources |
| Favourites and views | Toggling without changing `updatedAt`, `lastViewedAt` |
| File upload validation | Disallowed types, disguised files, over 10 MB, missing file, malformed multipart, non-ASCII names |
| Ownership and access control | Every route returns 404 for another user's data; search and dashboard are scoped |
| Dashboard statistics | Empty library, counts by type, favourites and collections, per-user scoping |
| Link-preview security | Blocked address ranges, blocked redirects, DNS rebinding, timeouts, size limits, compression bombs, truncated responses, hostile HTML |

### Postman

`docs/postman/WhereDidItGo.postman_collection.json` holds 51 requests and 131 assertions. Each request saves the ids it needs for later ones, so the folders run in order:

1. **Auth:** register, login, me, error cases, and a second user.
2. **Collections:** CRUD, a duplicate name, and another user's access.
3. **Resources:** create every type, upload validation, update, favourite, view, ownership, link preview, and the blocked metadata address.
4. **Search:** keyword, partial, tag, operators, filters with pagination, and cross-user isolation.
5. **Dashboard:** stats, recent, favourites.
6. **Cleanup:** delete the collection and check that its items survive, delete everything, log out, and check the token is rejected.

In Postman, choose **Import**, then pick the collection and `WhereDidItGo.local.postman_environment.json`, and run it with the Collection Runner. To run it from a terminal, start the API and run `npm run test:api`.

The upload requests need Cloudinary credentials on the server, and the link-preview request needs internet access.

---

## API reference

Every response has one of two shapes:

```json
{ "success": true, "data": { }, "meta": { } }
{ "success": false, "error": { "message": "Validation failed", "details": [{ "field": "email", "message": "Enter a valid email address" }] } }
```

All routes except register, login and health need `Authorization: Bearer <token>`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Create an account. Returns `{ user, token }` |
| POST | `/api/auth/login` | Log in. Returns `{ user, token }` |
| GET | `/api/auth/me` | Current user |
| POST | `/api/auth/logout` | Revoke the current token |
| GET | `/api/resources` | List with the same parameters as search |
| GET | `/api/resources/search` | `q`, `type` (comma list), `collectionId` (or `none`), `tags` (comma list), `domain`, `favourite`, `sort` (`relevance`, `newest`, `oldest`, `az`, `za`), `page`, `limit` (up to 100) |
| POST | `/api/resources` | Create a link or note (JSON). Links without `metadata` are previewed automatically |
| POST | `/api/resources/upload` | Create an image or PDF. `multipart/form-data` with `file` plus optional `title`, `description`, `tags` (JSON array), `collectionId`, `isFavourite` |
| POST | `/api/resources/link-preview` | `{ url }` returns `{ title, description, favicon, previewImage, siteName, domain, finalUrl }` |
| GET | `/api/resources/:id` | One resource, with its collection's name |
| PUT | `/api/resources/:id` | Update any of `title`, `description`, `tags`, `collectionId`, `isFavourite`, plus `url` and `metadata` for links or `content` for notes |
| DELETE | `/api/resources/:id` | Delete a resource, and its stored file if it has one |
| PATCH | `/api/resources/:id/favourite` | `{ isFavourite: boolean }` |
| PATCH | `/api/resources/:id/view` | Record a view (`lastViewedAt`) |
| GET | `/api/collections` | List, with `resourceCount` |
| POST | `/api/collections` | `{ name, description? }` |
| GET | `/api/collections/:id` | One collection, with `resourceCount` |
| PUT | `/api/collections/:id` | Rename or re-describe |
| DELETE | `/api/collections/:id` | Delete a collection and detach its resources. Returns `detachedResources` |
| GET | `/api/dashboard/stats` | `{ total, byType, files, favourites, collections }` |
| GET | `/api/dashboard/recent?limit=6` | `{ added, viewed }` |
| GET | `/api/dashboard/favourites?limit=6` | Latest favourites |

**Status codes:**
- `200`, `201`: success.
- `400`: validation failed.
- `401`: not logged in, or the session ended.
- `404`: not found, or not yours.
- `409`: duplicate.
- `413`: file too large.
- `415`: unsupported body encoding.
- `422`: the page for a link preview couldn't be read.
- `429`: rate limited.
- `502`, `503`: file storage failed or isn't configured.

---

## Deployment

The recommended free setup:

- **MongoDB Atlas** for the database.
- **Render** for the API.
- **Vercel** for the frontend.

### 1. Atlas

Under **Network Access**, add `0.0.0.0/0`. Render's free tier doesn't have fixed outgoing IPs, so Atlas has to accept connections from anywhere. The database stays protected by its username and password.

### 2. API on Render

1. Go to https://dashboard.render.com, choose **New → Blueprint**, and connect this GitHub repository. Render reads `render.yaml`.
2. When prompted, fill in `MONGODB_URI`, the three `CLOUDINARY_*` values and `CLIENT_ORIGIN`. Use a placeholder for `CLIENT_ORIGIN` for now and update it after step 3. Render generates `JWT_SECRET` itself.
3. Deploy, then open `https://<your-service>.onrender.com/api/health`. It should return `{"success":true,…}`.

If you'd rather create the service by hand, use **New → Web Service** with:
- Build command: `npm ci --workspace server --include-workspace-root=false --omit=dev`
- Start command: `npm start --workspace server`
- Health check path: `/api/health`
- Environment variables: the ones in `render.yaml`

### 3. Frontend on Vercel

1. Go to https://vercel.com/new and import the repository.
2. Set **Root Directory** to `client`. The framework is detected as Vite, the build command is `npm run build` and the output directory is `dist`.
3. Add the environment variable `VITE_API_URL=https://<your-service>.onrender.com/api`.
4. Deploy. `client/vercel.json` rewrites every path to `index.html`, so deep links like `/collections/…` work after a refresh.

### 4. Connect them

In Render, set `CLIENT_ORIGIN` to your Vercel URL, for example `https://wheredidit-go.vercel.app`, with no trailing slash, and redeploy. To allow preview deployments as well, list several origins separated by commas.

Render's free services sleep after about 15 minutes without traffic, and the first request afterwards takes up to a minute. While that happens the app shows a "waking up the server" message instead of logging you out.

---

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| The dev proxy returns 403 from `AirTunes` | On macOS, AirPlay Receiver uses port 5000. The API defaults to 5050 for this reason; keep it that way or turn off AirPlay Receiver |
| `Invalid environment configuration` on startup | A required variable is missing or malformed. The message names it |
| Uploads return 503 | Cloudinary credentials aren't set on the server |
| Uploads fail with "missing permissions" or "Invalid Signature" | The API key isn't allowed to upload, or the key and secret come from different keys. Copy both from the same row in Cloudinary's API Keys page |
| PDFs upload but return 401 when opened | Turn on **Allow delivery of PDF and ZIP files** in Cloudinary's Security settings |
| Browser shows CORS errors in production | `CLIENT_ORIGIN` on Render must exactly match the site's origin, including `https://` and with no trailing slash |
| A link preview says the site returned 403 | Some sites, such as Medium and Stack Overflow, block automated requests. Save the link anyway and type in the details |
| `MongooseServerSelectionError` | Your IP or Render isn't on Atlas's Network Access list, or the password in the URI needs URL-encoding |

---

## Known limitations

- An item can belong to only one collection.
- Search uses MongoDB's English text index: whole words with stemming, plus a substring fallback. It doesn't do fuzzy matching of typos.
- Link previews depend on the target site allowing automated requests.
- Images in previews are loaded from the original site and can disappear if that site removes them.
- Storage is limited by the Cloudinary plan. Each user is capped at 60 uploads an hour, but there is no total storage quota per user.

## License

[MIT](LICENSE)
