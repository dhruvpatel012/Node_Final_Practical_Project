const jwt = require('jsonwebtoken');
const User = require('../models/userModel');

function getCookieName() {
  return process.env.COOKIE_NAME || 'paperkite_token';
}

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
  };
}

// Verify JWT from the httpOnly cookie and attach req.user for downstream handlers
async function authMiddleware(req, res, next) {
  const cookieName = getCookieName();
  const token = req.cookies ? req.cookies[cookieName] : null;

  if (!token) {
    return res.redirect('/login');
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Fetch current user fields (never password) so deleted accounts lose access immediately
    const user = await User.findById(decoded.id).select('username role');
    if (!user) {
      res.clearCookie(cookieName, getCookieOptions());
      return res.redirect('/login');
    }

    req.user = {
      id: user._id.toString(),
      username: user.username,
      role: user.role,
    };
    res.locals.user = req.user;

    return next();
  } catch (err) {
    // Token is invalid or expired: clear cookie and send the user back to login
    res.clearCookie(cookieName, getCookieOptions());
    return res.redirect('/login');
  }
}

module.exports = authMiddleware;
module.exports.getCookieName = getCookieName;
module.exports.getCookieOptions = getCookieOptions;
