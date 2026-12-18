<p align="center">
  <img src="frontend/public/codecommons-logo.png"
       alt="CodeCommons logo" width="150">
</p>

# CodeCommons

**For anyone, from anywhere, willing to learn.**

CodeCommons is a full-stack programming education
and productivity platform designed to help learners
organize coding projects, understand their mistakes,
practice programming concepts, and track their
individual learning progress.

Rather than automatically correcting mistakes,
CodeCommons encourages independent problem-solving
through explanations, hints, interactive
demonstrations, and focused coding exercises.

## Features

- User registration and session-based authentication
- Learner profiles and personalized appearance settings
- Dark, light, and automatic appearance modes
- Local development account recovery
- Personal projects and code snippet management
- Interactive Python code editor
- Validated Python source file importing
- Unsaved changes protection
- Diagnostic navigation and return-to-code controls
- Static code analysis
- Color-coded diagnostic highlighting
- Progressive explanations, optional hints, and real-world analogies
- Optional hint-first assistance before detailed explanations
- Animated educational code demonstrations
- Eight curated Python practice exercises
- Partial-credit answer validation
- Persistent experience points and learning progress
- Practice history visualization
- Rule-based adaptive practice recommendations
- Private learning journal with six entry categories
- Journal search, filtering, and learning reflection statistics
- Server-side pagination for projects, snippets, journal entries,
  and practice history
- Responsive interface and route-level lazy loading
- Branded loading experience and page transitions

## Diagnostic Categories

| Category | Purpose |
| --- | --- |
| Red | Identify incorrect code |
| Yellow | Identify potential problems |
| Blue | Suggest simpler approaches |
| Purple | Explore learning opportunities |

CodeCommons does not automatically modify
the learner's original code.

## Learning Philosophy

Learning remains a choice.

Learners can request assistance, explore examples,
ignore suggestions, revisit completed exercises,
and practice at their own pace.

Using hints does not reduce earned experience.
Lower subsequent scores do not erase previous
achievements.

## Feedback-Driven Development

Following MVP peer feedback, CodeCommons introduced
a hint-first diagnostic workflow. Learners can request
a small clue before viewing a detailed explanation,
supporting independent problem-solving without making
educational assistance mandatory.

## Application Screenshots

### Authentication

![Authentication](docs/screenshots/01-login.png)

### Project Dashboard

![Project Dashboard](docs/screenshots/02-dashboard.png)

### Interactive Code Workspace

![Interactive Code Workspace](docs/screenshots/03-workspace.png)

### Animated Learning Demonstrations

![Animated Learning Demonstrations](docs/screenshots/04-demonstration.png)

### Practice Mode

![Practice Mode](docs/screenshots/05-practice.png)

### Learning Progress

![Learning Progress](docs/screenshots/06-progress.png)

### Syntax Error Diagnostics

![Syntax Error Diagnostics](docs/screenshots/07-syntax-error.png)

### Personal Learning Journal

![Personal Learning Journal](docs/screenshots/08-journal.png)

### Hint-First Educational Assistance

![Hint-First Educational Assistance](docs/screenshots/09-hint-first.png)

### Light Appearance

![Light Appearance](docs/screenshots/10-light-mode.png)

### Collection Pagination

![Collection Pagination](docs/screenshots/11-pagination.png)

## Technology Stack

### Frontend

- React
- Vite
- React Router
- CodeMirror
- Lucide React
- CSS

### Backend

- Python 3.12
- Flask
- Flask-SQLAlchemy
- Flask-Migrate
- Flask-Login
- Flask-WTF
- PostgreSQL
- Psycopg
- Pipenv
- pytest

## Project Structure

    CodeCommons/
    ├── backend/
    │   ├── app/
    │   │   ├── models/
    │   │   ├── routes/
    │   │   └── services/
    │   ├── migrations/
    │   └── tests/
    ├── frontend/
    │   ├── public/
    │   └── src/
    │       ├── api/
    │       ├── features/
    │       ├── pages/
    │       └── styles/
    └── README.md

## Database Relationships

- A user can own multiple projects.
- A project can contain multiple code snippets.
- A user can maintain multiple private journal entries.
- A user can record multiple practice attempts.

Projects, code snippets, and journal entries support
full create, read, update, and delete operations.

Authenticated API routes enforce resource ownership
on the server.

## API Documentation

See the [REST API reference](docs/API.md) for endpoints,
authentication requirements, pagination, journal filters,
and response conventions.

## Getting Started

Prerequisites:

- Python 3.12
- Pipenv
- Node.js and npm
- PostgreSQL
- Git

### Backend Setup

From the repository root:

    cd backend
    pipenv sync --dev
    cp .env.example .env

Configure the environment variables using
the provided example file.

Create a PostgreSQL database and application
database user with appropriate permissions.

Apply the database migrations:

    pipenv run flask --app app db upgrade

Start the development server:

    pipenv run flask --app app run --debug --host 127.0.0.1 --port 5000

### Frontend Setup

In a separate terminal, from the repository root:

    cd frontend
    npm ci
    npm run dev

Open:

    http://127.0.0.1:5173

### Local Account Recovery

Account recovery uses a local development mail
server rather than a production email provider.

Start the backend with RECOVERY_MAIL_MODE=local
and run the local mail server in another terminal:

    pipenv run python -m aiosmtpd -n -l 127.0.0.1:8025

## Automated Testing

From the backend directory:

    pipenv run python -m pytest -q

CodeCommons has passed 137 automated backend tests.

Automated tests cover authentication, account recovery,
database models, projects, snippets, static analysis,
practice grading, journal functionality, pagination,
validation, and cross-account access restrictions.

From the frontend directory:

    npm run lint
    npm run build

## Security and Privacy

- Password hashing
- Session-based authentication
- CSRF protection
- Account-specific resource ownership
- Expiring, hashed password reset tokens
- Session revocation following password resets
- Static analysis without executing submitted code
- Private practice progress and journal entries
- Python file import validation and server-side request validation
- Validated pagination parameters
- Environment-based application configuration

## Current Limitations

CodeCommons currently supports Python.

Code analysis uses curated rules and Python's
abstract syntax tree rather than an external
generative AI service.

Practice grading evaluates specific structural
requirements and may not recognize every
semantically equivalent solution.

Practice recommendations are based on recorded
exercise performance.

Experience points represent completed learning
activities, not certified programming mastery.

The application is intended for local development
and educational demonstration. Production deployment
requires additional security hardening and email
service configuration.

## Future Development

- Typing Dojo
- Human vs. Machine Arena
- Additional programming languages
- Expanded exercise libraries
- Context-aware AI learning assistance
- More sophisticated adaptive learning

## Author

Abraham Zarate

Software Engineering Project

LinkedIn:
https://www.linkedin.com/in/abraham-zarate-35a451124/
