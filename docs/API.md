# CodeCommons API Reference

Base URL: http://127.0.0.1:5000/api

The React development server proxies API requests
through http://127.0.0.1:5173/api.

## Authentication

CodeCommons uses cookie-based sessions.
Protected endpoints require an authenticated user.
State-changing requests require a valid CSRF token
in the X-CSRFToken header.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /health | Application and database health |
| GET | /auth/csrf | Retrieve CSRF token |
| POST | /auth/register | Register an account |
| POST | /auth/login | Authenticate a user |
| GET | /auth/me | Retrieve current user |
| POST | /auth/logout | End current session |
| POST | /auth/forgot-username | Request username recovery |
| POST | /auth/forgot-password | Request password reset |
| POST | /auth/reset-password | Reset password |

## Projects

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /projects | List personal projects (paginated) |
| POST | /projects | Create a project |
| GET | /projects/{project_id} | Retrieve a project |
| PATCH | /projects/{project_id} | Update a project |
| DELETE | /projects/{project_id} | Delete a project |

## Code Snippets

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /projects/{project_id}/snippets | List snippets (paginated) |
| POST | /projects/{project_id}/snippets | Create a snippet |
| GET | /projects/{project_id}/snippets/{snippet_id} | Retrieve a snippet |
| PATCH | /projects/{project_id}/snippets/{snippet_id} | Update a snippet |
| DELETE | /projects/{project_id}/snippets/{snippet_id} | Delete a snippet |

## Code Analysis

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | /analysis | Analyze Python code |

Example JSON request:

    {
      "language": "python",
      "code": "print('Hello')"
    }

Analysis uses Python's abstract syntax tree.
Submitted code is never executed.

## Practice Mode

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /practice | Retrieve exercises and progress |
| POST | /practice/{exercise_id}/attempts | Submit an attempt |
| GET | /practice/history | Retrieve paginated attempt history |

Example practice submission:

    {
      "code": "from math import sqrt\nresult = sqrt(25)",
      "used_hint": false
    }

Exercise ID: understand-imports

Scores are calculated on the server.
Each uniquely completed exercise awards 10 XP.
Using hints does not reduce XP.

## Learning Journal

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /journal | List personal journal entries |
| POST | /journal | Create a journal entry |
| GET | /journal/{entry_id} | Retrieve an entry |
| PATCH | /journal/{entry_id} | Update an entry |
| DELETE | /journal/{entry_id} | Delete an entry |

Example journal submission:

    {
      "title": "Understanding Python loops",
      "category": "breakthrough",
      "content": "Today I understood how iteration works."
    }

Supported categories:

- reflection
- breakthrough
- question
- mistake
- goal
- note

Titles must contain 1-120 characters.
Content must contain 1-20000 characters.

The journal supports optional search and category
query parameters.

Search is case-insensitive and matches journal
titles and content. Search terms are limited
to 200 characters.

Example request:

    GET /journal?page=1&per_page=10&category=breakthrough

Journal responses include a summary object containing
account-wide entry, breakthrough, and question counts,
independent of active filters.

## Pagination

Pagination is available on these authenticated endpoints:

- GET /projects
- GET /projects/{project_id}/snippets
- GET /journal
- GET /practice/history

| Parameter | Default | Valid range |
| --- | --- | --- |
| page | 1 | 1-1000000 |
| per_page | 20 | 1-100 |

Practice history defaults to 30 records per page.

Example request:

    GET /projects?page=2&per_page=10

Collection responses retain their resource array
and include pagination metadata. For example:

    {
      "pagination": {
        "page": 2,
        "per_page": 10,
        "total": 12,
        "pages": 2,
        "has_next": false,
        "has_prev": true
      }
    }

Invalid pagination values return HTTP 400.
Out-of-range pages return an empty resource array.

Pagination totals respect resource ownership
and applicable filters.

Projects, snippets, and journal entries are ordered
by most recently updated records first.

Practice history retrieves the newest page first
and presents each page in chronological order.

## HTTP Status Codes

- 200: Successful request
- 201: Resource or attempt created
- 202: Recovery request accepted
- 204: Resource deleted
- 400: Invalid request or CSRF token
- 401: Authentication required or unsuccessful
- 404: Resource unavailable or not found
- 409: Registration conflict
- 429: Recovery rate limit reached
- 503: Service unavailable

## Resource Ownership

Users may only access their own projects,
snippets, journal entries, and practice progress.

## Limitations

Account recovery uses a local development
mail service.

The analyzer and practice grader use curated
structural rules, not unrestricted code execution
or generative AI.

## Analogy-based educational assistance

The `POST /api/analysis` endpoint includes an `analogy`
string in each diagnostic response.

Analogies provide optional real-world comparisons for
supported Python diagnostic rules and syntax errors.
They are curated educational content, not AI-generated
responses, and do not modify or execute submitted code.

The existing explanation, hint, and example fields
remain unchanged.
