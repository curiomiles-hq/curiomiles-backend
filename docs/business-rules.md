# Business Rules

Canonical, numbered rules for the Curiomiles backend. A rule is only considered
real when it is enforced in code and covered by a test.

- IDs are permanent. Amend a rule in place; mark retired rules `Superseded by
BR-###`. Never renumber.
- Enforcement belongs in the domain or application layer. HTTP schemas and
  database constraints may duplicate a rule as defense in depth, not as the only
  enforcement.
- Code is the source of truth. If a rule here does not match the code, fix the
  code or the rule and add the missing test in the same change.

## Rules

| ID     | Rule                                                                                                                                            | Enforced in                                                                                                                                                               | Tests                                                                                                       | Status |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------ |
| BR-001 | A user's name is trimmed and must be 2–100 characters after trimming.                                                                           | `src/domain/entities/user.entity.ts` (`User.create`); `src/presentation/http/schemas/user.schemas.ts` (`createUserSchema`)                                                | `tests/unit/application/register-user.use-case.test.ts`; `tests/integration/users.routes.test.ts`           | Active |
| BR-002 | An email is trimmed, lowercased, must match a basic address pattern, and must not exceed 254 characters.                                        | `src/domain/value-objects/email.value-object.ts` (`Email.create`)                                                                                                         | `tests/unit/domain/email.value-object.test.ts`                                                              | Active |
| BR-003 | Email addresses are unique across users, case-insensitively. Registration checks first; the database enforces the same invariant on race.       | `src/application/use-cases/users/register-user.use-case.ts`; `src/infrastructure/database/mongoose/models/user.model.ts` (unique index); repository duplicate-key mapping | `tests/unit/application/register-user.use-case.test.ts`; `tests/integration/users.routes.test.ts`           | Active |
| BR-004 | A plaintext password must be 8–128 characters.                                                                                                  | `src/application/use-cases/users/register-user.use-case.ts`; `src/presentation/http/schemas/user.schemas.ts`                                                              | `tests/unit/application/register-user.use-case.test.ts`; `tests/integration/users.routes.test.ts`           | Active |
| BR-005 | Passwords are stored only as scrypt hashes (`scrypt$salt$key`, 16-byte salt, 64-byte key) and are never returned by any API or DTO.             | `src/infrastructure/crypto/scrypt-password-hasher.ts`; `src/application/mappers/user.mapper.ts`                                                                           | `tests/unit/application/register-user.use-case.test.ts`; `tests/integration/users.routes.test.ts`           | Active |
| BR-006 | Every user id is a server-generated UUID chosen at creation and never reused; the id is persisted as MongoDB `_id`.                             | `src/infrastructure/id/crypto-id-generator.ts`; `src/infrastructure/database/mongoose/mappers/user.mapper.ts`                                                             | `tests/unit/application/register-user.use-case.test.ts` (deterministic fake); integration create/fetch flow | Active |
| BR-007 | The public user representation contains only id, name, email, createdAt, and updatedAt. It never contains the password hash.                    | `src/application/dtos/user.dto.ts`; `src/application/mappers/user.mapper.ts`                                                                                              | `tests/unit/application/register-user.use-case.test.ts`; `tests/integration/users.routes.test.ts`           | Active |
| BR-008 | User listing is paginated: limit defaults to 20, is clamped to 1–100, and offset is clamped to ≥ 0. The response includes total, limit, offset. | `src/application/use-cases/users/list-users.use-case.ts`; `src/presentation/http/schemas/user.schemas.ts`                                                                 | `tests/unit/application/user-queries.use-case.test.ts`; `tests/integration/users.routes.test.ts`            | Active |
| BR-009 | Requesting a user that does not exist fails with `USER_NOT_FOUND` and maps to HTTP 404.                                                         | `src/application/use-cases/users/get-user-by-id.use-case.ts`; `src/presentation/http/middlewares/error-handler.middleware.ts`                                             | `tests/unit/application/user-queries.use-case.test.ts`; `tests/integration/users.routes.test.ts`            | Active |
| BR-010 | Timestamps are generated on creation, stored as dates, and serialized as ISO-8601 strings in API responses.                                     | `src/domain/entities/user.entity.ts` (`User.create`); `src/application/mappers/user.mapper.ts`                                                                            | `tests/unit/application/register-user.use-case.test.ts`; `tests/integration/users.routes.test.ts`           | Active |
| BR-011 | Every API error uses the envelope `{ "error": { "code", "message", "details?" } }` with a stable UPPER_SNAKE_CASE code.                         | `src/presentation/http/middlewares/error-handler.middleware.ts`; `src/presentation/http/middlewares/not-found.middleware.ts`                                              | `tests/integration/users.routes.test.ts`                                                                    | Active |

## Error codes

| Code                          | Raised by                                                         | HTTP status | Meaning                                                     |
| ----------------------------- | ----------------------------------------------------------------- | ----------- | ----------------------------------------------------------- |
| `INVALID_EMAIL`               | `Email.create` (`DomainError`)                                    | 400         | Email is empty, malformed, or longer than 254 characters    |
| `USER_ID_REQUIRED`            | `User.create` (`DomainError`)                                     | 400         | A user was constructed without an id                        |
| `INVALID_USER_NAME`           | `User.create` (`DomainError`)                                     | 400         | Name is outside 2–100 characters after trimming             |
| `USER_PASSWORD_HASH_REQUIRED` | `User.create` (`DomainError`)                                     | 400         | A user was constructed without a password hash              |
| `INVALID_PASSWORD`            | `RegisterUserUseCase` (`ValidationError`)                         | 400         | Password is outside 8–128 characters                        |
| `USER_EMAIL_ALREADY_EXISTS`   | `RegisterUserUseCase`, `MongooseUserRepository` (`ConflictError`) | 409         | The email is already registered                             |
| `USER_NOT_FOUND`              | `GetUserByIdUseCase` (`NotFoundError`)                            | 404         | No user exists with the requested id                        |
| `VALIDATION_ERROR`            | Error middleware (`ZodError`)                                     | 400         | The HTTP payload, query, or params failed schema validation |
| `ROUTE_NOT_FOUND`             | Not-found middleware                                              | 404         | No route matches the request                                |
| `INTERNAL_SERVER_ERROR`       | Error middleware (unknown error)                                  | 500         | Unexpected failure; details are logged, not returned        |

## Rule lifecycle

1. **Propose** — describe the rule, its business justification, and where it
   will be enforced.
2. **Enforce** — implement it in domain/application code and add defense in
   depth where appropriate (HTTP schema, database constraint).
3. **Prove** — add unit tests for the rule and an integration test if the rule
   crosses the HTTP boundary.
4. **Record** — add a row to the table with enforcement and test references.
5. **Change** — amend the row in place. If a rule is removed, set status to
   `Superseded by BR-###` rather than deleting the history.
