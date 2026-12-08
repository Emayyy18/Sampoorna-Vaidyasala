# REST API Reference (`/api/v1`)

OpenAPI interactive docs are enabled automatically when `ENVIRONMENT=development` at:
- Swagger UI: `http://127.0.0.1:8000/api/v1/docs`
- OpenAPI JSON export: [openapi.json](./openapi.json)
- Postman Collection: [postman_collection.json](./postman_collection.json)

## Error Contract
All error responses follow:
```json
{
  "code": "SLOT_ALREADY_BOOKED",
  "message": "This consultation slot is no longer available.",
  "details": {},
  "request_id": "req_a1b2c3d4e5f6"
}
```
