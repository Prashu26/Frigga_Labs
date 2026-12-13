/**
 * Parses request inputs with the supplied Zod schemas and stores the parsed
 * values on `request.validated`. Controllers never read raw request data.
 */
export function validate(schemas) {
  return async function validateRequest(request, _response, next) {
    try {
      const validated = {
        params: schemas.params
          ? await schemas.params.parseAsync(request.params)
          : request.params,
        query: schemas.query ? await schemas.query.parseAsync(request.query) : request.query,
        body: schemas.body ? await schemas.body.parseAsync(request.body) : request.body,
      };

      request.validated = validated;
      next();
    } catch (error) {
      next(error);
    }
  };
}
