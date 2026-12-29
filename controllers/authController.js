const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const { getCookieName, getCookieOptions } = require('../middleware/authMiddleware');

const MESSAGES = {
  registered: 'Account created successfully. Please sign in.',
  logged_out: 'You have been signed out.',
};

// Convert values like "1d", "12h", "30m" into milliseconds for cookie maxAge
function parseExpiryToMs(expiresIn) {
  const value = String(expiresIn || '1d').trim();
  const match = value.match(/^(\d+)([smhd])$/);
  if (!match) {
    return 24 * 60 * 60 * 1000;
  }
  const amount = Number(match[1]);
  const unitMs = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[match[2]];
  return amount * unitMs;
}

// Redirect already signed-in users away from login/register pages
function hasValidSession(req, res) {
  const cookieName = getCookieName();
  const token = req.cookies ? req.cookies[cookieName] : null;
  if (!token) {
    return false;
  }
  try {
    jwt.verify(token, process.env.JWT_SECRET);
    return true;
  } catch (err) {
    res.clearCookie(cookieName, getCookieOptions());
    return false;
  }
}

function showRegister(req, res) {
  if (hasValidSession(req, res)) {
    return res.redirect('/products');
  }
  return res.render('auth/register', {
    title: 'Create Account',
    error: null,
    fieldErrors: {},
    formValues: { username: '' },
  });
}

async function register(req, res, next) {
  try {
    const username = typeof req.body.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body.confirmPassword === 'string' ? req.body.confirmPassword : '';

    const fieldErrors = {};

    if (!username) {
      fieldErrors.username = 'Username is required.';
    } else if (username.length < 3 || username.length > 30) {
      fieldErrors.username = 'Username must be between 3 and 30 characters.';
    } else if (!/^[a-zA-Z0-9._-]+$/.test(username)) {
      fieldErrors.username = 'Use only letters, numbers, dots, underscores, or hyphens.';
    }

    if (!password) {
      fieldErrors.password = 'Password is required.';
    } else if (password.length < 6) {
      fieldErrors.password = 'Password must be at least 6 characters.';
    }

    if (confirmPassword !== password) {
      fieldErrors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).render('auth/register', {
        title: 'Create Account',
        error: 'Please correct the highlighted fields.',
        fieldErrors,
        formValues: { username },
      });
    }

    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(409).render('auth/register', {
        title: 'Create Account',
        error: 'That username is already taken.',
        fieldErrors: { username: 'Choose a different username.' },
        formValues: { username },
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Public registration always assigns 'user' — never accept role from request body
    await User.create({
      username,
      password: hashedPassword,
      role: 'user',
      products: [],
    });

    return res.redirect('/login?msg=registered');
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).render('auth/register', {
        title: 'Create Account',
        error: 'That username is already taken.',
        fieldErrors: { username: 'Choose a different username.' },
        formValues: { username: (req.body.username || '').trim() },
      });
    }
    return next(err);
  }
}

function showLogin(req, res) {
  if (hasValidSession(req, res)) {
    return res.redirect('/products');
  }
  const message = MESSAGES[req.query.msg] || null;
  return res.render('auth/login', {
    title: 'Sign In',
    message,
    error: null,
    fieldErrors: {},
    formValues: { username: '' },
  });
}

async function login(req, res, next) {
  try {
    const username = typeof req.body.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    const fieldErrors = {};
    if (!username) fieldErrors.username = 'Username is required.';
    if (!password) fieldErrors.password = 'Password is required.';

    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).render('auth/login', {
        title: 'Sign In',
        message: null,
        error: 'Please enter both username and password.',
        fieldErrors,
        formValues: { username },
      });
    }

    const user = await User.findOne({ username });
    if (!user) {
      return res.status(401).render('auth/login', {
        title: 'Sign In',
        message: null,
        error: 'Invalid username or password.',
        fieldErrors: {},
        formValues: { username },
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).render('auth/login', {
        title: 'Sign In',
        message: null,
        error: 'Invalid username or password.',
        fieldErrors: {},
        formValues: { username },
      });
    }

    // Sign JWT containing id, username, and role with configured expiry
    const expiresIn = process.env.JWT_EXPIRES_IN || '1d';
    const token = jwt.sign(
      {
        id: user._id.toString(),
        username: user.username,
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn }
    );

    res.cookie(getCookieName(), token, {
      ...getCookieOptions(),
      maxAge: parseExpiryToMs(expiresIn),
    });

    return res.redirect('/products');
  } catch (err) {
    return next(err);
  }
}

function logout(req, res) {
  res.clearCookie(getCookieName(), getCookieOptions());
  return res.redirect('/login?msg=logged_out');
}

module.exports = {
  showRegister,
  register,
  showLogin,
  login,
  logout,
};
