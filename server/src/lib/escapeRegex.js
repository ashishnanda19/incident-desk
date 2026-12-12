// Escapes characters that have a special meaning in regular expressions, so user
// search text such as "api (v2)" or "c++" is matched literally.
function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = escapeRegex;
