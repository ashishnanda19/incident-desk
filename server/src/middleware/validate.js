/**
 * Validates parts of the request (body, query, params) against Zod schemas.
 * Parsed and transformed values are stored on req.valid, because Express 5 makes
 * req.query read-only. A ZodError is passed to the error handler, which returns 400.
 */
function validate(schemas) {
  return (req, _res, next) => {
    req.valid = {};

    for (const [part, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[part] ?? {});
      if (!result.success) {
        return next(result.error);
      }
      req.valid[part] = result.data;
    }

    return next();
  };
}

module.exports = validate;
