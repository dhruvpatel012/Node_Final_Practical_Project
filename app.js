require('dotenv').config();
const path = require('path');
const express = require('express');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');

const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const categoryRoutes = require('./routes/categoryRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET) {
  console.error('Missing JWT_SECRET in .env');
  process.exit(1);
}

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Core middleware
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// Provide defaults for every template (navbar active link and guest state)
app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  res.locals.user = null;
  next();
});

// Root redirects to catalog (unauthenticated visitors are then redirected to /login)
app.get('/', (req, res) => {
  res.redirect('/products');
});

// Routes
app.use('/', authRoutes);
app.use('/products', productRoutes);
app.use('/categories', categoryRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page not found',
    statusCode: 404,
    message: 'The page you are looking for could not be found.',
    backUrl: '/products',
    backLabel: 'Go to Products',
  });
});

// General error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).render('error', {
    title: 'Something went wrong',
    statusCode: 500,
    message: 'An unexpected server error occurred. Please try again shortly.',
    backUrl: '/products',
    backLabel: 'Go to Products',
  });
});

async function startServer() {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`Paperkite server running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
