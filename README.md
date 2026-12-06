# Tollwren

A production-style billing and subscription management system built with Node.js and TypeScript.

Designed to handle subscription lifecycles, versioned pricing, billing, entitlements and usage management, with a focus on maintainability, scalability and domain modeling.

## Tech Stack

- Node.js 24
- TypeScript
- Express.js
- PostgreSQL
- Jest
- Swagger / OpenAPI
- Redis (planned)
- RabbitMQ (planned)

## Architecture

Modular Monolith with Domain-Driven Design (DDD) and Clean Architecture.

The architecture emphasizes clear module boundaries, separation of concerns, testability and infrastructure-independent domain logic.

## Getting Started

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

## Development

| Command                | Description                                      |
| ---------------------- | ------------------------------------------------ |
| `npm run dev`          | Start the development server in watch mode       |
| `npm start`            | Start the application                            |
| `npm run typecheck`    | Run TypeScript type checking                     |
| `npm run lint`         | Check for linting issues                         |
| `npm run lint:fix`     | Fix linting issues                               |
| `npm run prettier`     | Check code formatting                            |
| `npm run prettier:fix` | Fix code formatting                              |
| `npm run check`        | Run type checking, linting and formatting checks |
| `npm test`             | Run tests                                        |
| `npm run test:watch`   | Run tests in watch mode                          |
| `npm run db:migrate`   | Execute database migrations                      |

## Project Status

🚧 **Under Construction**

Tollwren is currently under active development. Features, APIs and documentation will evolve as the project progresses.
