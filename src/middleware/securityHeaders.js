// middleware/securityHeaders.js
// Adds security‑related HTTP headers for the Playo API (development on localhost).
// In production you may tighten the CSP further.

module.exports = (req, res, next) => {
  // Content Security Policy – allow scripts/styles from self and inline for dev convenience.
  const cspDirectives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-ancestors 'none'",
  ].join('; ');

  res.setHeader('Content-Security-Policy', cspDirectives);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  // Feature-Policy (now Permissions-Policy) – restrict geolocation, camera, microphone.
  res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
  next();
};
