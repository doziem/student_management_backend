# Student Management Backend

This guide describes the backend as it is currently implemented. It covers
local setup, deployment configuration, the API, access rules, and the database
model. It does not describe frontend behavior.

## Contents

- [Overview](#overview)
- [Technology and architecture](#technology-and-architecture)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Database and migrations](#database-and-migrations)
- [Authentication and authorization](#authentication-and-authorization)
- [API conventions](#api-conventions)
- [API reference](#api-reference)
- [Academic data model](#academic-data-model)
- [Errors and validation](#errors-and-validation)
- [Tests](#tests)
- [Deployment](#deployment)
- [Current behavior and limitations](#current-behavior-and-limitations)

## Overview

The service is a JSON REST API for managing users, students, teachers, classes,
subjects, class enrollment, subject selections, and student results. It
provides role-aware access for admins, teachers, and students.

The backend runs as a single Express application and stores persistent data in
MySQL or TiDB Cloud. Database migrations are in `db/migrations`; the migration
runner tracks applied files in the `schema_migrations` table.

## Technology and architecture

- Node.js (the Docker image uses Node 20) and Express 5
- MySQL 8 or TiDB Cloud, accessed through `mysql2/promise`
- Zod request-body validation
- JWT bearer-token authentication
- `bcryptjs` password hashing
- Docker Compose for a local MySQL, phpMyAdmin, and application stack

The source is organized by responsibility:

| Directory | Purpose |
| --- | --- |
| `src/config` | Environment loading and database pool/transaction setup |
| `src/routes` | HTTP paths, authentication, role guards, and body schemas |
| `src/controller` | HTTP status codes and JSON response envelopes |
| `src/service` | Business rules, validation, and access checks |
| `src/repository` | Parameterized SQL queries and writes |
| `src/model` | Zod request schemas |
| `src/middleware` | JWT authentication and role authorization |
| `src/util` | Validation, errors, responses, logging, and search helpers |
| `src/scripts` | Admin seeding and generated student/staff identifiers |
| `db/migrations` | Ordered SQL schema/data migrations |
| `test` | Node test-runner unit and optional database-backed tests |

Routes are mounted at `/auth`, `/students`, `/teachers`, `/classes`,
`/subjects`, and `/results`. Health endpoints are mounted at `/health`.

## Getting started

### Prerequisites

- Node.js 20 or a compatible later release
- npm
- Docker Desktop with Compose, or a separately running MySQL/TiDB database

Install dependencies:

```sh
npm ci
```

Create a local `.env` file containing the database settings and `JWT_SECRET`
described in [Configuration](#configuration). `.env` is ignored by Git and
must not be committed.

To run MySQL, phpMyAdmin, and the API with Compose, make sure the Compose
variables described below are set in `.env`, then run:

```sh
docker compose up -d
```

Compose starts the API after MySQL reports healthy. The Docker image runs
migrations before starting the server. The API is available at
`http://localhost:3000` by default, and phpMyAdmin at `http://localhost:8080`.

To run the application directly on the host instead:

```sh
npm run migrate
npm run dev
```

`npm start` starts the production server but does not run migrations. When
running outside Docker, apply migrations first. The default application port is
3000.

Check that the web process is responding:

```sh
curl http://localhost:3000/health
```

`GET /health` runs `SELECT 1` against the configured database. It returns HTTP
200 when the database is reachable and HTTP 503 when the check fails.
`GET /health/live` checks only that the HTTP server is responding.

### Create the first admin

Public registration supports student and teacher accounts, not admins. Create
the initial administrator with:

```sh
npm run seed:admin
```

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` temporarily in the command environment
or `.env`, along with the normal database configuration. The script hashes the
password before storing it. If that email already belongs to an active admin,
the script makes no changes. It does not promote or modify an existing
non-admin or disabled account. Remove the seed credentials from the environment
after use.

## Configuration

`src/config/env.js` requires the selected database credentials and `JWT_SECRET`
when the server starts. `DB_PROVIDER` defaults to `mysql`.

### MySQL

| Variable | Required | Description |
| --- | --- | --- |
| `DB_PROVIDER` | No | `mysql` or `tidb`; defaults to `mysql`. |
| `MYSQL_HOST` | Yes | MySQL hostname. Use `mysql` from the Compose app container and typically `127.0.0.1` from the host. |
| `MYSQL_PORT` | Yes | MySQL port; Compose defaults to 3306. |
| `MYSQL_USER` | Yes | Application database user. |
| `MYSQL_PASSWORD` | Yes | Application database password. |
| `MYSQL_DATABASE` | Yes | Database name; Compose defaults to `student_management`. |
| `MYSQL_SSL` | No | For MySQL only, `true` enables verified TLS; `false` or unset disables it. Other values fail startup. |

Docker Compose also requires `MYSQL_ROOT_PASSWORD` for the database container.
The Compose file supplies the application container's MySQL settings. It uses
`MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DATABASE` for the application user
and database.

### TiDB Cloud

Set `DB_PROVIDER=tidb` and configure the TiDB Cloud connection values:

| Variable | Required | Description |
| --- | --- | --- |
| `TIDB_HOST` | Yes | TiDB Cloud host. |
| `TIDB_PORT` | Yes | Port from the TiDB Cloud connection instructions, commonly 4000. |
| `TIDB_USERNAME` | Yes | Full TiDB username, including any prefix supplied by TiDB. |
| `TIDB_PASSWORD` | Yes | TiDB password. |
| `TIDB_DATABASE` | Yes | Existing database/schema name. |
| `CA_CERTIFICATE_PATH` | No | Path to a PEM CA certificate used instead of Node's default root certificates. |

TiDB connections always enable TLS and verify the certificate and server
identity. MySQL connection settings are ignored when the provider is TiDB.

### Application and optional values

| Variable | Required | Description |
| --- | --- | --- |
| `JWT_SECRET` | Yes | Secret used to sign and verify JWTs. Use a long, random value. |
| `JWT_EXPIRES_IN` | No | Token lifetime understood by `jsonwebtoken`; defaults to `8h`. |
| `PORT` | No | HTTP port; defaults to `3000`. |
| `CORS_ORIGIN` | No | Comma-separated allowed browser origins. |
| `ADMIN_EMAIL` | Only for seeding | Email used by `npm run seed:admin`. |
| `ADMIN_PASSWORD` | Only for seeding | Password used by `npm run seed:admin`. |

The application pool waits for connections and has a maximum of 10 connections.
Database queries use parameter placeholders for user-supplied values.

## Database and migrations

The migration runner applies `.sql` files in lexicographic order and records
each successful filename in `schema_migrations`. Re-running `npm run migrate`
skips already-applied files. Migrations change schema and, in some cases,
backfill data; they do not copy data from another database.

| Migration | Purpose |
| --- | --- |
| `001_create_users.sql` | User identities, roles, password hashes, and active state |
| `002_create_teachers.sql` | Teacher profile and unique staff number |
| `003_create_students.sql` | Student profile and unique admission number |
| `004_create_classes.sql` | Classes, academic years, and optional form teacher |
| `005_create_subjects.sql` | Subject catalogue |
| `006_create_class_subjects.sql` | Assign subjects and teachers to classes |
| `007_create_enrollments.sql` | Student membership of a class |
| `008_create_results.sql` | Individual student subject scores |
| `009_add_class_subject_term.sql` | Add term-specific class subject assignments |
| `010_drop_class_subject_unique.sql` | Replace the earlier class-subject uniqueness rule |
| `011_copy_class_subject_terms.sql` | Copy previous assignments into second and third terms |
| `012_add_subject_term.sql` | Add the subject's own term field |
| `013_create_student_subjects.sql` | Create per-enrollment subject selections |
| `014_preserve_student_subjects.sql` | Backfill selections from class assignments and existing results |

For TiDB, migration 009 uses a dedicated compatibility implementation in
`db/tidbMigration009.js`. The migration runner applies that implementation for
TiDB, then records migration 009 as applied.

`db/schema.sql` is a consolidated schema reference. For a database that is
already in use, use the migration runner and back up data before deploying
schema changes.

## Authentication and authorization

Protected endpoints require:

```http
Authorization: Bearer <token>
```

`POST /auth/login` returns a JWT. Passwords are hashed with bcrypt using 12
rounds. For every protected request, middleware verifies the token, loads the
current user record, and rejects missing or disabled accounts. Role permissions
use the loaded database user.

| Role | Access summary |
| --- | --- |
| Admin | Read all classes, subjects, results, and student enrollments; manage classes and subjects; assign class subjects; enroll students; read active teacher/student lists. |
| Teacher | Read all classes and class subject assignments; read subjects assigned to them; read results for class-subject-term assignments they teach; create, update, and delete results within those assignments. |
| Student | Read all classes and class subject assignments; read their own enrollments, selected subjects, and results; enroll themselves in a class and select subjects for an active enrollment. |

Class reads require authentication but are not limited to a user's assigned or
enrolled classes. Subject and result reads remain role-scoped. Student
enrollment routes also verify that a student can access only their own
enrollment records unless the caller is an admin.

`POST /auth/register` is public and accepts either a student or teacher role.
There is no public admin registration. In the current route configuration, the
profile and password-change service functions are not mounted as HTTP endpoints.

## API conventions

- Base URL examples below assume `http://localhost:3000`.
- All request and response bodies use JSON unless an endpoint returns `204`.
- Numeric IDs and scores must be JSON numbers where the schema expects numbers;
  numeric strings are not coerced.
- Request schemas are strict: unexpected object properties are rejected.
- `first`, `second`, and `third` are the supported terms.
- Search uses `?search=<text>`, is trimmed and limited to 100 characters.
  Search matches class name/year, subject name/code, or result subject/class,
  academic year, student name/admission number, exam type, term, or score.
  Search wildcard characters are escaped; case sensitivity follows the
  database collation.
- Every endpoint that returns a collection supports `page` and `limit`.
  Defaults are `page=1` and `limit=20`; `limit` cannot exceed 100. Both values
  must be positive integers. Invalid values return `400`.
- `?term=first` is supported on `GET /subjects`.

Successful read responses are wrapped by resource name, such as
`{"classes":[...]}`, `{"subjects":[...]}`, and `{"results":[...]}`. Create
responses use the singular resource name, such as `{"student":{...}}` or
`{"result":{...}}`. `204 No Content` responses have no JSON body.

Paginated collection responses retain their existing resource key and add
metadata:

```json
{
  "classes": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3
  }
}
```

`total` is the number of matching records before pagination. `totalPages` is
zero when there are no matching records. A page beyond the last page returns
an empty collection with the same total metadata. For example,
`GET /results?search=math&page=2&limit=10`.

## API reference

### Authentication endpoints

#### `POST /auth/register`

Creates a student or teacher account. The selected role determines the required
profile fields. Admission and staff numbers are generated by the server; clients
do not need to supply them.

Student request:

```json
{
  "email": "student@example.com",
  "password": "at-least-8-characters",
  "role": "student",
  "first_name": "Ari",
  "last_name": "Example",
  "gender": "female",
  "date_of_birth": "2010-03-15",
  "guardian_name": "Parent Example",
  "guardian_phone": "+10000000000",
  "address": "Example address"
}
```

Teacher request:

```json
{
  "email": "teacher@example.com",
  "password": "at-least-8-characters",
  "role": "teacher",
  "first_name": "Taylor",
  "last_name": "Example",
  "phone": "+10000000000",
  "qualification": "B.Ed."
}
```

Returns `201` with `{ "student": ... }` or `{ "teacher": ... }`. Optional student
fields are `gender` (`male`, `female`, `others`), `date_of_birth` (ISO date),
guardian name/phone, and address. Optional teacher fields are phone and
qualification. Duplicate email returns `409`.

#### `POST /auth/login`

Request:

```json
{
  "email": "student@example.com",
  "password": "at-least-8-characters"
}
```

Returns `{ "token": "...", "user": { "id": 1, "email": "...", "role": "student" } }`.
Invalid credentials return `401`; a disabled account returns `403`.

#### `GET /health`

Does not require authentication. Runs `SELECT 1` against the configured
database. Returns HTTP 200 with `{"success":true,"data":{"status":"ok","database":"connected"}}`
when the query succeeds, or HTTP 503 with
`{"success":false,"message":"Database unavailable"}` if it fails. Database
failure details are written to the server log, not exposed to the caller.

#### `GET /health/live`

Does not require authentication and does not query the database. Returns HTTP
200 when the application process can serve requests. Use `/health/live` for
liveness checks and `/health` for database-aware readiness checks.

### Classes

All class reads require a valid authenticated user. All roles can read all
classes and their class-subject assignments.

| Method and path | Access | Behavior |
| --- | --- | --- |
| `GET /classes?search=<text>&page=1&limit=20` | Admin, teacher, student | List all classes; optional search by class name or academic year. |
| `GET /classes/:id` | Admin, teacher, student | Read one class. |
| `GET /classes/:id/subjects?page=1&limit=20` | Admin, teacher, student | List the class's subject, term, and teacher assignments. |
| `POST /classes` | Admin | Create a class. |
| `PUT /classes/:id` | Admin | Update class name, year, and optional form teacher. |
| `DELETE /classes/:id` | Admin | Delete a class. |
| `PUT /classes/:id/subjects/:subjectId` | Admin | Assign or replace the teacher for a class-subject-term. |

Create/update class body:

```json
{
  "name": "Year 7",
  "academic_year": "2026/2027",
  "form_teacher_id": 1
}
```

`form_teacher_id` may be omitted or set to `null`. Class name and year must be
non-empty strings. A class name/year pair is unique. The academic year cannot
be changed while the class has active enrollments.

Subject assignment body:

```json
{
  "teacher_id": 1,
  "term": "first"
}
```

Assignment is unique by class, subject, and term. Repeating the request replaces
the assigned teacher for that term. Missing class, subject, or teacher returns
`404`.

### Subjects

| Method and path | Access | Behavior |
| --- | --- | --- |
| `GET /subjects?term=first&search=<text>&page=1&limit=20` | Admin, teacher, student | List subjects visible to the role; optional term, search, and pagination filters. |
| `GET /subjects/:id` | Admin, teacher, student | Read one subject only if visible to the role. |
| `POST /subjects` | Admin | Create a subject. |
| `PUT /subjects/:id` | Admin | Update a subject. |
| `DELETE /subjects/:id` | Admin | Delete a subject. |

Create/update body:

```json
{
  "name": "Mathematics",
  "code": "MTH",
  "term": "first"
}
```

Codes are converted to uppercase. Name and code are unique. The subject's
`term` field is separate from class-subject assignment terms; class assignments
may associate the subject with each of the three terms.

Visibility:

- Admins see all subjects. When a term filter is supplied, admins see subjects
  assigned to at least one class in that term.
- Students see subjects they selected in their own enrollments. A term filter
  applies to the selected-subject term.
- Teachers see subjects assigned to them. A term filter applies to the
  class-assignment term.

### Students and enrollments

| Method and path | Access | Behavior |
| --- | --- | --- |
| `GET /students?page=1&limit=20` | Admin | List active students (ID, admission number, first name, last name). |
| `GET /students/:studentId/enrollments?page=1&limit=20` | Admin or owning student | List that student's class enrollments, including status. |
| `POST /students/:studentId/enrollments` | Admin or owning student | Enroll the student in a class. |
| `GET /students/:studentId/enrollments/:enrollmentId/subjects?page=1&limit=20` | Admin or owning student | List subjects selected for that enrollment. |
| `GET /students/:studentId/enrollments/:enrollmentId/available-subjects?page=1&limit=20` | Admin or owning student | List assigned class subjects not yet selected; enrollment must be active. |
| `POST /students/:studentId/enrollments/:enrollmentId/subjects` | Admin or owning student | Select an assigned subject and term for an active enrollment. |

Create class enrollment body:

```json
{
  "class_id": 1
}
```

Returns `201` with an enrollment ID, student ID, class ID, and active status.
A student may have at most one active class enrollment per academic year.
Trying to create a second active enrollment for that year returns `409`.

Select an assigned subject body:

```json
{
  "subject_id": 1,
  "term": "first"
}
```

Returns `204`. The subject and term must be assigned to the enrollment's class,
and the class enrollment must be active. A repeated selection returns `409`;
an unassigned subject/term or inactive enrollment returns `404`.

Subject selections are a separate relationship from class membership. The
`available-subjects` endpoint lists class assignments that a student could
select. A student's selected-subject list records the selections/backfilled
historical data; it is not required for a teacher to record a class-assigned
subject result.

### Teachers

| Method and path | Access | Behavior |
| --- | --- | --- |
| `GET /teachers?page=1&limit=20` | Admin | List active teachers (ID, staff number, first name, last name). |

Teacher accounts are created through `POST /auth/register` with role `teacher`.
Staff numbers are generated by the backend.

### Results

| Method and path | Access | Behavior |
| --- | --- | --- |
| `GET /results?search=<text>&page=1&limit=20` | Admin, teacher, student | List results visible to the caller. |
| `GET /results/:id` | Admin, teacher, student | Read one result if visible to the caller. |
| `GET /results/options?page=1&limit=20` | Teacher | List class/enrollment/subject/term choices for results. |
| `POST /results` | Teacher | Record an individual student's result for an assigned class subject. |
| `PUT /results/:id` | Teacher | Update a result when assigned to both its current and target class-subject-term. |
| `DELETE /results/:id` | Teacher | Delete a result when currently assigned to that result's class-subject-term. |

Create/update body:

```json
{
  "enrollment_id": 12,
  "subject_id": 3,
  "term": "first",
  "exam_type": "test",
  "score": 78,
  "max_score": 100,
  "remarks": "Good progress"
}
```

`exam_type` is `assignment`, `test`, or `exam`. `max_score` defaults to 100 and
must be positive; `score` must be between zero and `max_score`. Remarks are
optional, nullable, and limited to 255 characters. `recorded_by` is not needed
from clients; the authenticated teacher ID is recorded by the service.

The enrollment must belong to a class where the teacher is assigned the
specified subject and term. The database permits one result per student
enrollment, subject, term, and exam type; attempting a duplicate returns `409`.
An invalid assignment/enrollment combination returns `404`.

Visibility:

- Admins can read all results but cannot create, update, or delete results.
- Students can read results attached to their own student enrollments.
- Teachers can read results for class-subject-term assignments they currently
  teach. A teacher must be assigned to both the existing and new assignment
  when updating a result.

`GET /results/options` returns one choice per class enrollment and
class-subject-term taught by the teacher, with student and class details. It
does not require the student to have separately selected the subject.

## Academic data model

The principal relationships are:

```text
users ──1:1── students
users ──1:1── teachers
teachers ──1:N── classes (optional form teacher)
classes ──N:M── subjects, through class_subjects (with teacher and term)
students ──N:M── classes, through enrollments (with status)
enrollments ──N:M── subjects, through student_subjects (with term)
enrollments ──1:N── results (each result also references a subject and term)
```

| Table | Meaning and key constraints |
| --- | --- |
| `users` | Login identity, unique email, password hash, role (`admin`, `teacher`, `student`), and active flag. |
| `students` | Student profile, unique user link and generated unique admission number. |
| `teachers` | Teacher profile, unique user link and generated unique staff number. |
| `classes` | Class name and academic year are unique together; an optional form teacher references a teacher. |
| `subjects` | Catalogue with unique name/code and a term field. |
| `class_subjects` | Assigns a subject and teacher to a class for a term; unique by class, subject, and term. |
| `enrollments` | Student/class membership with `active`, `withdrawn`, or `completed` status. |
| `student_subjects` | Per-enrollment subject selection, keyed by enrollment, subject, and term. |
| `results` | Individual score for an enrollment, subject, term, and exam type; unique on those four values. |

`class_subjects` models which subjects are offered to a class and who teaches
them. It is not a separate assessment or test-definition table. `results`
stores each student's individual score. Consequently, the current schema does
not store a shared assessment title/date or group a set of student scores under
one assessment record.

## Errors and validation

Zod validates JSON request bodies before controllers run. Invalid bodies and
invalid query values return `400`. Common application errors are returned as:

```json
{
  "success": false,
  "message": "A human-readable error"
}
```

| Status | Meaning |
| --- | --- |
| `400` | Invalid body, query parameter, or ID. |
| `401` | Missing/invalid/expired token, or absent/disabled authenticated user. |
| `403` | Role not permitted, or attempt to access another student's enrollment. |
| `404` | Record not found or a requested subject/teacher/class assignment does not exist. |
| `409` | Duplicate record or business-rule conflict (for example duplicate result or active class enrollment). |
| `500` | Unexpected server/database error; the response hides internal details. |

## Tests

Run the Node built-in test runner:

```sh
node --test
```

The tests in `test/db-config.test.js`, `test/tidb-migration.test.js`, and
`test/generator.test.js` exercise database configuration, migration behavior,
registration schemas, and generated identifier retry behavior without a
production database.

`test/visibility.test.js` is an integration suite. It runs only when
`AUTH_TEST_DB_PORT` is set and requires an empty, disposable MySQL-compatible
database named `student_management_access_test`. The test uses database
credentials `root` / `test-only`, creates test records, and verifies role and
enrollment behavior. Do not point it at a database containing real data.

The package currently has no `npm test` script.

## Deployment

### Docker

The Compose stack contains MySQL, phpMyAdmin, and the API. Database storage is
kept in the `mysql_data` named volume. To rebuild the API image after source
changes:

```sh
docker compose up -d --build app
```

To stop containers while preserving the database volume:

```sh
docker compose down
```

Do not remove the volume unless intentionally deleting local database data.

### Render with TiDB Cloud

1. Configure a Node web service for the repository. The existing README uses
   `npm ci` as the build command and `npm run migrate && npm start` as the
   start command.
2. Set `DB_PROVIDER=tidb`, the TiDB connection variables, `JWT_SECRET`, and
   `CORS_ORIGIN` in the service environment.
3. Configure TiDB networking to permit the service's outbound connection.
   If TiDB IP restrictions are enabled, allow Render's outbound IP ranges.
4. Run only one service instance while migrations are run automatically at
   startup, to avoid concurrent migration runners.
5. Create the initial admin using `npm run seed:admin` in a secure environment
   connected to the same database. Remove seed credentials afterward.

The `PORT` variable is supplied by Render. It is the HTTP listener port, not
the TiDB database port. Test the updated application and migrations against a
non-production TiDB database before release. See the [TiDB connection
guide](https://docs.pingcap.com/tidbcloud/connect-to-tidb-cluster-serverless/)
and [Render outbound IP documentation](https://render.com/docs/outbound-ip-addresses).

## Current behavior and limitations

- Student and teacher registration are both exposed through the public
  registration route. Admin accounts must be created with the seed script.
- All authenticated roles can read every class and every class's subject
  assignments; subject and result reads remain role-scoped.
- A student's class enrollment is separate from selecting subjects. Teachers
  can record a result based on the student's class enrollment and the
  class-subject-term assignment, without a separate `student_subjects` row.
- Results identify an exam by category (`assignment`, `test`, or `exam`) rather
  than a distinct assessment record. Only one result of each category is
  allowed per enrollment, subject, and term.
- The result option and write queries do not restrict enrollments to `active`
  status; a teacher assignment can therefore still expose completed or
  withdrawn class enrollments.
- A student's unique enrollment per class prevents creating a second
  enrollment for that same class even after the prior enrollment becomes
  completed or withdrawn.
- `/health` checks both HTTP handling and database connectivity;
  `/health/live` checks only HTTP liveness.
- Profile and password-change service functions exist but are not currently
  connected to HTTP routes.
- CORS origins are configured using `CORS_ORIGIN`; verify that the variable is
  passed to the container/runtime when deploying a browser-facing frontend.
