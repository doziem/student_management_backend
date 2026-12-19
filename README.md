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

## TiDB Cloud and Render

The existing MySQL driver also connects to TiDB Cloud. In the TiDB Cloud console,
open your instance and select **Connect** to obtain the public host, port, full
username (including its prefix, if shown), password and database name. Create the
database first if it does not exist. Set these environment variables locally in
`.env` or in Render's **Environment** settings:

```env
DB_PROVIDER=tidb
TIDB_HOST=your-tidb-host
TIDB_PORT=4000
TIDB_USERNAME=your-full-tidb-username
TIDB_PASSWORD=your-tidb-password
TIDB_DATABASE=student_management
JWT_SECRET=your-long-random-secret
CORS_ORIGIN=https://your-frontend-domain
```

Use the port and other values shown by TiDB Cloud; change `TIDB_DATABASE` if
you use a different database. TiDB connections always use TLS with certificate
and hostname verification using Node's trusted root certificates.
To use local MySQL instead, set `DB_PROVIDER=mysql` (or omit it) and supply the
`MYSQL_*` variables. For local MySQL, omit `MYSQL_SSL` or set it to `false`;
set it to `true` if your MySQL server requires verified TLS. Docker Compose's
app service uses the local MySQL container. Never commit `.env` or share passwords.

Optionally set `CA_CERTIFICATE_PATH` to an absolute path to a PEM CA certificate
to use it instead of Node's default trusted roots for TLS database connections.
The path must exist on the machine running the app; do not use a local Windows
path on Render. Leave it unset there to use Node's trusted roots, or provide a
certificate through a Render secret file and use that file's path.

To deploy on Render:

1. Push the changes to GitHub. In Render, create a **Web Service** and connect
   this repository. Select the **Node** runtime, build command `npm ci`, and
   start command `npm run migrate && npm start`.
2. Add the environment variables above in Render before deploying. Render
   supplies `PORT`; do not set it to the TiDB port. Configure TiDB networking to
   allow the service to connect. If IP restrictions are enabled, find Render's
   outbound IP ranges under the service's **Connect > Outbound** tab and add
   them to TiDB's allowed addresses.
3. Deploy with one service instance so only one migration runner starts at a
   time. Migrations run before the server starts; check the deploy logs for
   errors. The `/health` endpoint confirms the web server is running, but does
   not check the database.
4. Create an initial admin using `npm run seed:admin` in a secure environment
   with the same database variables plus `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
   The password is hashed before storage. Re-running the command leaves an
   existing active admin unchanged; it does not change their password or promote
   another user. Remove those admin variables afterward. Admin credentials are
   seeded separately rather than embedded in a schema migration.

Migrations create the schema, not a copy of existing MySQL data. Back up and
migrate existing data separately if needed. Test migrations and application
behavior against your TiDB instance before production; a live TiDB connection
is required to verify compatibility.

See the [TiDB connection guide](https://docs.pingcap.com/tidbcloud/connect-to-tidb-cluster-serverless/)
and [Render outbound IP documentation](https://render.com/docs/outbound-ip-addresses).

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
Admins, teachers and students can filter their visible class, subject and result
lists with an optional `search` query parameter (for example,
`GET /results?search=math`). Class search matches class name or academic year;
subject search matches name or code; result search matches subject, class,
academic year, student name or admission number, exam type, term or score.
Searches are case-insensitive where supported by the database collation and
limited to 100 characters.

Each subject also has its own `term` (`first`, `second` or `third`), required
in the `POST /subjects` and `PUT /subjects/:id` bodies and returned by every
subject endpoint. Existing subjects default to `first` after migration 012.

Admins can list active students with `GET /students`, list or create class
enrollments at `/students/:studentId/enrollments`, and list or add subject
enrollments at `/students/:studentId/enrollments/:enrollmentId/subjects`.
Class enrollment takes `{"class_id": 1}`; subject enrollment takes
`{"subject_id": 1, "term": "first"}`. Subject enrollment requires an active
class enrollment and a matching class-subject assignment for the term. Students
may list their enrolled classes with `GET /classes` and view the subjects
assigned to their own class with `GET /classes/:id/subjects`; they cannot view
another student's class. Students may have only one active class per academic
year. A class's academic year cannot be changed while it has active enrollments.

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
