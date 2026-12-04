# Contributing

## Development setup

1. Install Node.js 18 or newer.
2. Copy `backend/.env.example` to `backend/.env`.
3. Set `USE_MOCK_DATA=true` for local development without SQL Server.
4. Run `cd backend && npm install && npm start`.
5. Open `http://localhost:3000`.

## Before submitting changes

- Keep credentials and `.env` files out of commits.
- Use parameterized SQL queries.
- Validate API input on the server.
- Test authentication, dashboard, and affected module endpoints.
- Keep frontend and backend behaviour consistent.

## Commit style

Use concise, descriptive commits such as:

- `feat: add course capacity validation`
- `fix: prevent duplicate student email`
- `docs: improve SQL Server setup guide`
