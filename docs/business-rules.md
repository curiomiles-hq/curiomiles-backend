# Business Rules

Canonical business rules and invariants live here as numbered `BR-###` entries.
The base scaffold contains no feature rules yet. Add the first rule together
with the feature that enforces it.

## Rules

| ID  | Rule                           | Enforced in | Tests | Status |
| --- | ------------------------------ | ----------- | ----- | ------ |
| —   | No feature business rules yet. | —           | —     | —      |

## Error codes

Stable `UPPER_SNAKE_CASE` codes in the base scaffold:

| Code                    | HTTP | Meaning                       | Raised in                                                       |
| ----------------------- | ---- | ----------------------------- | --------------------------------------------------------------- |
| `ROUTE_NOT_FOUND`       | 404  | No route matched the request  | `src/presentation/http/middlewares/not-found.middleware.ts`     |
| `VALIDATION_ERROR`      | 400  | Request failed Zod validation | `src/presentation/http/middlewares/error-handler.middleware.ts` |
| `INTERNAL_SERVER_ERROR` | 500  | Unhandled server error        | `src/presentation/http/middlewares/error-handler.middleware.ts` |

Application error classes also map to fixed statuses: `NotFoundError` → 404,
`ConflictError` → 409, `ValidationError`/`DomainError` → 400,
`AuthenticationError` → 401, `ForbiddenError` → 403,
`ServiceUnavailableError` → 503.
