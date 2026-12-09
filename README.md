Summary of the project

## MySQL

`.env` contains sensitive information.

Set `CORS_ORIGIN` in `.env` to the frontend origin. Multiple allowed origins can
be comma-separated. For example:

```env
CORS_ORIGIN=https://student-management-frontend-psi-plum.vercel.app
```

```sh
docker compose up -d
```

The database is available on `localhost:3306` by default. Compose creates the `student_management` database and `student_app` user, and stores database files in a persistent Docker volume. To stop the service, run `docker compose down`; the data volume is preserved.

Run migrations after MySQL is ready:

```sh
npm run migrate
```

The migration runner records applied files in `schema_migrations` and skips them on subsequent runs.

## Classes, subjects and results

Authenticated admins can read all classes, subjects and results. Students can
read their own enrollments' classes, subjects and results, including completed
and withdrawn enrollments. Teachers can read classes where they are the form
teacher or teach a subject, their assigned subjects, and results for subjects
they teach in those classes. Individual-record endpoints enforce the same
visibility rules. Only the teacher assigned to the class, subject and term may
create, update or delete a result.

Admins can list active teachers with `GET /teachers`, inspect a class's
assignments with `GET /classes/:id/subjects`, and assign or replace a subject's
teacher with `PUT /classes/:id/subjects/:subjectId` using
`{"teacher_id": 1, "term": "first"}`. Assignments are unique per class,
subject and term (`first`, `second` or `third`). `GET /subjects?term=first`
limits the role-scoped list to subjects assigned in that term. Teacher result
access also follows the assignment for the result's term.

Each subject also has its own `term` (`first`, `second` or `third`), required
in the `POST /subjects` and `PUT /subjects/:id` bodies and returned by every
subject endpoint. Existing subjects default to `first` after migration 012.

Admins can list active students with `GET /students`, list or create class
enrollments at `/students/:studentId/enrollments`, and list or add subject
enrollments at `/students/:studentId/enrollments/:enrollmentId/subjects`.
Class enrollment takes `{"class_id": 1}`; subject enrollment takes
`{"subject_id": 1, "term": "first"}`. Subject enrollment requires an active
class enrollment and a matching class-subject assignment for the term. Students
may have only one active class per academic year. A class's academic year cannot
be changed while it has active enrollments.

Students see only individually enrolled subjects. The migration preserves
existing access by enrolling students in their existing class assignments and
any subjects and terms represented by historical results. `GET /results/options` lists enrolled students and class-subject-term choices
for the authenticated teacher. New or updated results require the student to be
enrolled in the subject and term. Existing conflicting active
class enrollments are not altered; resolve them before adding another class for
the same student and year.

Run the new migrations before deploying the updated application. They preserve
each existing class-subject-teacher assignment in all three terms. The updated
assignment API requires a term, so deploy matching frontend and backend versions.

When using Docker, rebuild and recreate the app service after backend changes:
`docker compose up -d --build app`. The frontend must use this backend version
for role-scoped access.
