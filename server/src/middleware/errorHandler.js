// Runs when no route matched the request.
function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// Central place that turns any thrown error into a clean JSON response.
// Express 5 forwards errors from async controllers here automatically,
// so controllers don't need try/catch blocks.
function errorHandler(err, req, res, next) {
  // Mongoose schema validation failed (missing field, bad enum, too long...)
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: messages.join('. ') });
  }
  // A value couldn't be converted to the right type (e.g. a bad id)
  if (err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid value for "${err.path}"` });
  }
  // MongoDB unique index violated (duplicate email)
  if (err.code === 11000) {
    return res.status(409).json({ message: 'That value is already in use' });
  }
  // Request body wasn't valid JSON
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body is not valid JSON' });
  }

  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server' });
}

module.exports = { notFound, errorHandler };
