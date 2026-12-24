# Express To-Do API with MongoDB & Mongoose

RESTful to-do API built with Express and Mongoose for persistent MongoDB storage.

## Features

- Connects to local MongoDB (or any URI via `MONGO_URI`) using Mongoose
- `Todo` schema with `title` (required, trimmed, 1–200 chars), `completed` (boolean, default `false`), and automatic `createdAt` / `updatedAt` timestamps
- Full CRUD routes using Mongoose model methods (`find`, `findById`, `create`, `findByIdAndUpdate`, `findByIdAndDelete`)
- Optional filtering via `GET /api/todos?completed=true|false`
- Input validation and centralized error handling (`400`, `404`, `409`, `500`)
- Graceful shutdown closing both HTTP server and MongoDB connection

## Project Structure

```text
.
├── config/
│   └── db.js               # Mongoose connection setup
├── middleware/
│   └── errorHandler.js     # 404 and centralized error handling
├── models/
│   └── Todo.js             # Todo Mongoose schema & model
├── routes/
│   └── todoRoutes.js       # CRUD routes for /api/todos
├── scripts/
│   └── verify-persistence.js # End-to-end restart persistence check
├── app.js                  # Express app configuration
├── server.js               # Entry point (DB connect, listen, shutdown)
├── .env.example            # Example environment variables
└── package.json
```

## Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env` (already provided for local development):

   ```env
   PORT=3000
   MONGO_URI=mongodb://127.0.0.1:27017/todo-api
   ```

3. **Ensure MongoDB is running locally**

   Start your local `mongod` service (or point `MONGO_URI` in `.env` to a MongoDB Atlas cluster).

4. **Start the server**

   ```bash
   npm start
   ```

   For auto-reload during development:

   ```bash
   npm run dev
   ```

## API Endpoints

| Method | Endpoint | Description | Success Status |
| ------ | -------- | ----------- | -------------- |
| `GET` | `/` | Health check | `200 OK` |
| `GET` | `/api/todos` | List all todos (supports `?completed=true\|false`) | `200 OK` |
| `GET` | `/api/todos/:id` | Get a single todo by ID | `200 OK` |
| `POST` | `/api/todos` | Create a new todo (`{ title, completed? }`) | `201 Created` |
| `PUT` | `/api/todos/:id` | Update a todo (`{ title?, completed? }`) | `200 OK` |
| `PATCH` | `/api/todos/:id` | Partially update a todo (`{ title?, completed? }`) | `200 OK` |
| `DELETE` | `/api/todos/:id` | Delete a todo by ID | `200 OK` |

### Example Usage

```bash
# Create a todo
curl -X POST http://localhost:3000/api/todos \
  -H "Content-Type: application/json" \
  -d '{"title":"Buy groceries"}'

# List all todos
curl http://localhost:3000/api/todos

# Update a todo
curl -X PUT http://localhost:3000/api/todos/<TODO_ID> \
  -H "Content-Type: application/json" \
  -d '{"completed":true}'

# Delete a todo
curl -X DELETE http://localhost:3000/api/todos/<TODO_ID>
```

## Error Responses

- `400 Bad Request` — invalid JSON, invalid MongoDB `ObjectId`, missing/invalid fields, or schema validation failure
- `404 Not Found` — todo ID does not exist or route not found
- `409 Conflict` — duplicate resource error
- `500 Internal Server Error` — unexpected server error

## Verify Persistence Across Restarts

With MongoDB running:

```bash
npm run verify
```

This script starts the server, creates a todo, checks error handling, stops the server, starts a new server instance, confirms the todo persisted, updates it, verifies filtered listing, and deletes the test record.
