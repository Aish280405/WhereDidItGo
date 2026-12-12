# WhereDidItGo

Save it now. Find it when you need it.

WhereDidItGo is a personal digital library. Useful things usually end up scattered across bookmarks, screenshots, downloads and note apps. Here you save links, notes, images and PDFs in one place, organise them with tags and collections, and find them again with one search bar. Paste a link and the app fills in the page's title, description and preview image. Type a few letters of anything you saved and it shows up.

**Live demo:** https://where-did-it-go-nine.vercel.app

Create an account to try it. The API runs on a free plan and sleeps when nobody is using it, so the first request can take up to a minute.

## Features

- Sign up, log in and log out. Your library is private to your account
- Save four kinds of items: links, notes, images and PDFs
- Links are previewed automatically from the page's Open Graph tags, and every field can be edited
- Upload images and PDFs by choosing a file, dragging it in, or pasting a screenshot
- Tags, an optional collection and a favourite star on every item
- One search box across titles, descriptions, note text, tags and website names, with results updating as you type
- Filter by type, collection, favourites, tag or website, and sort by best match, newest, oldest or A to Z
- Collections with descriptions. Deleting a collection keeps the items that were in it
- Favourites, Recently added (grouped by day) and Recently viewed pages
- A dashboard with totals, a breakdown by type, recent items and your collections
- Grid and list views, and it works on phones, tablets and desktops

Search uses ordinary MongoDB text indexes and queries. There is no AI in the app.

## Technologies

| Part | Used |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS, React Router, Axios, Context API, Lucide icons, React Hot Toast |
| Backend | Node.js, Express 5, Zod, Multer, JWT, bcrypt, Helmet, express-rate-limit |
| Database | MongoDB Atlas with Mongoose |
| File storage | Cloudinary |
| Tests | Node test runner, Supertest, mongodb-memory-server, Postman and Newman |
| Hosting | Vercel (frontend) and Render (API) |

## Architecture

```
React app  ->  Express routes  ->  validation  ->  controllers  ->  services  ->  Mongoose  ->  MongoDB
                                                                     |
                                         search, link previews, file storage (Cloudinary)
```

Decisions worth knowing:

- Every query includes the logged-in user's id. Someone else's item or collection returns "not found", as if it didn't exist.
- Search runs on the server. The browser never downloads the whole library to filter it.
- Every request body and query is checked with Zod before it reaches the database. Unknown fields are dropped, so a client can't set things like the owner or the file URL.
- An uploaded file's real type is read from its first bytes, not taken from its name.
- When a link is saved, the server fetches the page itself. It refuses to fetch anything on the server's own network.

```
client/src/
  pages/  components/  layouts/  hooks/  context/  services/  utils/
  components/resources/        cards, previews, filter bar, the Add and Edit form
server/
  routes/  controllers/  models/  middleware/  validators/  config/  utils/
  services/                    business logic: auth, resources, search, collections, storage, link previews
  tests/                       112 automated tests
  scripts/dev-memory.js        runs the API on a temporary in-memory database
docs/postman/                  Postman collection with sample upload files
```

## Data models

| Model | Holds |
|---|---|
| User | name, email, password hash |
| Resource | owner, title, description, type (link, note, image or pdf), URL, note text, file URL, link details (domain, favicon, preview image), file details (name, size, type), tags, collection, favourite, last viewed time |
| Collection | owner, name (unique per user, ignoring case), description |
| RevokedToken | tokens that were logged out. Each is removed automatically once it would have expired |

Every model also records when it was created and last updated. Every index starts with the owner's id. The text index weights titles highest, then tags, website, description and note text.

## API

All routes start with `/api` and, apart from register and login, need a token.

| Area | Routes |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` |
| Resources | `GET`, `POST /resources`, `GET /resources/search`, `GET`, `PUT`, `DELETE /resources/:id` |
| Resource actions | `PATCH /resources/:id/favourite`, `PATCH /resources/:id/view` |
| Files and links | `POST /resources/upload`, `POST /resources/link-preview` |
| Collections | `GET`, `POST /collections`, `GET`, `PUT`, `DELETE /collections/:id` |
| Dashboard | `GET /dashboard/stats`, `GET /dashboard/recent`, `GET /dashboard/favourites` |

Successful responses look like `{ "success": true, "data": … }`. Errors look like `{ "success": false, "error": { "message": … } }` and come with the right status code.

## How the main parts work

### Search

The search box sends what you type to `GET /resources/search` 300 ms after you stop typing. Any older request still in flight is cancelled.

1. `#tag` and `site:website` are taken out of the text and become exact filters.
2. The remaining words go to MongoDB's text index and are ranked by relevance.
3. If no whole word matches, the same words are tried as part-words. Typing "kube" still finds a note about a "Kubernetes migration".
4. Type, collection, favourite, tag and website filters, sorting and paging are added to the same query.

For example, `#frontend site:react.dev hooks` finds items tagged `frontend`, saved from react.dev or one of its subdomains, that mention hooks. The filters are kept in the page address, so a search can be bookmarked and the back button works.

### Link previews

When you paste a link, the server fetches the page. It reads the title, description, image and icon from the Open Graph tags, then from Twitter tags, then from the page's own title and icon. You can change or remove any of them before saving. Because the server is fetching addresses that users type in, it is careful about what it connects to:

- Only normal web addresses (http and https, ports 80 and 443) are fetched.
- Addresses on the server's own network are refused, including localhost, private ranges and the cloud metadata address. This is checked again at the moment of connecting, so a name that later points somewhere private still can't get through.
- Redirects are checked the same way, with at most five.
- Each fetch stops after 8 seconds or 1 MB.

If a site blocks the request, the link still saves and you fill in the details yourself.

### Uploads

Images (JPEG, PNG, GIF, WebP) and PDFs up to 10 MB are accepted. The server checks that the file's contents match its type, so a renamed program is rejected. It also checks the other fields and the chosen collection before sending anything to Cloudinary. If saving the record fails, the uploaded file is deleted again. Deleting an item also deletes its file.

### Sign-in

Passwords are hashed with bcrypt. Logging in gives a JWT. Logging out puts that token on a revoked list, so it stops working at once without signing you out on other devices. Login and registration are rate limited, and a wrong password gives the same answer as an unknown email.

## Setup

You need Node.js 22.12 or newer.

```bash
git clone https://github.com/Aish280405/WhereDidItGo.git
cd WhereDidItGo
npm install
cp server/.env.example server/.env
cp client/.env.example client/.env
```

| Variable (`server/.env`) | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Signs login tokens, at least 32 characters |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image and PDF storage |
| `CLIENT_ORIGIN` | Allowed browser origin, default `http://localhost:5173` |
| `PORT` | API port, default 5050 |

The client has one setting, `VITE_API_URL`, which defaults to `/api`.

Without Cloudinary keys the app still runs. Uploads then show a message saying file storage isn't set up.

## Running the app

```bash
npm run dev                   # API on port 5050, app on http://localhost:5173
```

To try it without a MongoDB account, run these in two terminals. The data is lost when the API stops.

```bash
npm run dev:memory -w server
npm run dev -w client
```

Other commands:

```bash
npm test                      # backend tests, no database or internet needed
npm run test:api              # Postman collection against a running API
npm run build                 # production build of the frontend
npm start                     # start the API
```

The 112 backend tests cover:
- Sign-up, login and logout, and protected routes.
- Saving, editing and deleting all four item types.
- Search, filters, sorting and paging.
- Collections and favourites.
- Upload checks.
- That one user can never reach another user's data.
- The dashboard numbers.
- The link-preview safety rules.

The Postman collection runs the same flows through the real API: 51 requests and 131 checks.

## AI development experience

I used the Code0 VS Code extension for the tasks below and checked its answers against the code.

**1. Understanding the search flow**

- **How Code0 helped:** it walked through `search.service.js` from parsing `#tag` and `site:` to the text search and the partial-match fallback. It worked through `#frontend site:react.dev hooks` step by step and listed 14 edge cases.
- **Outcome:** this was mostly right. One detail was off: Code0 said the fallback matches any of the words, but every word in the query has to appear. No code changed.

**2. Security review of link previews**

- **How Code0 helped:** I asked it to review `metadata.service.js` and `netGuard.js` for SSRF and denial-of-service problems. It went through the address checks, redirects, timeouts and size limits.
- **Outcome:** it found no problems. A few of its line numbers pointed to the wrong file, and it didn't mention the rate limits in the routes. No code changed.

## Known limitations

- An item can be in only one collection.
- Search matches whole words, with English word endings and part-words as a fallback. It doesn't fix typos.
- Some sites, such as Medium and Stack Overflow, block automated requests, so their links get no preview.
- Preview images load from the original site and can disappear if that site removes them.
- There is no password reset, no sharing between users, and no limit on total storage per user.

## Possible next steps

Importing browser bookmarks, items in several collections, bulk select and delete, a text preview of PDF pages, password reset, and per-user storage limits.

## License

[MIT](LICENSE)
