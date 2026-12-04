/* ============================================================================
   Student Management System (SMS)
   File:        03_seed.sql
   Purpose:     Rerunnable demo data for the SMS dashboard and core screens.
   Target:      SQL Server 2019+ / SQL Server Express
   Run after:   01_schema.sql and 02_procedures.sql
   ============================================================================ */

USE StudentManagementDB;
GO

SET NOCOUNT ON;
GO

/* ----------------------------------------------------------------------------
   1. Clear existing data in foreign-key-safe order (children first).
   ---------------------------------------------------------------------------- */
DELETE FROM dbo.FeePayments;
DELETE FROM dbo.Fees;
DELETE FROM dbo.LibraryLoans;
DELETE FROM dbo.LibraryBooks;
DELETE FROM dbo.Attendance;
DELETE FROM dbo.TimetableSessions;
DELETE FROM dbo.Grades;
DELETE FROM dbo.Assessments;
DELETE FROM dbo.Enrolments;
DELETE FROM dbo.Courses;
DELETE FROM dbo.Students;
DELETE FROM dbo.Staff;
DELETE FROM dbo.AcademicYears;
DELETE FROM dbo.Departments;
DELETE FROM dbo.SystemUsers;
GO

/* ----------------------------------------------------------------------------
   2. Reset identity counters so IDs start at 1 on every run.
   ---------------------------------------------------------------------------- */
DBCC CHECKIDENT ('dbo.FeePayments', RESEED, 0);
DBCC CHECKIDENT ('dbo.Fees', RESEED, 0);
DBCC CHECKIDENT ('dbo.LibraryLoans', RESEED, 0);
DBCC CHECKIDENT ('dbo.LibraryBooks', RESEED, 0);
DBCC CHECKIDENT ('dbo.Attendance', RESEED, 0);
DBCC CHECKIDENT ('dbo.TimetableSessions', RESEED, 0);
DBCC CHECKIDENT ('dbo.Grades', RESEED, 0);
DBCC CHECKIDENT ('dbo.Assessments', RESEED, 0);
DBCC CHECKIDENT ('dbo.Enrolments', RESEED, 0);
DBCC CHECKIDENT ('dbo.Courses', RESEED, 0);
DBCC CHECKIDENT ('dbo.Students', RESEED, 0);
DBCC CHECKIDENT ('dbo.Staff', RESEED, 0);
DBCC CHECKIDENT ('dbo.AcademicYears', RESEED, 0);
DBCC CHECKIDENT ('dbo.Departments', RESEED, 0);
DBCC CHECKIDENT ('dbo.SystemUsers', RESEED, 0);
GO

/* ----------------------------------------------------------------------------
   3. Departments and academic years
   ---------------------------------------------------------------------------- */
INSERT INTO dbo.Departments (DeptCode, DeptName) VALUES
    ('CS',  N'Computer Science'),
    ('BUS', N'Business'),
    ('ENG', N'Engineering'),
    ('SCI', N'Science'),
    ('EDU', N'Education');

INSERT INTO dbo.AcademicYears (YearLabel, StartDate, EndDate, IsCurrent) VALUES
    ('2023/2024', '2023-09-01', '2024-08-31', 0),
    ('2024/2025', '2024-09-01', '2025-08-31', 1);
GO

/* ----------------------------------------------------------------------------
   4. Staff (one lecturer per department)
   ---------------------------------------------------------------------------- */
DECLARE @DeptCS  INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'CS');
DECLARE @DeptBUS INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'BUS');
DECLARE @DeptENG INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'ENG');
DECLARE @DeptSCI INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'SCI');
DECLARE @DeptEDU INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'EDU');

INSERT INTO dbo.Staff (StaffNumber, Title, FirstName, LastName, Email, DepartmentID, IsActive) VALUES
    ('STF-001', N'Dr',   N'Mohamed', N'Kamara',  N'mohamed.kamara@university.edu.sl',  @DeptCS,  1),
    ('STF-002', N'Prof', N'Aminata', N'Bangura', N'aminata.bangura@university.edu.sl', @DeptBUS, 1),
    ('STF-003', N'Mr',   N'Ibrahim', N'Sesay',   N'ibrahim.sesay@university.edu.sl',   @DeptENG, 1),
    ('STF-004', N'Ms',   N'Fatmata', N'Conteh',  N'fatmata.conteh@university.edu.sl',  @DeptSCI, 1),
    ('STF-005', N'Dr',   N'Samuel',  N'Johnson', N'samuel.johnson@university.edu.sl',  @DeptEDU, 1);
GO

DECLARE @StaffCS  INT = (SELECT StaffID FROM dbo.Staff WHERE StaffNumber = 'STF-001');
DECLARE @StaffBUS INT = (SELECT StaffID FROM dbo.Staff WHERE StaffNumber = 'STF-002');
DECLARE @StaffENG INT = (SELECT StaffID FROM dbo.Staff WHERE StaffNumber = 'STF-003');
DECLARE @StaffSCI INT = (SELECT StaffID FROM dbo.Staff WHERE StaffNumber = 'STF-004');
DECLARE @StaffEDU INT = (SELECT StaffID FROM dbo.Staff WHERE StaffNumber = 'STF-005');

DECLARE @DeptCS2  INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'CS');
DECLARE @DeptBUS2 INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'BUS');
DECLARE @DeptENG2 INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'ENG');
DECLARE @DeptSCI2 INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'SCI');
DECLARE @DeptEDU2 INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'EDU');

/* ----------------------------------------------------------------------------
   5. Courses (2 CS, 2 Business, 1 Engineering, 1 Science, 1 Education,
      1 cross-listed general studies course).
   ---------------------------------------------------------------------------- */
INSERT INTO dbo.Courses (CourseCode, CourseName, DepartmentID, LecturerID, Level, Semester, Credits, MaxStudents, IsActive) VALUES
    ('CSC301', N'Data Structures and Algorithms',        @DeptCS2,  @StaffCS,  N'BSc',        1, 20, 60, 1),
    ('CSD624', N'Advanced Database Management',          @DeptCS2,  @StaffCS,  N'MSc',        1, 15, 40, 1),
    ('BUS210', N'Principles of Management',              @DeptBUS2, @StaffBUS, N'BSc',        2, 15, 50, 1),
    ('BUS505', N'Strategic Financial Management',        @DeptBUS2, @StaffBUS, N'MSc',        1, 20, 40, 1),
    ('ENG220', N'Engineering Mathematics II',            @DeptENG2, @StaffENG, N'BSc',        2, 20, 45, 1),
    ('SCI110', N'Introduction to Environmental Science', @DeptSCI2, @StaffSCI, N'Foundation', 1, 10, 55, 1),
    ('EDU310', N'Curriculum Design and Assessment',      @DeptEDU2, @StaffEDU, N'BSc',        2, 15, 35, 1),
    ('GST401', N'Research Methods and Academic Writing', @DeptCS2,  @StaffCS,  N'PhD',        1, 10, 60, 1);
GO

/* ----------------------------------------------------------------------------
   6. Students (24): 21 Active, 2 Graduated, 1 Suspended.
   ---------------------------------------------------------------------------- */
DECLARE @D1 INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'CS');
DECLARE @D2 INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'BUS');
DECLARE @D3 INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'ENG');
DECLARE @D4 INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'SCI');
DECLARE @D5 INT = (SELECT DepartmentID FROM dbo.Departments WHERE DeptCode = 'EDU');

INSERT INTO dbo.Students
    (StudentNumber, FirstName, LastName, DateOfBirth, Gender, Email, Phone, Address,
     DepartmentID, EnrolmentYear, ProgrammeLevel, Status)
VALUES
    ('STU-2024-001', N'Aminata',       N'Kamara',     '2002-03-14', 'F', N'aminata.kamara@student.university.edu.sl',     '+232 76 111 201', N'12 Wilkinson Road, Freetown',           @D1, 2024, N'BSc',         N'Active'),
    ('STU-2024-002', N'Mohamed',       N'Sesay',      '2001-07-22', 'M', N'mohamed.sesay@student.university.edu.sl',      '+232 77 222 302', N'45 Circular Road, Freetown',            @D1, 2023, N'BSc',         N'Active'),
    ('STU-2024-003', N'Fatmata',       N'Bangura',    '2003-01-09', 'F', N'fatmata.bangura@student.university.edu.sl',    '+232 78 333 403', N'8 Kissy Road, Freetown',                @D2, 2024, N'BSc',         N'Active'),
    ('STU-2024-004', N'Ibrahim',       N'Conteh',     '2000-11-30', 'M', N'ibrahim.conteh@student.university.edu.sl',     '+232 76 444 504', N'23 Regent Road, Freetown',              @D3, 2023, N'BSc',         N'Active'),
    ('STU-2024-005', N'Mariama',       N'Jalloh',     '1999-05-18', 'F', N'mariama.jalloh@student.university.edu.sl',     '+232 77 555 605', N'7 Hill Station, Freetown',              @D1, 2023, N'MSc',         N'Active'),
    ('STU-2024-006', N'Samuel',        N'Johnson',    '1998-09-02', 'M', N'samuel.johnson@student.university.edu.sl',     '+232 78 666 706', N'19 Spur Road, Freetown',                @D2, 2024, N'MSc',         N'Active'),
    ('STU-2024-007', N'Hawa',          N'Turay',      '2002-12-11', 'F', N'hawa.turay@student.university.edu.sl',         '+232 76 777 807', N'31 Bathurst Street, Freetown',          @D4, 2024, N'BSc',         N'Active'),
    ('STU-2024-008', N'Abdul Rahman',  N'Koroma',     '2001-04-27', 'M', N'abdulrahman.koroma@student.university.edu.sl', '+232 77 888 908', N'5 Mountain Cut, Freetown',              @D5, 2023, N'BSc',         N'Active'),
    ('STU-2024-009', N'Zainab',        N'Mansaray',   '2003-06-15', 'F', N'zainab.mansaray@student.university.edu.sl',    '+232 78 999 109', N'14 Sanders Street, Freetown',           @D2, 2024, N'BSc',         N'Active'),
    ('STU-2024-010', N'David',         N'Okonkwo',    '2000-02-08', 'M', N'david.okonkwo@student.university.edu.sl',      '+234 803 111 210', N'22 Awolowo Road, Lagos, Nigeria',      @D3, 2023, N'BSc',         N'Graduated'),
    ('STU-2024-011', N'Grace',         N'Wanjiku',    '1999-08-19', 'F', N'grace.wanjiku@student.university.edu.sl',      '+254 722 333 410', N'10 Ngong Road, Nairobi, Kenya',        @D1, 2023, N'MSc',         N'Active'),
    ('STU-2024-012', N'Alhaji',        N'Kanu',       '2002-10-05', 'M', N'alhaji.kanu@student.university.edu.sl',        '+232 76 121 510', N'3 Lumley Beach Road, Freetown',         @D4, 2024, N'BSc',         N'Active'),
    ('STU-2024-013', N'Isatu',         N'Bangura',    '2001-03-23', 'F', N'isatu.bangura@student.university.edu.sl',      '+232 77 232 620', N'27 Fourah Bay Road, Freetown',          @D5, 2023, N'BSc',         N'Active'),
    ('STU-2024-014', N'Emmanuel',      N'Kargbo',     '2003-07-07', 'M', N'emmanuel.kargbo@student.university.edu.sl',    '+232 78 343 730', N'9 Tengbeh Town, Freetown',              @D2, 2024, N'BSc',         N'Active'),
    ('STU-2024-015', N'Kadiatu',       N'Sesay',      '2000-01-16', 'F', N'kadiatu.sesay@student.university.edu.sl',      '+232 76 454 840', N'16 Old Railway Line, Freetown',         @D1, 2023, N'BSc',         N'Suspended'),
    ('STU-2024-016', N'Joseph',        N'Taylor',     '1998-12-03', 'M', N'joseph.taylor@student.university.edu.sl',      '+231 886 555 950', N'4 Tubman Boulevard, Monrovia, Liberia', @D5, 2024, N'PhD',         N'Active'),
    ('STU-2024-017', N'Adama',         N'Conteh',     '2002-09-28', 'F', N'adama.conteh@student.university.edu.sl',       '+232 77 676 060', N'11 Wilberforce, Freetown',              @D4, 2024, N'BSc',         N'Active'),
    ('STU-2024-018', N'Peter',         N'Massaquoi',  '2001-05-12', 'M', N'peter.massaquoi@student.university.edu.sl',    '+232 78 787 170', N'20 Calaba Town, Freetown',              @D3, 2023, N'BSc',         N'Active'),
    ('STU-2024-019', N'Bintu',         N'Kamara',     '2003-02-20', 'F', N'bintu.kamara@student.university.edu.sl',       '+232 76 898 280', N'6 Congo Cross, Freetown',               @D2, 2024, N'BSc',         N'Active'),
    ('STU-2024-020', N'Abu Bakarr',    N'Jalloh',     '2000-06-06', 'M', N'abubakarr.jalloh@student.university.edu.sl',   '+232 77 909 390', N'2 Juba Hill, Freetown',                 @D1, 2024, N'MSc',         N'Active'),
    ('STU-2024-021', N'Memuna',        N'Koroma',     '1999-11-14', 'F', N'memuna.koroma@student.university.edu.sl',      '+232 78 101 410', N'29 Kissy Bye-Pass, Freetown',           @D4, 2024, N'Foundation',  N'Active'),
    ('STU-2024-022', N'Kwame',         N'Mensah',     '2003-04-01', 'M', N'kwame.mensah@student.university.edu.sl',       '+233 244 222 520', N'15 Oxford Street, Accra, Ghana',      @D2, 2023, N'BSc',         N'Graduated'),
    ('STU-2024-023', N'Sia',           N'Fofanah',    '2002-08-25', 'F', N'sia.fofanah@student.university.edu.sl',        '+232 76 313 630', N'18 Allen Town, Freetown',               @D5, 2024, N'BSc',         N'Active'),
    ('STU-2024-024', N'Mohamed Lamin', N'Turay',      '2001-10-17', 'M', N'mohamed.turay@student.university.edu.sl',      '+232 77 424 740', N'13 Kissy Mess-Mess, Freetown',          @D3, 2024, N'BSc',         N'Active');
GO

/* ----------------------------------------------------------------------------
   7. Enrolments (46 active enrolments for 2024/2025, every course represented).
   ---------------------------------------------------------------------------- */
DECLARE @EnrolMap TABLE (StudentNumber VARCHAR(20) NOT NULL, CourseCode VARCHAR(10) NOT NULL);

INSERT INTO @EnrolMap (StudentNumber, CourseCode) VALUES
    -- CSC301: Data Structures and Algorithms
    ('STU-2024-001', 'CSC301'),
    ('STU-2024-002', 'CSC301'),
    ('STU-2024-005', 'CSC301'),
    ('STU-2024-011', 'CSC301'),
    ('STU-2024-015', 'CSC301'),
    ('STU-2024-020', 'CSC301'),
    ('STU-2024-024', 'CSC301'),
    -- CSD624: Advanced Database Management
    ('STU-2024-005', 'CSD624'),
    ('STU-2024-011', 'CSD624'),
    ('STU-2024-020', 'CSD624'),
    -- BUS210: Principles of Management
    ('STU-2024-003', 'BUS210'),
    ('STU-2024-006', 'BUS210'),
    ('STU-2024-009', 'BUS210'),
    ('STU-2024-014', 'BUS210'),
    ('STU-2024-019', 'BUS210'),
    ('STU-2024-022', 'BUS210'),
    -- BUS505: Strategic Financial Management
    ('STU-2024-006', 'BUS505'),
    ('STU-2024-014', 'BUS505'),
    ('STU-2024-019', 'BUS505'),
    ('STU-2024-022', 'BUS505'),
    -- ENG220: Engineering Mathematics II
    ('STU-2024-004', 'ENG220'),
    ('STU-2024-010', 'ENG220'),
    ('STU-2024-018', 'ENG220'),
    ('STU-2024-024', 'ENG220'),
    -- SCI110: Introduction to Environmental Science
    ('STU-2024-007', 'SCI110'),
    ('STU-2024-012', 'SCI110'),
    ('STU-2024-017', 'SCI110'),
    ('STU-2024-021', 'SCI110'),
    -- EDU310: Curriculum Design and Assessment
    ('STU-2024-008', 'EDU310'),
    ('STU-2024-013', 'EDU310'),
    ('STU-2024-016', 'EDU310'),
    ('STU-2024-023', 'EDU310'),
    -- GST401: Research Methods and Academic Writing (cross-listed)
    ('STU-2024-001', 'GST401'),
    ('STU-2024-002', 'GST401'),
    ('STU-2024-005', 'GST401'),
    ('STU-2024-008', 'GST401'),
    ('STU-2024-010', 'GST401'),
    ('STU-2024-011', 'GST401'),
    ('STU-2024-013', 'GST401'),
    ('STU-2024-015', 'GST401'),
    ('STU-2024-016', 'GST401'),
    ('STU-2024-018', 'GST401'),
    ('STU-2024-020', 'GST401'),
    ('STU-2024-022', 'GST401'),
    ('STU-2024-023', 'GST401'),
    ('STU-2024-024', 'GST401');

INSERT INTO dbo.Enrolments (StudentID, CourseID, AcademicYear, Semester, EnrolmentDate, Status)
SELECT s.StudentID, c.CourseID, '2024/2025', c.Semester, '2024-09-15', 'Active'
FROM @EnrolMap m
JOIN dbo.Students s ON s.StudentNumber = m.StudentNumber
JOIN dbo.Courses  c ON c.CourseCode   = m.CourseCode;
GO

/* ----------------------------------------------------------------------------
   8. Assessments: three per course (Coursework 30%, Midterm 20%, Final 50%).
   ---------------------------------------------------------------------------- */
INSERT INTO dbo.Assessments (CourseID, AssessmentName, AssessmentType, Weighting, MaxMarks, DueDate)
SELECT
    c.CourseID,
    a.AssessmentName,
    a.AssessmentType,
    a.Weighting,
    100.00,
    DATEADD(DAY, a.DueOffset, CAST('2024-09-15' AS DATE))
FROM dbo.Courses c
CROSS JOIN (VALUES
    ('Coursework', 'Coursework', 30.00, 30),
    ('Midterm',    'Exam',       20.00, 60),
    ('Final Exam', 'Exam',       50.00, 120)
) AS a (AssessmentName, AssessmentType, Weighting, DueOffset);
GO

/* ----------------------------------------------------------------------------
   9. Grades: 41 of the 46 enrolments are graded on all three assessments.
      Marks deliberately include three students with weighted averages < 50
      (STU-2024-015, STU-2024-017 and STU-2024-021) so the "at risk" KPI is > 0.
      A few enrolments are intentionally left ungraded.
   ---------------------------------------------------------------------------- */
DECLARE @Marks TABLE (
    StudentNumber VARCHAR(20)  NOT NULL,
    CourseCode    VARCHAR(10)  NOT NULL,
    Coursework    DECIMAL(5,2) NOT NULL,
    Midterm       DECIMAL(5,2) NOT NULL,
    FinalExam     DECIMAL(5,2) NOT NULL
);

INSERT INTO @Marks (StudentNumber, CourseCode, Coursework, Midterm, FinalExam) VALUES
    ('STU-2024-001', 'CSC301', 78, 74, 80),
    ('STU-2024-001', 'GST401', 76, 73, 79),
    ('STU-2024-002', 'CSC301', 65, 68, 62),
    ('STU-2024-002', 'GST401', 66, 64, 68),
    ('STU-2024-003', 'BUS210', 58, 55, 60),
    ('STU-2024-004', 'ENG220', 62, 59, 65),
    ('STU-2024-005', 'CSC301', 82, 78, 85),
    ('STU-2024-005', 'CSD624', 84, 80, 86),
    ('STU-2024-005', 'GST401', 81, 79, 84),
    ('STU-2024-006', 'BUS210', 70, 66, 72),
    ('STU-2024-006', 'BUS505', 71, 68, 73),
    ('STU-2024-007', 'SCI110', 60, 63, 58),
    ('STU-2024-008', 'EDU310', 55, 58, 52),
    ('STU-2024-010', 'ENG220', 68, 71, 66),
    ('STU-2024-010', 'GST401', 67, 70, 68),
    ('STU-2024-011', 'CSC301', 85, 80, 88),
    ('STU-2024-011', 'CSD624', 86, 82, 89),
    ('STU-2024-011', 'GST401', 84, 81, 87),
    ('STU-2024-013', 'EDU310', 64, 61, 66),
    ('STU-2024-013', 'GST401', 63, 62, 65),
    ('STU-2024-014', 'BUS210', 60, 57, 62),
    ('STU-2024-014', 'BUS505', 59, 61, 58),
    ('STU-2024-015', 'CSC301', 38, 42, 35),
    ('STU-2024-015', 'GST401', 45, 40, 30),
    ('STU-2024-016', 'EDU310', 75, 72, 78),
    ('STU-2024-016', 'GST401', 74, 76, 73),
    ('STU-2024-017', 'SCI110', 52, 48, 40),
    ('STU-2024-018', 'ENG220', 66, 63, 68),
    ('STU-2024-018', 'GST401', 65, 67, 64),
    ('STU-2024-019', 'BUS210', 58, 62, 55),
    ('STU-2024-019', 'BUS505', 57, 59, 56),
    ('STU-2024-020', 'CSC301', 74, 70, 76),
    ('STU-2024-020', 'CSD624', 75, 72, 77),
    ('STU-2024-020', 'GST401', 73, 71, 75),
    ('STU-2024-021', 'SCI110', 40, 35, 45),
    ('STU-2024-022', 'BUS210', 69, 72, 67),
    ('STU-2024-022', 'GST401', 68, 70, 69),
    ('STU-2024-023', 'EDU310', 61, 58, 63),
    ('STU-2024-023', 'GST401', 60, 59, 62),
    ('STU-2024-024', 'ENG220', 57, 54, 59),
    ('STU-2024-024', 'GST401', 56, 58, 55);

INSERT INTO dbo.Grades (EnrolmentID, AssessmentID, MarksObtained, GradeBand)
SELECT
    e.EnrolmentID,
    a.AssessmentID,
    x.Mark,
    CASE
        WHEN (x.Mark / a.MaxMarks) * 100.0 >= 70 THEN 'Distinction'
        WHEN (x.Mark / a.MaxMarks) * 100.0 >= 60 THEN 'Merit'
        WHEN (x.Mark / a.MaxMarks) * 100.0 >= 50 THEN 'Pass'
        ELSE 'Fail'
    END
FROM @Marks m
JOIN dbo.Students s ON s.StudentNumber = m.StudentNumber
JOIN dbo.Courses  c ON c.CourseCode    = m.CourseCode
JOIN dbo.Enrolments e
      ON e.StudentID    = s.StudentID
     AND e.CourseID     = c.CourseID
     AND e.AcademicYear = '2024/2025'
CROSS APPLY (VALUES
    ('Coursework', m.Coursework),
    ('Midterm',    m.Midterm),
    ('Final Exam', m.FinalExam)
) AS x (AssessmentName, Mark)
JOIN dbo.Assessments a
      ON a.CourseID       = c.CourseID
     AND a.AssessmentName = x.AssessmentName;
GO

/* ----------------------------------------------------------------------------
   10. Timetable: two recent sessions per course (within the last three weeks).
   ---------------------------------------------------------------------------- */
DECLARE @TimetableMap TABLE (
    CourseCode VARCHAR(10)  NOT NULL,
    DayOffset  INT          NOT NULL,
    StartTime  TIME(0)      NOT NULL,
    EndTime    TIME(0)      NOT NULL,
    Room       NVARCHAR(50) NULL,
    Topic      NVARCHAR(200) NULL
);

INSERT INTO @TimetableMap (CourseCode, DayOffset, StartTime, EndTime, Room, Topic) VALUES
    ('CSC301', -14, '09:00', '10:30', N'LT-201',     N'Relational Algebra'),
    ('CSC301',  -7, '09:00', '10:30', N'LT-201',     N'Indexing and Query Plans'),
    ('CSD624', -13, '14:00', '16:00', N'PG-105',     N'Transaction Management'),
    ('CSD624',  -6, '14:00', '16:00', N'PG-105',     N'Query Optimisation'),
    ('BUS210', -12, '08:00', '09:30', N'LT-102',     N'Planning and Decision Making'),
    ('BUS210',  -5, '08:00', '09:30', N'LT-102',     N'Organisational Structures'),
    ('BUS505', -11, '11:00', '13:00', N'PG-210',     N'Capital Budgeting'),
    ('BUS505',  -4, '11:00', '13:00', N'PG-210',     N'Risk and Return'),
    ('ENG220', -10, '10:00', '12:00', N'ENG-Lab-1',  N'Differential Equations'),
    ('ENG220',  -3, '10:00', '12:00', N'ENG-Lab-1',  N'Laplace Transforms'),
    ('SCI110',  -9, '13:00', '14:30', N'SCI-Lab-2',  N'Ecosystems'),
    ('SCI110',  -2, '13:00', '14:30', N'SCI-Lab-2',  N'Climate and Sustainability'),
    ('EDU310',  -8, '15:00', '17:00', N'EDU-201',    N'Learning Outcomes'),
    ('EDU310',  -1, '15:00', '17:00', N'EDU-201',    N'Assessment Design'),
    ('GST401', -15, '16:00', '18:00', N'LT-301',     N'Research Ethics'),
    ('GST401',  -8, '16:00', '18:00', N'LT-301',     N'Literature Review Techniques');

INSERT INTO dbo.TimetableSessions (CourseID, SessionDate, StartTime, EndTime, Room, Topic)
SELECT
    c.CourseID,
    DATEADD(DAY, t.DayOffset, CAST(GETDATE() AS DATE)),
    t.StartTime,
    t.EndTime,
    t.Room,
    t.Topic
FROM @TimetableMap t
JOIN dbo.Courses c ON c.CourseCode = t.CourseCode;
GO

/* ----------------------------------------------------------------------------
   11. Attendance for the first session of every course. Statuses cycle
       Present / Late / Absent / Excused and non-present rows carry a note.
   ---------------------------------------------------------------------------- */
;WITH RankedSessions AS (
    SELECT
        TimetableID,
        CourseID,
        ROW_NUMBER() OVER (PARTITION BY CourseID ORDER BY SessionDate, StartTime) AS rn
    FROM dbo.TimetableSessions
)
INSERT INTO dbo.Attendance (StudentID, CourseID, SessionDate, Status, RecordedAt)
SELECT
    e.StudentID,
    rs.CourseID,
    t.SessionDate,
    CASE (e.StudentID + rs.CourseID) % 4
        WHEN 0 THEN N'Present'
        WHEN 1 THEN N'Late'
        WHEN 2 THEN N'Absent'
        ELSE        N'Excused'
    END,
    SYSUTCDATETIME()
FROM RankedSessions rs
JOIN dbo.TimetableSessions t ON t.TimetableID = rs.TimetableID
JOIN dbo.Enrolments e ON e.CourseID = rs.CourseID AND e.Status = 'Active'
WHERE rs.rn = 1;
GO

/* ----------------------------------------------------------------------------
   12. Library books (8) and loans (2 overdue, 1 on loan, 1 returned).
       AvailableCopies reflects the three active loans (returned loan excluded).
   ---------------------------------------------------------------------------- */
INSERT INTO dbo.LibraryBooks
    (ISBN, Title, Author, Publisher, PublishedYear, Category, TotalCopies, AvailableCopies, Location)
VALUES
    ('978-0-13-468599-1', N'Database System Concepts',            N'Abraham Silberschatz', N'McGraw-Hill', 2019, N'Computing', 5, 4, N'A-01-03'),
    ('978-0-321-12521-7', N'Clean Code',                          N'Robert C. Martin',     N'Prentice Hall', 2008, N'Computing', 4, 4, N'A-01-05'),
    ('978-0-596-51774-8', N'JavaScript: The Definitive Guide',    N'David Flanagan',       N'O''Reilly Media', 2020, N'Computing', 3, 3, N'A-02-01'),
    ('978-0-19-857019-7', N'Fundamentals of Physics',             N'David Halliday',       N'Wiley', 2013, N'Science', 6, 5, N'B-01-02'),
    ('978-0-13-110362-7', N'The C Programming Language',          N'Brian W. Kernighan',   N'Prentice Hall', 1988, N'Science', 4, 4, N'A-02-04'),
    ('978-0-07-811270-0', N'Principles of Economics',             N'N. Gregory Mankiw',    N'Cengage Learning', 2017, N'Business', 5, 5, N'C-01-01'),
    ('978-0-13-235088-4', N'Organizational Behavior',             N'Stephen P. Robbins',   N'Pearson', 2019, N'Business', 3, 3, N'C-01-04'),
    ('978-0-306-40615-7', N'Cosmos',                              N'Carl Sagan',           N'Random House', 1980, N'Science', 2, 1, N'B-02-03');
GO

DECLARE @LoanMap TABLE (
    ISBN          VARCHAR(20) NOT NULL,
    StudentNumber VARCHAR(20) NOT NULL,
    LoanOffset    INT         NOT NULL,
    DueOffset     INT         NOT NULL,
    ReturnOffset  INT         NULL,
    Status        NVARCHAR(20) NOT NULL
);

INSERT INTO @LoanMap (ISBN, StudentNumber, LoanOffset, DueOffset, ReturnOffset, Status) VALUES
    ('978-0-13-468599-1', 'STU-2024-003', -40, -26, NULL, N'Overdue'),
    ('978-0-19-857019-7', 'STU-2024-009', -35, -21, NULL, N'Overdue'),
    ('978-0-306-40615-7', 'STU-2024-012',  -5,   9, NULL, N'OnLoan'),
    ('978-0-321-12521-7', 'STU-2024-001', -20,  -6,   -8, N'Returned');

INSERT INTO dbo.LibraryLoans (BookID, StudentID, LoanDate, DueDate, ReturnDate, Status)
SELECT
    b.BookID,
    s.StudentID,
    DATEADD(DAY, l.LoanOffset, CAST(GETDATE() AS DATE)),
    DATEADD(DAY, l.DueOffset,  CAST(GETDATE() AS DATE)),
    CASE WHEN l.ReturnOffset IS NULL THEN NULL
         ELSE DATEADD(DAY, l.ReturnOffset, CAST(GETDATE() AS DATE)) END,
    l.Status
FROM @LoanMap l
JOIN dbo.LibraryBooks b ON b.ISBN = l.ISBN
JOIN dbo.Students    s ON s.StudentNumber = l.StudentNumber;

-- Keep availability consistent with active (not returned) loans.
UPDATE b
SET AvailableCopies = b.TotalCopies - (
    SELECT COUNT(*)
    FROM dbo.LibraryLoans l
    WHERE l.BookID = b.BookID
      AND l.ReturnDate IS NULL
)
FROM dbo.LibraryBooks b;
GO

/* ----------------------------------------------------------------------------
   13. Fees: Tuition + Library fee for every student in 2024/2025.
       Fee status is recalculated from payments afterwards.
   ---------------------------------------------------------------------------- */
INSERT INTO dbo.Fees (StudentID, FeeType, FeeDue, AcademicYear, DueDate, Status)
SELECT
    StudentID,
    N'Tuition',
    CASE ProgrammeLevel
        WHEN 'Foundation' THEN 3200.00
        WHEN 'BSc'        THEN 4200.00
        WHEN 'MSc'        THEN 5200.00
        WHEN 'PhD'        THEN 5800.00
        ELSE 4200.00
    END,
    '2024/2025',
    '2024-10-31',
    N'Unpaid'
FROM dbo.Students;

INSERT INTO dbo.Fees (StudentID, FeeType, FeeDue, AcademicYear, DueDate, Status)
SELECT StudentID, N'Library', 150.00, '2024/2025', '2024-11-30', N'Unpaid'
FROM dbo.Students;
GO

DECLARE @PayMap TABLE (
    StudentNumber VARCHAR(20)  NOT NULL,
    FeeType       NVARCHAR(50) NOT NULL,
    Amount        DECIMAL(10,2) NOT NULL,
    Method        NVARCHAR(30) NOT NULL,
    Reference     NVARCHAR(50) NULL,
    PayDate       DATE         NOT NULL
);

INSERT INTO @PayMap (StudentNumber, FeeType, Amount, Method, Reference, PayDate) VALUES
    ('STU-2024-001', N'Tuition', 4200.00, N'BankTransfer', N'TRX-1001', '2024-09-20'),
    ('STU-2024-001', N'Library',  150.00, N'Card',         N'TRX-1002', '2024-09-20'),
    ('STU-2024-002', N'Tuition', 2000.00, N'Card',         N'TRX-1003', '2024-10-04'),
    ('STU-2024-003', N'Tuition', 4200.00, N'Bursary',      N'BUR-2001', '2024-09-18'),
    ('STU-2024-003', N'Library',  150.00, N'Cash',         N'RCP-3001', '2024-09-18'),
    ('STU-2024-004', N'Library',  150.00, N'Cash',         N'RCP-3002', '2024-10-12'),
    ('STU-2024-005', N'Tuition', 5200.00, N'BankTransfer', N'TRX-1004', '2024-09-25'),
    ('STU-2024-006', N'Tuition', 3000.00, N'Card',         N'TRX-1005', '2024-10-08'),
    ('STU-2024-009', N'Library',  150.00, N'Cash',         N'RCP-3003', '2024-10-15'),
    ('STU-2024-011', N'Tuition', 5200.00, N'BankTransfer', N'TRX-1006', '2024-09-22'),
    ('STU-2024-011', N'Library',  150.00, N'Card',         N'TRX-1007', '2024-09-22'),
    ('STU-2024-014', N'Tuition', 1500.00, N'Cash',         N'RCP-3004', '2024-10-19'),
    ('STU-2024-016', N'Tuition', 5800.00, N'Bursary',      N'BUR-2002', '2024-09-16'),
    ('STU-2024-016', N'Library',  150.00, N'Cash',         N'RCP-3005', '2024-09-16'),
    ('STU-2024-020', N'Tuition', 2500.00, N'Card',         N'TRX-1008', '2024-10-21'),
    ('STU-2024-022', N'Tuition', 4200.00, N'BankTransfer', N'TRX-1009', '2024-09-19');

INSERT INTO dbo.FeePayments (FeeID, StudentID, AmountPaid, PaymentDate, PaymentMethod, Reference)
SELECT f.FeeID, f.StudentID, p.Amount, p.PayDate, p.Method, p.Reference
FROM @PayMap p
JOIN dbo.Students s ON s.StudentNumber = p.StudentNumber
JOIN dbo.Fees     f
      ON f.StudentID    = s.StudentID
     AND f.FeeType      = p.FeeType
     AND f.AcademicYear = '2024/2025';
GO

-- Recalculate fee status from the payments just inserted.
UPDATE f
SET Status = CASE
    WHEN p.TotalPaid >= f.FeeDue THEN N'Paid'
    WHEN p.TotalPaid > 0         THEN N'Partial'
    ELSE                              N'Unpaid'
END
FROM dbo.Fees f
LEFT JOIN (
    SELECT FeeID, SUM(AmountPaid) AS TotalPaid
    FROM dbo.FeePayments
    GROUP BY FeeID
) p ON p.FeeID = f.FeeID;
GO

/* ----------------------------------------------------------------------------
   14. System users (bcrypt hash below is for the password: Admin@2024!)
   ---------------------------------------------------------------------------- */
INSERT INTO dbo.SystemUsers (Username, PasswordHash, FullName, Role, IsActive) VALUES
    (N'admin',
     N'$2b$12$wciB78u7U1nna/MX26tsee.86MLo86WuHvuqF7eSHz1L1g7bJlMAW',
     N'Dr A.J. Fofanah',
     N'Admin',
     1);
GO

/* ----------------------------------------------------------------------------
   15. Seed summary
   ---------------------------------------------------------------------------- */
SELECT 'Departments'      AS Entity, COUNT(*) AS [Count] FROM dbo.Departments
UNION ALL SELECT 'AcademicYears',      COUNT(*) FROM dbo.AcademicYears
UNION ALL SELECT 'Staff',              COUNT(*) FROM dbo.Staff
UNION ALL SELECT 'Courses',            COUNT(*) FROM dbo.Courses
UNION ALL SELECT 'Students',           COUNT(*) FROM dbo.Students
UNION ALL SELECT 'Enrolments',         COUNT(*) FROM dbo.Enrolments
UNION ALL SELECT 'Assessments',        COUNT(*) FROM dbo.Assessments
UNION ALL SELECT 'Grades',             COUNT(*) FROM dbo.Grades
UNION ALL SELECT 'TimetableSessions',  COUNT(*) FROM dbo.TimetableSessions
UNION ALL SELECT 'Attendance',         COUNT(*) FROM dbo.Attendance
UNION ALL SELECT 'LibraryBooks',       COUNT(*) FROM dbo.LibraryBooks
UNION ALL SELECT 'LibraryLoans',       COUNT(*) FROM dbo.LibraryLoans
UNION ALL SELECT 'Fees',               COUNT(*) FROM dbo.Fees
UNION ALL SELECT 'FeePayments',        COUNT(*) FROM dbo.FeePayments
UNION ALL SELECT 'SystemUsers',        COUNT(*) FROM dbo.SystemUsers;
GO
