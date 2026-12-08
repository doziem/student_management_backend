Summary of the project

## MySQL

`.env` contains sensitive information.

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
visibility rules. Teachers may create and update results only for their assigned
class-subject pairs; only admins can delete results.

Admins can list active teachers with `GET /teachers`, inspect a class's
assignments with `GET /classes/:id/subjects`, and assign or replace a subject's
teacher with `PUT /classes/:id/subjects/:subjectId` using
`{"teacher_id": 1}`.

When using Docker, rebuild and recreate the app service after backend changes:
`docker compose up -d --build app`. The frontend must use this backend version
for role-scoped access.
