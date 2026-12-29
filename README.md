# Paperkite - Desk & Stationery Store

Paperkite is an MVC e-commerce catalog built with Node.js, Express, EJS, MongoDB, and Mongoose. Users can browse, filter, and manage stationery products with JWT cookie authentication and server-enforced role permissions.

## Features

- User registration and sign-in with bcrypt password hashing and `httpOnly` JWT cookies.
- Public registration always assigns the `user` role (never accepted from form input).
- Role-based access control enforced on the server:
  - Logged-in **users** can view all products, filter by category, view categories, add products, view **My Products**, and edit or delete only their own products.
  - **Admins** can also edit or delete any product and create, edit, or delete categories.
- Full CRUD for products and categories using Mongoose `populate()` for `category` and `createdBy`.
- Keeps `User.products` ObjectId references synced when products are created or deleted.
- Query-string category filtering (`/products?category=ID`) with live MongoDB product counts.
- Blocks deleting a category that still has products assigned to it and displays a clear error message.
- Input validation, invalid ObjectId handling, friendly error/404 pages, image fallback placeholders, and a custom delete confirmation dialog.
- Responsive design (360px mobile to desktop) with hamburger navigation and a 4/3/2/1-column product grid.

## Tech Stack

- **Runtime & Framework:** Node.js, Express (CommonJS)
- **Templates:** EJS
- **Database:** MongoDB, Mongoose
- **Auth & Security:** `jsonwebtoken`, `bcryptjs`, `cookie-parser`
- **Other Dependencies:** `body-parser`, `dotenv`, `nodemon` (dev)
- **Frontend:** Plain CSS with CSS custom properties, Google Fonts (`Bricolage Grotesque`, `DM Sans`), vanilla JS

## Folder Structure

```text
paperkite/
├── config/
│   └── db.js                    # MongoDB connection
├── models/                      # Mongoose schemas
│   ├── userModel.js
│   ├── productModel.js
│   └── categoryModel.js
├── controllers/                 # Request handling logic
│   ├── authController.js
│   ├── productController.js
│   └── categoryController.js
├── routes/                      # URL mapping
│   ├── authRoutes.js
│   ├── productRoutes.js
│   └── categoryRoutes.js
├── middleware/
│   ├── authMiddleware.js        # JWT verification
│   └── roleMiddleware.js        # Role-based access
├── views/                       # EJS templates
│   ├── partials/
│   │   ├── navbar.ejs
│   │   └── footer.ejs
│   ├── auth/
│   │   ├── login.ejs
│   │   └── register.ejs
│   ├── products/
│   │   ├── productList.ejs
│   │   ├── myProducts.ejs
│   │   ├── productForm.ejs
│   │   └── productItem.ejs
│   ├── categories/
│   │   └── categoryList.ejs
│   └── error.ejs
├── public/                      # Static files
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── main.js
├── data/
│   └── data.js                  # Starting data
├── app.js                       # Entry point
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Setup Steps

1. Make sure MongoDB is running locally (or provide a reachable MongoDB URI).
2. Copy `.env.example` to `.env` and fill in your values.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Seed the starting admin account, categories, and products (safe to run multiple times):
   ```bash
   npm run data
   ```
5. Start the development server:
   ```bash
   npm run server
   ```
6. Open `http://localhost:3000` in your browser.

## Environment Variables (`.env`)

| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | Port the Express server listens on | `3000` |
| `NODE_ENV` | Runtime mode (`production` sets cookie `secure`) | `development` |
| `MONGO_URI` | MongoDB connection string | `mongodb://localhost:27017/paperkite_store` |
| `JWT_SECRET` | Secret used to sign and verify JWTs | *(long random string)* |
| `JWT_EXPIRES_IN` | JWT lifetime (`s`, `m`, `h`, or `d`) | `1d` |
| `COOKIE_NAME` | Name of the auth cookie | `paperkite_token` |
| `ADMIN_USERNAME` | Username created by `data/data.js` | `admin` |
| `ADMIN_PASSWORD` | Password hashed for the seeded admin account | *(set in `.env`)* |

## Commands

- `npm install` — Install dependencies.
- `npm run data` — Run `data/data.js` to create the admin user and sample categories/products (idempotent).
- `npm run server` — Start `app.js` with `nodemon`.

## Routes

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Redirects to `/products` (which redirects guests to `/login`) |
| `GET` | `/register` | Guest | Render registration form |
| `POST` | `/register` | Guest | Create a new account with role `user` |
| `GET` | `/login` | Guest | Render sign-in form |
| `POST` | `/login` | Guest | Verify credentials, sign JWT, set `httpOnly` cookie |
| `POST` | `/logout` | Any | Clear auth cookie and redirect to `/login` |
| `GET` | `/products` | `user`, `admin` | List all products (supports `?category=ID`) |
| `GET` | `/products/my` | `user`, `admin` | List products created by the logged-in user |
| `GET` | `/products/new` | `user`, `admin` | Render add product form |
| `POST` | `/products` | `user`, `admin` | Create product and add ID to `User.products` |
| `GET` | `/products/:id/edit` | Owner or `admin` | Render edit product form |
| `POST` | `/products/:id` | Owner or `admin` | Update product details |
| `POST` | `/products/:id/delete` | Owner or `admin` | Delete product and remove ID from `User.products` |
| `GET` | `/categories` | `user`, `admin` | View categories; admins also see add/edit form (`?edit=ID`) |
| `POST` | `/categories` | `admin` | Create a new category |
| `POST` | `/categories/:id` | `admin` | Update an existing category |
| `POST` | `/categories/:id/delete` | `admin` | Delete a category (blocked if products exist) |

## JWT Authentication Flow

1. On `POST /login`, `authController.login` checks the password against the bcrypt hash in MongoDB.
2. When valid, it signs a JWT containing `{ id, username, role }` with `JWT_SECRET` and `JWT_EXPIRES_IN`.
3. The token is stored in an `httpOnly`, `sameSite=strict` cookie named by `COOKIE_NAME` (`secure` is enabled when `NODE_ENV=production`).
4. Protected routes run `authMiddleware`, which verifies the cookie token, confirms the user still exists in MongoDB, and attaches `req.user` and `res.locals.user`.
5. If the token is missing, invalid, or expired (or the user no longer exists), the cookie is cleared and the request is redirected to `/login`.
6. Admin-only routes also run `roleMiddleware('admin')` to return a `403` page for non-admin users. Product edit/delete handlers check `createdBy === req.user.id || req.user.role === 'admin'` on the server.
7. `POST /logout` clears the auth cookie and redirects to `/login`.
