'use strict';

require('dotenv').config();

const sql = require('mssql');

const useMockData = process.env.USE_MOCK_DATA === 'true';

let poolPromise;

if (useMockData) {
  // Mock mode never opens a database connection.
  poolPromise = Promise.resolve(null);
} else {
  const config = {
    server: process.env.DB_SERVER || 'localhost\\SQLEXPRESS',
    database: process.env.DB_NAME || 'StudentManagementDB',
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB_PORT || 1433),
    options: {
      encrypt: process.env.DB_ENCRYPT === 'true',
      trustServerCertificate: true,
      enableArithAbort: true,
    },
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000,
    },
  };

  poolPromise = new sql.ConnectionPool(config)
    .connect()
    .then((pool) => {
      console.log(`[db] Connected to ${config.server}:${config.port}/${config.database}`);
      return pool;
    })
    .catch((err) => {
      console.error('[db] Failed to connect to SQL Server:', err.message);
      process.exit(1);
    });
}

module.exports = { sql, poolPromise };
