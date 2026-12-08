const ApiError = require("../utils/ApiError");

/**
 * validate({ body, query, params }) — zod schemas. Parsed (coerced, stripped)
 * values replace the originals so controllers only see validated data.
 */
const validate = (schemas) => (req, res, next) => {
  try {
    for (const key of ["params", "query", "body"]) {
      if (!schemas[key]) continue;
      const result = schemas[key].safeParse(req[key] ?? {});
      if (!result.success) {
        const details = result.error.issues.map((i) => ({ field: i.path.join(".") || key, message: i.message }));
        throw ApiError.badRequest(details[0] ? `${details[0].field}: ${details[0].message}` : "Invalid request", details);
      }
      if (key === "query") req.validatedQuery = result.data;
      else req[key] = result.data;
    }
    next();
  } catch (e) {
    next(e);
  }
};

module.exports = validate;
