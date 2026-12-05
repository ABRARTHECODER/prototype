# API Contract

> Define the agreed endpoints, request/response schemas, and error formats between `frontend/` and `backend/`.

## Base URL

- Development: `http://localhost:8000`

## Conventions

- Content-Type: `application/json`
- Error Response Shape:
  ```json
  {
    "error": {
      "code": "ERROR_CODE",
      "message": "Human-readable description"
    }
  }
  ```

## Endpoints

### Health Check

- **GET** `/health`
- **Response (`200 OK`)**:
  ```json
  {
    "status": "ok"
  }
  ```

