# API Reference

Base endpoints only. Feature endpoints will be documented here as they are
added.

## `GET /health`

Checks that the HTTP process is running. Does not require the database.

**Response `200`**

```json
{
  "status": "ok",
  "service": "curiomiles-backend",
  "timestamp": "2026-12-27T00:00:00.000Z",
  "uptime": 12.34
}
```

## Error envelope

All errors return JSON:

```json
{
  "error": {
    "code": "UPPER_SNAKE_CASE",
    "message": "Human-readable message",
    "details": []
  }
}
```

`details` is optional.

### `404 ROUTE_NOT_FOUND`

```json
{
  "error": {
    "code": "ROUTE_NOT_FOUND",
    "message": "Route GET /missing was not found."
  }
}
```

### `500 INTERNAL_SERVER_ERROR`

```json
{
  "error": {
    "code": "INTERNAL_SERVER_ERROR",
    "message": "An unexpected error occurred."
  }
}
```
