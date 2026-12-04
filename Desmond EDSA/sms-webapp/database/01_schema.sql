/* ============================================================================
   Student Management System (SMS)
   File:        01_schema.sql
   Purpose:     Creates the StudentManagementDB database and all 15 tables,
                constraints and indexes.
   Target:      SQL Server 2019+ / SQL Server Express
   Run order:   01_schema.sql -> 02_procedures.sql -> 03_seed.sql
   ============================================================================ */

SET NOCOUNT ON;
GO

/* ----------------------------------------------------------------------------
   1. Create the database if it does not already exist, then switch to it.
   ---------------------------------------------------------------------------- */
IF DB_ID('StudentManagementDB') IS NULL
    CREATE DATABASE StudentManagementDB;
GO

USE StudentManagementDB;
GO

/* ----------------------------------------------------------------------------
   2. Drop existing objects.
      Procedures first, then tables in reverse dependency order (children first).
   ---------------------------------------------------------------------------- */
IF OBJECT_ID('dbo.usp_RecordGrade', 'P') IS NOT NULL DROP PROCEDURE dbo.usp_RecordGrade;
IF OBJECT_ID('dbo.usp_EnrolStudent', 'P') IS NOT NULL DROP PROCEDURE dbo.usp_EnrolStudent;
GO

IF OBJECT_ID('dbo.FeePayments', 'U') IS NOT NULL DROP TABLE dbo.FeePayments;
IF OBJECT_ID('dbo.Fees', 'U') IS NOT NULL DROP TABLE dbo.Fees;
IF OBJECT_ID('dbo.LibraryLoans', 'U') IS NOT NULL DROP TABLE dbo.LibraryLoans;
IF OBJECT_ID('dbo.LibraryBooks', 'U') IS NOT NULL DROP TABLE dbo.LibraryBooks;
IF OBJECT_ID('dbo.Attendance', 'U') IS NOT NULL DROP TABLE dbo.Attendance;
IF OBJECT_ID('dbo.TimetableSessions', 'U') IS NOT NULL DROP TABLE dbo.TimetableSessions;
IF OBJECT_ID('dbo.Grades', 'U') IS NOT NULL DROP TABLE dbo.Grades;
IF OBJECT_ID('dbo.Assessments', 'U') IS NOT NULL DROP TABLE dbo.Assessments;
IF OBJECT_ID('dbo.Enrolments', 'U') IS NOT NULL DROP TABLE dbo.Enrolments;
IF OBJECT_ID('dbo.Courses', 'U') IS NOT NULL DROP TABLE dbo.Courses;
IF OBJECT_ID('dbo.Students', 'U') IS NOT NULL DROP TABLE dbo.Students;
IF OBJECT_ID('dbo.Staff', 'U') IS NOT NULL DROP TABLE dbo.Staff;
IF OBJECT_ID('dbo.AcademicYears', 'U') IS NOT NULL DROP TABLE dbo.AcademicYears;
IF OBJECT_ID('dbo.Departments', 'U') IS NOT NULL DROP TABLE dbo.Departments;
IF OBJECT_ID('dbo.SystemUsers', 'U') IS NOT NULL DROP TABLE dbo.SystemUsers;
IF OBJECT_ID('dbo.Loans', 'U') IS NOT NULL DROP TABLE dbo.Loans;
IF OBJECT_ID('dbo.Members', 'U') IS NOT NULL DROP TABLE dbo.Members;
IF OBJECT_ID('dbo.Books', 'U') IS NOT NULL DROP TABLE dbo.Books;
GO

/* ----------------------------------------------------------------------------
   3. Reference / lookup tables
   ---------------------------------------------------------------------------- */

-- 3.1 Departments
CREATE TABLE dbo.Departments (
    DepartmentID   INT             IDENTITY(1,1) NOT NULL,
    DeptCode       VARCHAR(10)     NOT NULL,
    DeptName       NVARCHAR(100)   NOT NULL,
    CONSTRAINT PK_Departments PRIMARY KEY CLUSTERED (DepartmentID),
    CONSTRAINT UQ_Departments_DeptCode UNIQUE (DeptCode)
);
GO

-- 3.2 Academic years
CREATE TABLE dbo.AcademicYears (
    AcademicYearID INT      IDENTITY(1,1) NOT NULL,
    YearLabel      CHAR(9)  NOT NULL,          -- e.g. '2024/2025'
    StartDate      DATE     NOT NULL,
    EndDate        DATE     NOT NULL,
    IsCurrent      BIT      NOT NULL CONSTRAINT DF_AcademicYears_IsCurrent DEFAULT (0),
    CONSTRAINT PK_AcademicYears PRIMARY KEY CLUSTERED (AcademicYearID),
    CONSTRAINT UQ_AcademicYears_YearLabel UNIQUE (YearLabel),
    CONSTRAINT CK_AcademicYears_Dates CHECK (EndDate > StartDate)
);
GO

/* ----------------------------------------------------------------------------
   4. People
   ---------------------------------------------------------------------------- */

-- 4.1 Students
CREATE TABLE dbo.Students (
    StudentID       INT             IDENTITY(1,1) NOT NULL,
    StudentNumber   VARCHAR(20)     NOT NULL,
    FirstName       NVARCHAR(50)    NOT NULL,
    LastName        NVARCHAR(50)    NOT NULL,
    DateOfBirth     DATE            NOT NULL,
    Gender          CHAR(1)         NOT NULL,
    Email           NVARCHAR(100)   NOT NULL,
    Phone           VARCHAR(20)     NULL,
    Address         NVARCHAR(200)   NULL,
    DepartmentID    INT             NOT NULL,
    EnrolmentYear   INT             NOT NULL,
    ProgrammeLevel  NVARCHAR(20)    NOT NULL,
    Status          NVARCHAR(20)    NOT NULL CONSTRAINT DF_Students_Status DEFAULT ('Active'),
    CreatedAt       DATETIME2(0)    NOT NULL CONSTRAINT DF_Students_CreatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT PK_Students PRIMARY KEY CLUSTERED (StudentID),
    CONSTRAINT UQ_Students_StudentNumber UNIQUE (StudentNumber),
    CONSTRAINT UQ_Students_Email UNIQUE (Email),
    CONSTRAINT FK_Students_Departments FOREIGN KEY (DepartmentID)
        REFERENCES dbo.Departments (DepartmentID),
    CONSTRAINT CK_Students_Gender CHECK (Gender IN ('M','F','O')),
    CONSTRAINT CK_Students_ProgrammeLevel CHECK (ProgrammeLevel IN ('BSc','MSc','PhD','Foundation')),
    CONSTRAINT CK_Students_Status CHECK (Status IN ('Active','Graduated','Suspended','Withdrawn')),
    CONSTRAINT CK_Students_EnrolmentYear CHECK (EnrolmentYear BETWEEN 2000 AND 2100)
);
GO

-- 4.2 Staff
CREATE TABLE dbo.Staff (
    StaffID        INT             IDENTITY(1,1) NOT NULL,
    StaffNumber    VARCHAR(20)     NOT NULL,
    Title          NVARCHAR(20)    NULL,
    FirstName      NVARCHAR(50)    NOT NULL,
    LastName       NVARCHAR(50)    NOT NULL,
    Email          NVARCHAR(100)   NOT NULL,
    DepartmentID   INT             NOT NULL,
    IsActive       BIT             NOT NULL CONSTRAINT DF_Staff_IsActive DEFAULT (1),
    CONSTRAINT PK_Staff PRIMARY KEY CLUSTERED (StaffID),
    CONSTRAINT UQ_Staff_StaffNumber UNIQUE (StaffNumber),
    CONSTRAINT UQ_Staff_Email UNIQUE (Email),
    CONSTRAINT FK_Staff_Departments FOREIGN KEY (DepartmentID)
        REFERENCES dbo.Departments (DepartmentID)
);
GO

/* ----------------------------------------------------------------------------
   5. Academic delivery
   ---------------------------------------------------------------------------- */

-- 5.1 Courses
CREATE TABLE dbo.Courses (
    CourseID       INT             IDENTITY(1,1) NOT NULL,
    CourseCode     VARCHAR(10)     NOT NULL,
    CourseName     NVARCHAR(150)   NOT NULL,
    DepartmentID   INT             NOT NULL,
    LecturerID     INT             NULL,
    Level          NVARCHAR(20)    NOT NULL,
    Semester       TINYINT         NOT NULL,
    Credits        TINYINT         NOT NULL,
    MaxStudents    INT             NOT NULL CONSTRAINT DF_Courses_MaxStudents DEFAULT (50),
    IsActive       BIT             NOT NULL CONSTRAINT DF_Courses_IsActive DEFAULT (1),
    CONSTRAINT PK_Courses PRIMARY KEY CLUSTERED (CourseID),
    CONSTRAINT UQ_Courses_CourseCode UNIQUE (CourseCode),
    CONSTRAINT FK_Courses_Departments FOREIGN KEY (DepartmentID)
        REFERENCES dbo.Departments (DepartmentID),
    CONSTRAINT FK_Courses_Staff FOREIGN KEY (LecturerID)
        REFERENCES dbo.Staff (StaffID),
    CONSTRAINT CK_Courses_Semester CHECK (Semester BETWEEN 1 AND 2),
    CONSTRAINT CK_Courses_Credits CHECK (Credits BETWEEN 1 AND 30),
    CONSTRAINT CK_Courses_MaxStudents CHECK (MaxStudents > 0)
);
GO

-- 5.2 Enrolments
CREATE TABLE dbo.Enrolments (
    EnrolmentID    INT             IDENTITY(1,1) NOT NULL,
    StudentID      INT             NOT NULL,
    CourseID       INT             NOT NULL,
    AcademicYear   CHAR(9)         NOT NULL,
    Semester       TINYINT         NOT NULL,
    EnrolmentDate  DATE            NOT NULL CONSTRAINT DF_Enrolments_EnrolmentDate DEFAULT (CAST(GETDATE() AS DATE)),
    Status         NVARCHAR(20)    NOT NULL CONSTRAINT DF_Enrolments_Status DEFAULT ('Active'),
    CONSTRAINT PK_Enrolments PRIMARY KEY CLUSTERED (EnrolmentID),
    CONSTRAINT UQ_Enrolments_Student_Course_Year_Sem UNIQUE (StudentID, CourseID, AcademicYear, Semester),
    CONSTRAINT FK_Enrolments_Students FOREIGN KEY (StudentID)
        REFERENCES dbo.Students (StudentID),
    CONSTRAINT FK_Enrolments_Courses FOREIGN KEY (CourseID)
        REFERENCES dbo.Courses (CourseID),
    CONSTRAINT CK_Enrolments_Semester CHECK (Semester BETWEEN 1 AND 2),
    CONSTRAINT CK_Enrolments_Status CHECK (Status IN ('Active','Completed','Withdrawn'))
);
GO

-- 5.3 Assessments
CREATE TABLE dbo.Assessments (
    AssessmentID    INT             IDENTITY(1,1) NOT NULL,
    CourseID        INT             NOT NULL,
    AssessmentName  NVARCHAR(100)   NOT NULL,
    AssessmentType  NVARCHAR(30)    NOT NULL,
    Weighting       DECIMAL(5,2)    NOT NULL,
    MaxMarks        DECIMAL(5,2)    NOT NULL,
    DueDate         DATE            NULL,
    CONSTRAINT PK_Assessments PRIMARY KEY CLUSTERED (AssessmentID),
    CONSTRAINT FK_Assessments_Courses FOREIGN KEY (CourseID)
        REFERENCES dbo.Courses (CourseID),
    CONSTRAINT CK_Assessments_Weighting CHECK (Weighting BETWEEN 0 AND 100),
    CONSTRAINT CK_Assessments_MaxMarks CHECK (MaxMarks > 0)
);
GO

-- 5.4 Grades
CREATE TABLE dbo.Grades (
    GradeID         INT             IDENTITY(1,1) NOT NULL,
    EnrolmentID     INT             NOT NULL,
    AssessmentID    INT             NOT NULL,
    MarksObtained   DECIMAL(5,2)    NULL,
    GradeBand       NVARCHAR(20)    NULL,
    RecordedAt      DATETIME2(0)    NOT NULL CONSTRAINT DF_Grades_RecordedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT PK_Grades PRIMARY KEY CLUSTERED (GradeID),
    CONSTRAINT UQ_Grades_Enrolment_Assessment UNIQUE (EnrolmentID, AssessmentID),
    CONSTRAINT FK_Grades_Enrolments FOREIGN KEY (EnrolmentID)
        REFERENCES dbo.Enrolments (EnrolmentID),
    CONSTRAINT FK_Grades_Assessments FOREIGN KEY (AssessmentID)
        REFERENCES dbo.Assessments (AssessmentID),
    CONSTRAINT CK_Grades_Marks CHECK (MarksObtained IS NULL OR MarksObtained >= 0),
    CONSTRAINT CK_Grades_GradeBand CHECK (GradeBand IS NULL OR GradeBand IN ('Distinction','Merit','Pass','Fail'))
);
GO

-- 5.5 Timetable sessions
CREATE TABLE dbo.TimetableSessions (
    TimetableID   INT             IDENTITY(1,1) NOT NULL,
    CourseID      INT             NOT NULL,
    SessionDate   DATE            NOT NULL,
    StartTime     TIME(0)         NOT NULL,
    EndTime       TIME(0)         NOT NULL,
    Room          NVARCHAR(50)    NULL,
    Topic         NVARCHAR(200)   NULL,
    CONSTRAINT PK_TimetableSessions PRIMARY KEY CLUSTERED (TimetableID),
    CONSTRAINT UQ_TimetableSessions_Course_Date_Start UNIQUE (CourseID, SessionDate, StartTime),
    CONSTRAINT FK_TimetableSessions_Courses FOREIGN KEY (CourseID)
        REFERENCES dbo.Courses (CourseID),
    CONSTRAINT CK_TimetableSessions_Times CHECK (EndTime > StartTime)
);
GO

-- 5.6 Attendance (course-based table created in the application compatibility section)
GO

/* ----------------------------------------------------------------------------
   6. Library
   ---------------------------------------------------------------------------- */

-- 6.1 Library books
CREATE TABLE dbo.LibraryBooks (
    BookID          INT             IDENTITY(1,1) NOT NULL,
    ISBN            VARCHAR(20)     NOT NULL,
    Title           NVARCHAR(200)   NOT NULL,
    Author          NVARCHAR(100)   NOT NULL,
    Publisher       NVARCHAR(100)   NULL,
    PublishedYear   INT             NULL,
    Category        NVARCHAR(50)    NULL,
    TotalCopies     INT             NOT NULL,
    AvailableCopies INT             NOT NULL,
    Location        NVARCHAR(50)    NULL,
    CONSTRAINT PK_LibraryBooks PRIMARY KEY CLUSTERED (BookID),
    CONSTRAINT UQ_LibraryBooks_ISBN UNIQUE (ISBN),
    CONSTRAINT CK_LibraryBooks_TotalCopies CHECK (TotalCopies >= 0),
    CONSTRAINT CK_LibraryBooks_AvailableCopies CHECK (AvailableCopies >= 0 AND AvailableCopies <= TotalCopies),
    CONSTRAINT CK_LibraryBooks_PublishedYear CHECK (PublishedYear IS NULL OR PublishedYear BETWEEN 1400 AND 2100)
);
GO

-- 6.2 Library loans
CREATE TABLE dbo.LibraryLoans (
    LoanID      INT             IDENTITY(1,1) NOT NULL,
    BookID      INT             NOT NULL,
    StudentID   INT             NOT NULL,
    LoanDate    DATE            NOT NULL CONSTRAINT DF_LibraryLoans_LoanDate DEFAULT (CAST(GETDATE() AS DATE)),
    DueDate     DATE            NOT NULL,
    ReturnDate  DATE            NULL,
    Status      NVARCHAR(20)    NOT NULL CONSTRAINT DF_LibraryLoans_Status DEFAULT ('OnLoan'),
    CONSTRAINT PK_LibraryLoans PRIMARY KEY CLUSTERED (LoanID),
    CONSTRAINT FK_LibraryLoans_LibraryBooks FOREIGN KEY (BookID)
        REFERENCES dbo.LibraryBooks (BookID),
    CONSTRAINT FK_LibraryLoans_Students FOREIGN KEY (StudentID)
        REFERENCES dbo.Students (StudentID),
    CONSTRAINT CK_LibraryLoans_Status CHECK (Status IN ('OnLoan','Returned','Overdue')),
    CONSTRAINT CK_LibraryLoans_Dates CHECK (ReturnDate IS NULL OR ReturnDate >= LoanDate)
);
GO

/* ----------------------------------------------------------------------------
   7. Finance
   ---------------------------------------------------------------------------- */

-- 7.1 Fees
CREATE TABLE dbo.Fees (
    FeeID          INT             IDENTITY(1,1) NOT NULL,
    StudentID      INT             NOT NULL,
    FeeType        NVARCHAR(50)    NOT NULL,
    FeeDue         DECIMAL(10,2)   NOT NULL,
    AcademicYear   CHAR(9)         NOT NULL,
    DueDate        DATE            NULL,
    Status         NVARCHAR(20)    NOT NULL CONSTRAINT DF_Fees_Status DEFAULT ('Unpaid'),
    CONSTRAINT PK_Fees PRIMARY KEY CLUSTERED (FeeID),
    CONSTRAINT FK_Fees_Students FOREIGN KEY (StudentID)
        REFERENCES dbo.Students (StudentID),
    CONSTRAINT CK_Fees_FeeDue CHECK (FeeDue >= 0),
    CONSTRAINT CK_Fees_Status CHECK (Status IN ('Unpaid','Partial','Paid','Waived'))
);
GO

-- 7.2 Fee payments
CREATE TABLE dbo.FeePayments (
    PaymentID      INT             IDENTITY(1,1) NOT NULL,
    FeeID          INT             NOT NULL,
    StudentID      INT             NOT NULL,
    AmountPaid     DECIMAL(10,2)   NOT NULL,
    PaymentDate    DATE            NOT NULL CONSTRAINT DF_FeePayments_PaymentDate DEFAULT (CAST(GETDATE() AS DATE)),
    PaymentMethod  NVARCHAR(30)    NOT NULL,
    Reference      NVARCHAR(50)    NULL,
    CONSTRAINT PK_FeePayments PRIMARY KEY CLUSTERED (PaymentID),
    CONSTRAINT FK_FeePayments_Fees FOREIGN KEY (FeeID)
        REFERENCES dbo.Fees (FeeID),
    CONSTRAINT FK_FeePayments_Students FOREIGN KEY (StudentID)
        REFERENCES dbo.Students (StudentID),
    CONSTRAINT CK_FeePayments_AmountPaid CHECK (AmountPaid > 0),
    CONSTRAINT CK_FeePayments_Method CHECK (PaymentMethod IN ('BankTransfer','Card','Bursary','Cash'))
);
GO

/* ----------------------------------------------------------------------------
   8. System users (application authentication)
   ---------------------------------------------------------------------------- */
CREATE TABLE dbo.SystemUsers (
    UserID        INT             IDENTITY(1,1) NOT NULL,
    Username      NVARCHAR(50)    NOT NULL,
    PasswordHash  NVARCHAR(255)   NOT NULL,
    FullName      NVARCHAR(100)   NOT NULL,
    Role          NVARCHAR(20)    NOT NULL,
    IsActive      BIT             NOT NULL CONSTRAINT DF_SystemUsers_IsActive DEFAULT (1),
    CONSTRAINT PK_SystemUsers PRIMARY KEY CLUSTERED (UserID),
    CONSTRAINT UQ_SystemUsers_Username UNIQUE (Username),
    CONSTRAINT CK_SystemUsers_Role CHECK (Role IN ('Admin','Registrar','Lecturer','Finance','Librarian'))
);
GO

/* ----------------------------------------------------------------------------
   9. Indexes for foreign keys and common lookups
      (UNIQUE constraints above already index StudentNumber, Email and CourseCode.)
   ---------------------------------------------------------------------------- */

-- Students: name searches used by the student list screen
CREATE INDEX IX_Students_LastName_FirstName ON dbo.Students (LastName, FirstName);
CREATE INDEX IX_Students_DepartmentID       ON dbo.Students (DepartmentID);
CREATE INDEX IX_Students_Status             ON dbo.Students (Status);

-- Staff
CREATE INDEX IX_Staff_DepartmentID ON dbo.Staff (DepartmentID);

-- Courses
CREATE INDEX IX_Courses_DepartmentID ON dbo.Courses (DepartmentID);
CREATE INDEX IX_Courses_LecturerID   ON dbo.Courses (LecturerID);
CREATE INDEX IX_Courses_IsActive     ON dbo.Courses (IsActive);

-- Enrolments
CREATE INDEX IX_Enrolments_StudentID   ON dbo.Enrolments (StudentID);
CREATE INDEX IX_Enrolments_CourseID    ON dbo.Enrolments (CourseID);
CREATE INDEX IX_Enrolments_AcademicYear ON dbo.Enrolments (AcademicYear, Semester);

-- Assessments
CREATE INDEX IX_Assessments_CourseID ON dbo.Assessments (CourseID);

-- Grades
CREATE INDEX IX_Grades_EnrolmentID  ON dbo.Grades (EnrolmentID);
CREATE INDEX IX_Grades_AssessmentID ON dbo.Grades (AssessmentID);

-- Timetable
CREATE INDEX IX_TimetableSessions_CourseID ON dbo.TimetableSessions (CourseID);
CREATE INDEX IX_TimetableSessions_SessionDate ON dbo.TimetableSessions (SessionDate);

/* ----------------------------------------------------------------------------
   6. Attendance
   ---------------------------------------------------------------------------- */

CREATE TABLE dbo.Attendance (
    AttendanceID   INT             IDENTITY(1,1) NOT NULL,
    StudentID      INT             NOT NULL,
    CourseID       INT             NOT NULL,
    SessionDate    DATE            NOT NULL,
    Status         NVARCHAR(20)    NOT NULL CONSTRAINT DF_Attendance_Status DEFAULT ('Present') CHECK (Status IN ('Present','Late','Absent','Excused')),
    RecordedAt     DATETIME        NOT NULL CONSTRAINT DF_Attendance_RecordedAt DEFAULT (GETDATE()),
    CONSTRAINT PK_Attendance PRIMARY KEY CLUSTERED (AttendanceID),
    CONSTRAINT UQ_Attendance_Student_Course_Date UNIQUE (StudentID, CourseID, SessionDate),
    CONSTRAINT FK_Attendance_Students FOREIGN KEY (StudentID) REFERENCES dbo.Students (StudentID),
    CONSTRAINT FK_Attendance_Courses FOREIGN KEY (CourseID) REFERENCES dbo.Courses (CourseID)
);
GO

CREATE INDEX IX_Attendance_StudentID ON dbo.Attendance (StudentID);
CREATE INDEX IX_Attendance_CourseID ON dbo.Attendance (CourseID);

/* ----------------------------------------------------------------------------
   7. Library (legacy application model)
   ---------------------------------------------------------------------------- */

CREATE TABLE dbo.Books (
    BookID           INT             IDENTITY(1,1) NOT NULL,
    Title            NVARCHAR(200)   NOT NULL,
    Author           NVARCHAR(100)   NOT NULL,
    ISBN             NVARCHAR(20)    UNIQUE NULL,
    Quantity         INT             NOT NULL CONSTRAINT DF_Books_Quantity DEFAULT (1) CHECK (Quantity > 0),
    AvailableCopies  INT             NOT NULL CONSTRAINT DF_Books_AvailableCopies DEFAULT (1),
    Description      NVARCHAR(500)   NULL,
    CreatedAt        DATETIME        NOT NULL CONSTRAINT DF_Books_CreatedAt DEFAULT (GETDATE()),
    CONSTRAINT PK_Books PRIMARY KEY CLUSTERED (BookID),
    CONSTRAINT CK_Books_AvailableCopies CHECK (AvailableCopies >= 0 AND AvailableCopies <= Quantity)
);
GO

CREATE TABLE dbo.Members (
    MemberID         INT             IDENTITY(1,1) NOT NULL,
    FirstName        NVARCHAR(50)    NOT NULL,
    LastName         NVARCHAR(50)    NOT NULL,
    Email            NVARCHAR(100)   NOT NULL CONSTRAINT UQ_Members_Email UNIQUE,
    Phone            NVARCHAR(20)    NULL,
    DateJoined       DATETIME        NOT NULL CONSTRAINT DF_Members_DateJoined DEFAULT (GETDATE()),
    Status           NVARCHAR(20)    NOT NULL CONSTRAINT DF_Members_Status DEFAULT ('Active') CHECK (Status IN ('Active','Inactive','Suspended')),
    CONSTRAINT PK_Members PRIMARY KEY CLUSTERED (MemberID)
);
GO

CREATE TABLE dbo.Loans (
    LoanID           INT             IDENTITY(1,1) NOT NULL,
    MemberID         INT             NOT NULL,
    BookID           INT             NOT NULL,
    DateOut          DATE            NOT NULL CONSTRAINT DF_Loans_DateOut DEFAULT (GETDATE()),
    DueDate          DATE            NOT NULL,
    DateReturned     DATE            NULL,
    Status           NVARCHAR(20)    NOT NULL CONSTRAINT DF_Loans_Status DEFAULT ('borrowed') CHECK (Status IN ('borrowed','returned','overdue','lost')),
    CONSTRAINT PK_Loans PRIMARY KEY CLUSTERED (LoanID),
    CONSTRAINT FK_Loans_Members FOREIGN KEY (MemberID) REFERENCES dbo.Members (MemberID),
    CONSTRAINT FK_Loans_Books FOREIGN KEY (BookID) REFERENCES dbo.Books (BookID)
);
GO

PRINT 'Schema created successfully in StudentManagementDB.';
GO
