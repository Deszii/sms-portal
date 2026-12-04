# SMS Portal — Student Management System

A complete academic management portal built with **HTML5, CSS3 and vanilla JavaScript** on the frontend, a **Node.js/Express REST API** in the middle, and **SQL Server** underneath.

This implementation follows the CSD624 *Student Management System Web Application Tutorial* by Dr A.J. Fofanah, with the tutorial's gaps and security issues fixed.

## Current build status

| Area | Status |
|---|---|
| Database schema, stored procedures, seed data | ✅ Complete |
| Express API + JWT authentication | ✅ Complete |
| SQL Server data layer | ✅ Complete (not executed here — no SQL Server installed) |
| In-memory mock data layer | ✅ Complete and verified |
| Shared design system + responsive shell | ✅ Complete |
| Login / auth guard / logout | ✅ Complete |
| Dashboard (glassmorphism) | ✅ Complete |
| Students list, filters, pagination, Add/Edit modal, CSV export | ✅ Complete |
| Courses, Grades, Attendance, Library, Fees | 🚧 Navigation stubs — next phase |

## Quick start (no SQL Server needed)

The backend ships with `USE_MOCK_DATA=true`, so it runs immediately with realistic in-memory data.

```powershell
cd backend
npm install
npm start
```

Open **http://localhost:3000** and sign in with:

- **Username:** `admin`
- **Password:** `Admin@2024!`

The API and frontend are served from the same Express process, so there is no CORS setup or second server to run.

### Demo accounts (mock mode)

| Username | Password | Role |
|---|---|---|
| `admin` | `Admin@2024!` | Admin |
| `registrar` | `Registrar@2024!` | Registrar |
| `lecturer` | `Lecturer@2024!` | Lecturer |

## Run against SQL Server

1. Install **SQL Server Express** and **SQL Server Management Studio (SSMS)**.
2. Run the scripts in `database/` in order:
   - `01_schema.sql`
   - `02_procedures.sql`
   - `03_seed.sql`
3. Create the application login (see `database/README.md` for the full T-SQL):

```sql
USE master;
CREATE LOGIN sms_app_user WITH PASSWORD = 'StrongPass!2024';
GO
USE StudentManagementDB;
CREATE USER sms_app_user FOR LOGIN sms_app_user;
ALTER ROLE db_datareader ADD MEMBER sms_app_user;
ALTER ROLE db_datawriter ADD MEMBER sms_app_user;
GRANT EXECUTE TO sms_app_user;
GO
```

4. In `backend/.env`, set:

```ini
USE_MOCK_DATA=false
DB_SERVER=localhost\SQLEXPRESS
DB_NAME=StudentManagementDB
DB_USER=sms_app_user
DB_PASSWORD=StrongPass!2024
DB_PORT=1433
DB_ENCRYPT=false
```

5. Restart the server:

```powershell
cd backend
npm start
```

The API logs `Data mode: sql (SQL Server)` when the connection succeeds.

> If the connection fails, enable **TCP/IP** and **SQL Server Authentication** in SQL Server Configuration Manager, then restart the SQL Server service.

## Project structure

```
sms-webapp/
├─ database/
│  ├─ 01_schema.sql          # 15 tables, keys, constraints, indexes
│  ├─ 02_procedures.sql      # usp_EnrolStudent, usp_RecordGrade
│  ├─ 03_seed.sql            # realistic demo data
│  └─ README.md              # SQL Server Express setup
├─ backend/
│  ├─ server.js              # Express entry point
│  ├─ db.js                  # SQL Server connection pool
│  ├─ middleware/auth.js     # JWT verification
│  ├─ routes/                # auth, departments, students, courses, enrolments, grades
│  ├─ data/                  # mock + SQL data layers
│  └─ .env.example
└─ frontend/
   ├─ index.html             # Login
   ├─ dashboard.html         # Glassmorphism dashboard
   ├─ students.html          # Student management
   ├─ courses.html           # Stub
   ├─ grades.html            # Stub
   ├─ attendance.html        # Stub
   ├─ library.html           # Stub
   ├─ fees.html              # Stub
   ├─ css/
   │  ├─ main.css            # Design tokens + layout
   │  ├─ components.css      # Cards, tables, forms, modals, toasts
   │  ├─ responsive.css      # Breakpoints
   │  └─ dashboard.css       # Glassmorphism dashboard layer
   └─ js/
      ├─ api.js              # Central fetch wrapper + toasts
      ├─ auth.js             # Login, guard, logout
      ├─ shell.js            # Shared sidebar + topbar
      ├─ dashboard.js        # KPIs + Chart.js charts
      └─ students.js         # Student CRUD
```

## API overview

All endpoints except `/api/auth/login` and `/api/health` require:

```
Authorization: Bearer <jwt>
```

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/login` | Authenticate and return a JWT |
| POST | `/api/auth/logout` | Client-side logout acknowledgement |
| GET | `/api/health` | Health + data mode (`mock` or `sql`) |
| GET | `/api/departments` | Department lookup |
| GET | `/api/students` | Paginated, filtered student list |
| GET | `/api/students/stats` | Dashboard KPI totals |
| GET | `/api/students/:id` | Single student |
| POST | `/api/students` | Create student |
| PUT | `/api/students/:id` | Update student |
| PATCH | `/api/students/:id/status` | Change student status |
| GET | `/api/courses` | Courses with enrolment counts |
| POST | `/api/courses` | Create course |
| PUT | `/api/courses/:id` | Update course |
| GET | `/api/enrolments` | Recent enrolments |
| GET | `/api/enrolments/by-department` | Chart data |
| POST | `/api/enrolments` | Enrol a student |
| GET | `/api/grades/distribution` | Grade band totals |
| GET | `/api/grades/assessments/:courseId` | Assessments for a course |
| GET | `/api/grades?courseId=&assessmentId=` | Grade sheet |
| POST | `/api/grades` | Save a grade |

## Design notes

- **Glassmorphism dashboard:** the dashboard uses a scoped aurora background, frosted translucent cards, layered shadows and a translucent topbar. All glass styles live in `frontend/css/dashboard.css` and are scoped to `body[data-page="dashboard"]`, so other pages keep the standard design system.
- **Design tokens:** colours, spacing, typography, shadows and radii are CSS custom properties in `main.css`.
- **Shared shell:** `shell.js` injects the sidebar and topbar from one template instead of duplicating markup on every page.
- **Central API client:** `api.js` attaches the JWT, handles 401 redirects and shows toast errors.
- **Parameterised SQL:** every user-supplied value is bound with `mssql` inputs. The tutorial's interpolated `courseId` in the enrolment route has been removed.
- **Config:** `DB_ENCRYPT` is respected, static files use `path.join(__dirname, ...)`, and CORS is restricted via `ALLOWED_ORIGIN` in production.

## Security notes

- Passwords are hashed with **bcrypt** (cost 12). The seeded admin hash is for `Admin@2024!` — change it in production.
- JWTs are stored in `localStorage`, as the tutorial specifies. For a production system, consider an `HttpOnly` cookie and CSRF protection.
- Change `JWT_SECRET` before deploying. Generate one with:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Next phase

1. Courses & enrolment UI (capacity bars, enrol dialog).
2. Grades sheet with live grade bands and save-all.
3. Attendance tracker (Present/Late/Absent/Excused, bulk submit).
4. Library catalogue, loans, overdue fines and returns.
5. Fee balances, payments and history.
6. Transcript view and CSV exports for the remaining modules.
