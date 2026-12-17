const jwt = require('jsonwebtoken');

// Protects a route: the request must carry "Authorization: Bearer <token>".
// If the token is valid we store the user's id on req.userId for the controllers.
function requireAuth(req, res, next) {

  const [scheme, token] = (req.headers.authorization || '').split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.id;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}

module.exports = requireAuth;
