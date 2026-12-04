# Student Management System — Database Setup

SQL Server database layer for the SMS tutorial app. Target: **SQL Server 2019+ / SQL Server Express**, T-SQL, SSMS-compatible.

## Files

| File | Purpose |
|---|---|
| `01_schema.sql` | Creates `StudentManagementDB` and all 15 tables, constraints and indexes. Drops existing objects first. |
| `02_procedures.sql` | Creates `usp_EnrolStudent` and `usp_RecordGrade`. |
| `03_seed.sql` | Rerunnable demo data (students, courses, grades, attendance, library, fees, admin user). |

Run them **in order**. `01_schema.sql` drops and recreates the tables, and `03_seed.sql` clears and repopulates them, so any existing data in `StudentManagementDB` is lost.

---

## 1. Install SQL Server Express + SSMS

1. Download **SQL Server Express** from Microsoft and install with the default instance name `SQLEXPRESS`.
2. Download and install **SQL Server Management Studio (SSMS)**.
3. Connect in SSMS with **Windows Authentication** to `localhost\SQLEXPRESS` (or `.\SQLEXPRESS`).

## 2. Run the scripts

In SSMS:

1. Open `01_schema.sql`, connect to `localhost\SQLEXPRESS`, and press **Execute** (F5).
2. Open `02_procedures.sql` and execute.
3. Open `03_seed.sql` and execute. The final result grid shows row counts per table.

You can also run them from the command line:

```bat
sqlcmd -S localhost\SQLEXPRESS -E -i 01_schema.sql
sqlcmd -S localhost\SQLEXPRESS -E -i 02_procedures.sql
sqlcmd -S localhost\SQLEXPRESS -E -i 03_seed.sql
```

`-E` means Windows Authentication.

## 3. Create the application SQL login

The backend connects with a dedicated SQL login. Run this in SSMS while connected as an administrator:

```sql
USE master;
GO

IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = 'sms_app_user')
    CREATE LOGIN sms_app_user
        WITH PASSWORD = 'StrongPass!2024',
             CHECK_POLICY = OFF,
             CHECK_EXPIRATION = OFF;
GO

USE StudentManagementDB;
GO

IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'sms_app_user')
    CREATE USER sms_app_user FOR LOGIN sms_app_user;
GO

ALTER ROLE db_datareader ADD MEMBER sms_app_user;
ALTER ROLE db_datawriter ADD MEMBER sms_app_user;
GO

GRANT EXECUTE ON SCHEMA::dbo TO sms_app_user;
GO
```

> Keep `CHECK_POLICY = OFF` for a local tutorial database. In production, use a strong policy-compliant password and avoid storing it in plain text.

### Windows Authentication alternative

If you do not want a SQL login, skip step 3 and connect the backend with Windows Authentication (integrated security) as your Windows user. That user needs read/write access to `StudentManagementDB`, for example by adding them to `db_datareader`, `db_datawriter`, and granting `EXECUTE` on `dbo`.

## 4. Application configuration

The backend `.env` should contain:

```env
DB_SERVER=localhost\SQLEXPRESS
DB_NAME=StudentManagementDB
DB_USER=sms_app_user
DB_PASSWORD=StrongPass!2024
DB_PORT=1433
DB_ENCRYPT=false
```

`USE_MOCK_DATA=true` lets you demo the UI without SQL Server at all, using in-memory fixtures instead of the database. Set it to `false` when you want the API to read from SQL Server.

## 5. Demo login

| Username | Password |
|---|---|
| `admin` | `Admin@2024!` |

The password is stored as a bcrypt hash in `SystemUsers.PasswordHash`.

## 6. Troubleshooting connections

If the backend cannot connect:

1. Open **SQL Server Configuration Manager**.
2. Under **SQL Server Network Configuration → Protocols for SQLEXPRESS**, enable **TCP/IP**.
3. Under **SQL Server Services**, restart the **SQL Server (SQLEXPRESS)** service.
4. Right-click the server in SSMS → **Properties → Security** and confirm **SQL Server and Windows Authentication mode** is selected.
5. Restart the service again after changing authentication mode.
6. Confirm TCP/IP is listening on port **1433** (or set a static port under TCP/IP → **IPAll → TCP Port**), and allow it through Windows Firewall.
7. Test the login in SSMS with **SQL Server Authentication** using `sms_app_user` / `StrongPass!2024`.

If `DB_ENCRYPT=false` still produces a certificate error on newer drivers, add `TrustServerCertificate=true` to the connection settings.

## Seed data at a glance

- 5 departments, 2 academic years (2024/2025 current)
- 5 staff, 8 active courses (2 CS, 2 Business, 1 Engineering, 1 Science, 1 Education, 1 cross-listed)
- 24 students: 21 Active, 2 Graduated, 1 Suspended
- 46 active enrolments across all 8 courses
- 24 assessments (3 per course), 123 grades with all four bands represented
- 16 timetable sessions, attendance for the first session of each course
- 8 library books, 4 loans (2 overdue, 1 on loan, 1 returned)
- 48 fee rows plus payments; unpaid, partial and paid balances
- 1 system user: `admin`
