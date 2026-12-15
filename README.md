# Flask User Management REST API

A beginner-friendly REST API built with Flask. It supports full CRUD on user records
(GET, POST, PUT, DELETE), stores data in an in-memory dictionary, validates input,
and ships with an interactive dashboard so you can see each request and response live.

## Project structure

```
flask-user-api/
├── app.py                    # API routes, validation, error handlers
├── templates/index.html      # Dashboard page
├── static/style.css          # Dashboard styling
├── static/app.js             # Dashboard logic (fetch calls to the API)
├── tests/test_api.py         # Automated tests (pytest)
├── postman_collection.json   # Import into Postman
├── curl_examples.sh          # Same requests using curl
└── requirements.txt
```

## Setup

```bash
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000 for the dashboard. The API lives under `/api/users`.

## Endpoints

| Method | Path               | Purpose                          | Success |
|--------|--------------------|----------------------------------|---------|
| GET    | `/api/users`       | List users (`?search=`, `?role=`) | 200     |
| GET    | `/api/users/<id>`  | Get one user                     | 200     |
| POST   | `/api/users`       | Create a user                    | 201     |
| PUT    | `/api/users/<id>`  | Update a user                    | 200     |
| DELETE | `/api/users/<id>`  | Delete a user                    | 200     |

Error codes: `400` validation failed, `404` user not found, `405` wrong method, `409` duplicate email.

### User fields

| Field   | Rules                                                  |
|---------|--------------------------------------------------------|
| `name`  | required, text, up to 80 characters                    |
| `email` | required, valid format, unique (case-insensitive)      |
| `role`  | optional: `student`, `developer`, `designer`, `mentor` (default `student`) |
| `age`   | optional: whole number 5–120 or `null`                 |

### Example

```bash
curl -X POST http://127.0.0.1:5000/api/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Ravi Kumar","email":"ravi@example.com","role":"mentor","age":27}'
```

Response (`201 Created`):

```json
{
  "id": 4,
  "name": "Ravi Kumar",
  "email": "ravi@example.com",
  "role": "mentor",
  "age": 27,
  "created_at": "2026-12-15T10:30:00+00:00",
  "updated_at": "2026-12-15T10:30:00+00:00"
}
```

## Testing

```bash
pytest -v                 # automated tests
bash curl_examples.sh     # manual requests (server must be running)
```

For Postman: **Import → postman_collection.json**, then send each request.

## Notes

- Data is stored in a Python dictionary, so it resets when the server restarts.
- To make it permanent, replace the `users` dictionary with SQLite or SQLAlchemy.
- PUT replaces `name` and `email` and updates `role` and `age` when provided.

## Learning outcomes

- Defining REST endpoints with Flask decorators
- Choosing correct HTTP methods and status codes
- Validating JSON input and returning consistent error responses
- Testing an API with pytest, curl, and Postman
