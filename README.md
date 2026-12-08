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
