function databaseEnv() {
  const provider = process.env.DB_PROVIDER || "mysql";
  if (provider !== "mysql" && provider !== "tidb") {
    throw new Error('DB_PROVIDER must be "mysql" or "tidb"');
  }

  const names = provider === "tidb"
    ? {
        host: "TIDB_HOST",
        port: "TIDB_PORT",
        user: "TIDB_USERNAME",
        password: "TIDB_PASSWORD",
        database: "TIDB_DATABASE",
      }
    : {
        host: "MYSQL_HOST",
        port: "MYSQL_PORT",
        user: "MYSQL_USER",
        password: "MYSQL_PASSWORD",
        database: "MYSQL_DATABASE",
      };

  return { provider, names };
}

module.exports = { databaseEnv };
