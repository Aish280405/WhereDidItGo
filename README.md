# WhereDidItGo

**A personal digital library for links, notes, images and PDFs, with fast server-side search.**
*Save it now. Find it when you need it.*

**Live demo:** https://where-did-it-go-nine.vercel.app
**API:** https://wheredidit-go-api.onrender.com/api/health

> The API runs on a free hosting plan that sleeps when idle, so the first request can take up to a minute. The app shows a "waking up the server" message while it starts.

---

## Overview

People save useful things all over the place: browser bookmarks, screenshots, downloads, note apps. Then they can't find them. WhereDidItGo keeps all of it in one library:

- **Links**, with their title, description, favicon and preview image read automatically from the page
- **Notes** with free-text content
- **Images and PDFs**, stored in Cloudinary

Everything can be tagged, grouped into collections, starred as a favourite and found again through a single search bar.

WhereDidItGo is a traditional full-stack MERN application. Search runs on the server and uses MongoDB text indexes and queries. The app has no AI, embeddings or semantic search.

## Features

| Area | What is implemented |
|---|---|
| **Authentication** | Register, log in and log out with bcrypt-hashed passwords and JWTs. Logging out revokes the token on the server. Frontend routes and every API route are protected, and users can only reach their own data. |
| **Resources** | Create, view, edit and delete all four types. Links are previewed from Open Graph tags, and every extracted field can be edited. Images and PDFs can be uploaded by drag and drop, file picker, or pasting a screenshot. Every item has a title, description, up to 20 tags, an optional collection, a favourite flag and timestamps. |
| **Universal search** | Searches titles, descriptions, note content, tags and domains in MongoDB, ranked by relevance. Filters cover type, collection, favourites, tags and domain. Sorting is newest, oldest, or A to Z and Z to A, with pagination and a 300 ms debounce on input. `#tag` and `site:domain` work as operators, half-typed words still find matches, and matching words are highlighted. |
| **Collections** | Create, rename, describe and delete collections, and view the items in each. Deleting a collection keeps its items and just removes them from it. |
| **Favourites and recent** | A Favourites page, a Recently added timeline grouped by day, and Recently viewed items tracked with `lastViewedAt`. |
| **Dashboard** | Totals for all items, links, notes, images and PDFs and favourites, plus a breakdown by type, recent items and collections. All figures come from MongoDB aggregation. |
| **Interface** | A sidebar layout with a prominent search bar and an Add dialog. Grid and list views, with a different preview for each type. It works on phones, tablets and desktops. Loading, empty, no-results and error states, confirmation dialogs and toasts. Keyboard shortcuts: `/` or `⌘K` for search and `N` to add. |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS v4, React Router, Axios, Lucide React, React Hot Toast |
| Backend | Node.js, Express 5, Mongoose, Zod, Multer, jsonwebtoken, bcrypt, Helmet, express-rate-limit |
| Database and storage | MongoDB Atlas, Cloudinary |
| Testing | Node test runner, Supertest, mongodb-memory-server, Postman and Newman |
| Hosting | Vercel (frontend), Render (API) |

## Architecture

The repository is an npm workspaces monorepo. On the server, each request goes through **route → middleware (auth, Zod validation) → controller → service → model**. Controllers only handle HTTP, services hold the business logic, and one error handler formats every failure the same way.

```
WhereDidItGo/
├── client/src/
│   ├── components/    ui/ (Button, Modal, Menu…), resources/ (cards, previews, filters, Add/Edit form), collections/
│   ├── pages/         Dashboard, Library, Favourites, Recent, Collections, Collection, Resource, Settings, Login, Register
│   ├── layouts/       App shell (sidebar and top bar) and auth layout
│   ├── context/       Auth, library-change notifications, the shared Add/Edit dialog
│   ├── hooks/         useAsync (cancellable requests), useDebounce, resource and collection actions
│   ├── services/      Axios client and one module per API area
│   └── utils/
├── server/
│   ├── config/        Environment validation, MongoDB, Cloudinary
│   ├── routes/  controllers/  services/  models/  validators/  middleware/  utils/
│   └── tests/         112 automated tests
└── docs/postman/      Postman collection and sample files
```

### Data model

| Model | Fields |
|---|---|
| User | `name`, `email` (unique), `password` (bcrypt hash, never returned), timestamps |
| Resource | `userId`, `title`, `description`, `type` (`link`, `note`, `image` or `pdf`), `url`, `content`, `fileUrl`, `metadata` (`domain`, `favicon`, `previewImage`, file name, size and type), `tags`, `collectionId`, `isFavourite`, `lastViewedAt`, timestamps |
| Collection | `userId`, `name` (unique per user, ignoring case), `description`, timestamps |

A fourth, small `RevokedToken` model stores logged-out tokens. Its TTL index deletes each entry once the token would have expired anyway.

Every index starts with `userId`, so each query only reads the current user's data. Separate compound indexes cover the type, collection, favourite, recently viewed, tag and domain views. A weighted text index covers title, tags, domain, description and note content.

## Key implementation decisions

**Search runs entirely in MongoDB.**
- `GET /api/resources/search` first takes `#tag` and `site:domain` out of the query and turns them into exact filters.
- The remaining words go through `$text`, ranked by `textScore`.
- If no whole word matches, the same words run as an escaped, case-insensitive substring match, so results still appear while a word is half typed.
- Filters, sorting and pagination are applied in the same query, and the response reports which mode was used.
- The text index is prefixed by `userId`, so MongoDB will not run a text search without the user's id. Search can't leak across accounts.

**Ownership is checked everywhere.**
- Every lookup includes the authenticated user's id.
- Another user's resource or collection returns 404, as if it didn't exist, which also hides whether it exists.
- An item can't be placed in another user's collection.
- Zod strips unknown fields, so clients can't set `userId`, `type` or `fileUrl`.

**Uploads are validated by content, not just by name.**
- Multer accepts one file of up to 10 MB.
- The server reads the file's first bytes to confirm it really is a JPEG, PNG, GIF, WebP or PDF, and that this matches the declared type.
- Text fields and collection ownership are checked before anything is sent to Cloudinary.
- If saving the record fails, the stored file is deleted. Deleting an item also deletes its file.

**Link previews are protected against server-side request forgery.** The server fetches pages on users' behalf, so:
- It only allows http and https on ports 80 and 443.
- It refuses localhost, private and link-local ranges (including the cloud metadata address), and their IPv6 forms.
- The address check runs inside the DNS lookup the socket uses, so a hostname can't pass validation and then resolve to an internal address (DNS rebinding).
- Every redirect is checked again, with a maximum of five.
- Each fetch has an 8 second deadline and reads at most 1 MB.
- Pages are parsed with a linear-time scanner, so hostile HTML can't stall the server.

**Other safeguards.**
- bcrypt at cost 12. Login takes the same time whether or not the email exists.
- The JWT algorithm is pinned to HS256.
- Login and registration are rate limited, and so are previews, saving and uploads.
- Helmet sets security headers, and CORS allows only the frontend's origin.
- Environment variables are validated at startup, and no secrets are sent to the frontend.

**Frontend data flow.**
- Library filters live in the URL, so views can be bookmarked and the back button works.
- Requests go through a small `useAsync` hook that cancels outdated requests, so a slow search response can never replace a newer one.
- After a change anywhere in the app, such as deleting an item from a card, whatever is on screen fetches fresh data.

## API

All responses use `{ success: true, data, meta? }` or `{ success: false, error: { message, details? } }`, with matching HTTP status codes (400, 401, 404, 409, 413, 422, 429 and so on). Every route except register and login needs `Authorization: Bearer <token>`.

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me` · `POST /api/auth/logout` |
| Resources | `GET /api/resources` · `GET /api/resources/search` · `POST /api/resources` · `GET /api/resources/:id` · `PUT /api/resources/:id` · `DELETE /api/resources/:id` · `PATCH /api/resources/:id/favourite` · `PATCH /api/resources/:id/view` |
| Uploads and previews | `POST /api/resources/upload` (multipart, images and PDFs) · `POST /api/resources/link-preview` |
| Collections | `GET /api/collections` · `POST /api/collections` · `GET /api/collections/:id` · `PUT /api/collections/:id` · `DELETE /api/collections/:id` |
| Dashboard | `GET /api/dashboard/stats` · `GET /api/dashboard/recent` · `GET /api/dashboard/favourites` |

Search accepts these query parameters:
- `q`: keywords, with `#tag` and `site:domain` operators
- `type`: a comma-separated list
- `collectionId`, or `none` for items not in a collection
- `tags`, `domain` and `favourite`
- `sort`: `relevance`, `newest`, `oldest`, `az` or `za`
- `page` and `limit`

## Testing

**Automated backend tests.** Run them with `npm test`. There are 112 tests, and they run offline against an in-memory MongoDB, so they need no credentials. They cover:
- Registration and login.
- Protected routes, including tampered, expired and `alg:none` tokens, and logout revocation.
- Saving all four types, editing and deleting.
- Search, filters, sorting and pagination.
- Collections, including deletion keeping their items.
- Favourites and view tracking.
- Upload validation: wrong types, disguised files, oversized and malformed uploads.
- Ownership on every route.
- Dashboard statistics.
- The link-preview safeguards: blocked addresses and redirects, timeouts, size limits and hostile pages.

**Postman.** `docs/postman/WhereDidItGo.postman_collection.json` holds 51 requests and 131 assertions. It runs the full workflow in order: sign-up, collections, every resource type including uploads, search, the dashboard, access checks with a second account, and cleanup. Import it into Postman, or run `npm run test:api` from a terminal while the API is running.

**Manual end-to-end checks.** Every page was tested in a browser at phone, tablet and desktop widths, using real uploads to Cloudinary and real link previews. The production build was also tested against MongoDB Atlas.

## Running locally

You need Node.js 22.12 or later.

```bash
git clone https://github.com/Aish280405/WhereDidItGo.git
cd WhereDidItGo
npm install
cp server/.env.example server/.env    # add MongoDB, JWT and Cloudinary values
cp client/.env.example client/.env
npm run dev                           # API on http://localhost:5050, app on http://localhost:5173
```

**Without a database account:** run `npm run dev:memory -w server` and `npm run dev -w client` in two terminals. The API then uses a temporary in-memory database that is wiped when it stops. Image and PDF uploads still need Cloudinary credentials.

| Variable (`server/.env`) | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | At least 32 random characters |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | File storage (optional for trying the app) |
| `CLIENT_ORIGIN` | Allowed frontend origin. Defaults to `http://localhost:5173` |

The client's only setting is `VITE_API_URL`, which defaults to `/api`. In development, Vite proxies that path to the API.

## Limitations and future work

- An item can belong to only one collection. Supporting several would mean a many-to-many relation.
- Text search matches whole words with English stemming, plus a substring fallback. It doesn't correct typos.
- Some websites block automated requests, so they can't be previewed. The link still saves, and the user can type in the details.
- Preview images load from the original site and can disappear if that site removes them.
- Possible next steps: bulk actions, import from browser bookmarks, a text preview of PDF pages, and per-user storage quotas.

## Author

Aishwaryaa ([@Aish280405](https://github.com/Aish280405))

Licensed under the [MIT License](LICENSE).
