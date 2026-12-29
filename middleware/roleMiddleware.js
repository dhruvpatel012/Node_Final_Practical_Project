// Enforce role-based permissions on the server after authMiddleware has set req.user
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.redirect('/login');
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).render('error', {
        title: 'Access denied',
        statusCode: 403,
        message: 'You do not have permission to perform this action.',
        backUrl: '/products',
        backLabel: 'Back to Products',
      });
    }

    return next();
  };
}

module.exports = { requireRole };
