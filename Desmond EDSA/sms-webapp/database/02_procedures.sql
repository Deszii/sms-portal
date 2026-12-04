/* ============================================================================
   Student Management System (SMS)
   File:        02_procedures.sql
   Purpose:     Stored procedures for enrolment and grade capture.
   Target:      SQL Server 2019+ / SQL Server Express
   Run after:   01_schema.sql
   ============================================================================ */

USE StudentManagementDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* ----------------------------------------------------------------------------
   usp_EnrolStudent
   Enrols an active student on an active course for a given year/semester.
   Validations:
     - student exists and is Active
     - course exists and is Active
     - capacity (active enrolments) not exceeded
     - no duplicate enrolment for the same student/course/year/semester
   Returns the new EnrolmentID and a confirmation message.
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_EnrolStudent
    @StudentNumber NVARCHAR(20),
    @CourseCode    VARCHAR(10),
    @AcademicYear  CHAR(9),
    @Semester      TINYINT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE
        @StudentID      INT,
        @CourseID       INT,
        @MaxStudents    INT,
        @CurrentCount   INT,
        @EnrolmentID    INT;

    /* --- Validate the semester argument ------------------------------- */
    IF @Semester IS NULL OR @Semester NOT BETWEEN 1 AND 2
        THROW 50007, 'Semester must be 1 or 2.', 1;

    /* --- Validate the student ----------------------------------------- */
    SELECT @StudentID = StudentID
    FROM dbo.Students
    WHERE StudentNumber = @StudentNumber;

    IF @StudentID IS NULL
        THROW 50001, 'Student not found.', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.Students WHERE StudentID = @StudentID AND Status = 'Active')
        THROW 50002, 'Student is not active and cannot be enrolled.', 1;

    /* --- Validate the course ------------------------------------------ */
    SELECT @CourseID = CourseID, @MaxStudents = MaxStudents
    FROM dbo.Courses
    WHERE CourseCode = @CourseCode;

    IF @CourseID IS NULL
        THROW 50003, 'Course not found.', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.Courses WHERE CourseID = @CourseID AND IsActive = 1)
        THROW 50004, 'Course is not active and cannot accept enrolments.', 1;

    /* --- Prevent duplicate enrolment ---------------------------------- */
    IF EXISTS (
        SELECT 1
        FROM dbo.Enrolments
        WHERE StudentID   = @StudentID
          AND CourseID    = @CourseID
          AND AcademicYear = @AcademicYear
          AND Semester    = @Semester
    )
        THROW 50005, 'Student is already enrolled in this course for the selected year and semester.', 1;

    /* --- Enforce capacity --------------------------------------------- */
    SELECT @CurrentCount = COUNT(*)
    FROM dbo.Enrolments
    WHERE CourseID    = @CourseID
      AND AcademicYear = @AcademicYear
      AND Semester    = @Semester
      AND Status      = 'Active';

    IF @CurrentCount >= @MaxStudents
        THROW 50006, 'Course capacity has been reached for this year and semester.', 1;

    /* --- Insert inside a transaction ---------------------------------- */
    BEGIN TRY
        BEGIN TRANSACTION;

        INSERT INTO dbo.Enrolments (StudentID, CourseID, AcademicYear, Semester, Status)
        VALUES (@StudentID, @CourseID, @AcademicYear, @Semester, 'Active');

        SET @EnrolmentID = SCOPE_IDENTITY();

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT
        @EnrolmentID     AS EnrolmentID,
        'Student enrolled successfully.' AS Message;
END;
GO

/* ----------------------------------------------------------------------------
   usp_RecordGrade
   Creates or updates a grade for an enrolment / assessment pair.
   Validations:
     - enrolment exists
     - assessment exists
     - assessment belongs to the course of the enrolment
     - marks are between 0 and the assessment maximum
   Grade band thresholds (percentage of MaxMarks):
     >= 70 Distinction, >= 60 Merit, >= 50 Pass, otherwise Fail
   Returns GradeID, GradeBand and Percentage.
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_RecordGrade
    @EnrolmentID    INT,
    @AssessmentID   INT,
    @MarksObtained  DECIMAL(5,2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE
        @EnrolmentCourseID INT,
        @AssessmentCourseID INT,
        @MaxMarks          DECIMAL(5,2),
        @Percentage        DECIMAL(6,2),
        @GradeBand         NVARCHAR(20);

    /* --- Validate the enrolment --------------------------------------- */
    IF NOT EXISTS (SELECT 1 FROM dbo.Enrolments WHERE EnrolmentID = @EnrolmentID)
        THROW 51001, 'Enrolment not found.', 1;

    /* --- Validate the assessment -------------------------------------- */
    IF NOT EXISTS (SELECT 1 FROM dbo.Assessments WHERE AssessmentID = @AssessmentID)
        THROW 51002, 'Assessment not found.', 1;

    SELECT @EnrolmentCourseID = CourseID
    FROM dbo.Enrolments
    WHERE EnrolmentID = @EnrolmentID;

    SELECT @AssessmentCourseID = CourseID, @MaxMarks = MaxMarks
    FROM dbo.Assessments
    WHERE AssessmentID = @AssessmentID;

    /* --- Assessment must belong to the enrolled course ---------------- */
    IF @AssessmentCourseID <> @EnrolmentCourseID
        THROW 51003, 'Assessment does not belong to the course in this enrolment.', 1;

    /* --- Marks must be within range ----------------------------------- */
    IF @MarksObtained IS NULL OR @MarksObtained < 0 OR @MarksObtained > @MaxMarks
        THROW 51004, 'Marks obtained must be between 0 and the assessment maximum.', 1;

    /* --- Calculate percentage and grade band -------------------------- */
    SET @Percentage = CAST((@MarksObtained / @MaxMarks) * 100.0 AS DECIMAL(6,2));

    SET @GradeBand = CASE
        WHEN @Percentage >= 70 THEN 'Distinction'
        WHEN @Percentage >= 60 THEN 'Merit'
        WHEN @Percentage >= 50 THEN 'Pass'
        ELSE 'Fail'
    END;

    /* --- Upsert the grade --------------------------------------------- */
    BEGIN TRY
        BEGIN TRANSACTION;

        MERGE dbo.Grades AS target
        USING (SELECT @EnrolmentID AS EnrolmentID, @AssessmentID AS AssessmentID) AS source
            ON target.EnrolmentID  = source.EnrolmentID
           AND target.AssessmentID = source.AssessmentID
        WHEN MATCHED THEN
            UPDATE SET
                MarksObtained = @MarksObtained,
                GradeBand     = @GradeBand,
                RecordedAt    = SYSUTCDATETIME()
        WHEN NOT MATCHED THEN
            INSERT (EnrolmentID, AssessmentID, MarksObtained, GradeBand)
            VALUES (@EnrolmentID, @AssessmentID, @MarksObtained, @GradeBand);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT
        GradeID,
        GradeBand,
        @Percentage AS Percentage
    FROM dbo.Grades
    WHERE EnrolmentID  = @EnrolmentID
      AND AssessmentID = @AssessmentID;
END;
GO

PRINT 'Stored procedures created successfully.';
GO

/* ----------------------------------------------------------------------------
   usp_AddBook
   Adds a new book to the catalogue. ISBN must be unique if provided.
   Returns the new BookID.
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_AddBook
    @Title NVARCHAR(200),
    @Author NVARCHAR(100),
    @ISBN NVARCHAR(20),
    @Quantity INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    /* --- Validate Quantity -------------------------------------------- */
    IF @Quantity IS NULL OR @Quantity <= 0
        THROW 60001, 'Quantity must be a positive integer.', 1;

    /* --- Insert the book ---------------------------------------------- */
    BEGIN TRY
        BEGIN TRANSACTION;

        INSERT INTO dbo.Books (Title, Author, ISBN, Quantity, AvailableCopies)
        VALUES (@Title, @Author, @ISBN, @Quantity, @Quantity);

        DECLARE @NewBookID INT = SCOPE_IDENTITY();

        COMMIT TRANSACTION;

        SELECT @NewBookID AS NewBookID;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

/* ----------------------------------------------------------------------------
   usp_IssueBook
   Issues a book to a member. Validates:
     - Book exists and AvailableCopies > 0
     - Member exists and is Active
     - Member doesn't already have 3 active loans
   Decrements AvailableCopies and returns LoanID/DueDate.
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_IssueBook
    @MemberID INT,
    @BookID INT,
    @DateOut DATE
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @MemberStatus NVARCHAR(20),
            @CurrentLoans INT,
            @DueDate DATE;

    /* --- Validate the member exists and is Active ---------------------- */
    SELECT @MemberStatus = Status
    FROM dbo.Members
    WHERE MemberID = @MemberID;

    IF @MemberStatus IS NULL
        THROW 60002, 'Member not found.', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.Members WHERE MemberID = @MemberID AND Status = 'Active')
        THROW 60003, 'Member is not active and cannot borrow books.', 1;

    /* --- Check the member's active loan count -------------------------- */
    SELECT @CurrentLoans = COUNT(*)
    FROM dbo.Loans
    WHERE MemberID = @MemberID
      AND DateReturned IS NULL;

    IF @CurrentLoans >= 3
        THROW 60004, 'Member already has 3 active loans and cannot borrow more.', 1;

    /* --- Validate the book exists and has available copies ------------- */
    IF NOT EXISTS (SELECT 1 FROM dbo.Books WHERE BookID = @BookID)
        THROW 60005, 'Book not found.', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.Books WHERE BookID = @BookID AND AvailableCopies > 0)
        THROW 60006, 'Book has no available copies.', 1;

    /* --- Set due date (14 days from date out) -------------------------- */
    SET @DueDate = DATEADD(DAY, 14, @DateOut);

    /* --- Insert the loan and decrement available copies ---------------- */
    BEGIN TRY
        BEGIN TRANSACTION;

        INSERT INTO dbo.Loans (MemberID, BookID, DateOut, DueDate, Status)
        VALUES (@MemberID, @BookID, @DateOut, @DueDate, 'borrowed');

        UPDATE dbo.Books
        SET AvailableCopies = AvailableCopies - 1
        WHERE BookID = @BookID;

        COMMIT TRANSACTION;

        SELECT LoanID = SCOPE_IDENTITY(), DueDate = @DueDate, Message = 'Book issued successfully';
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

/* ----------------------------------------------------------------------------
   usp_ReturnBook
   Processes a book return. Validates:
     - Loan exists and Status = 'borrowed'
   Updates Loan DateReturned/Status and increments Book AvailableCopies.
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_ReturnBook
    @LoanID INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @LoanStatus NVARCHAR(20),
            @BookID INT;

    /* --- Validate the loan exists and is currently borrowed ------------ */
    SELECT @LoanStatus = Status, @BookID = BookID
    FROM dbo.Loans
    WHERE LoanID = @LoanID;

    IF @LoanStatus IS NULL
        THROW 60007, 'Loan not found.', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.Loans WHERE LoanID = @LoanID AND Status = 'borrowed')
        THROW 60008, 'Loan is not in borrowed status.', 1;

    /* --- Update the loan: set DateReturned and Status ----------------- */
    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE dbo.Loans
        SET DateReturned = GETDATE(),
            Status       = 'returned'
        WHERE LoanID = @LoanID;

        UPDATE dbo.Books
        SET AvailableCopies = AvailableCopies + 1
        WHERE BookID = @BookID;

        COMMIT TRANSACTION;

        SELECT Message = 'Book returned successfully';
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

/* ----------------------------------------------------------------------------
   usp_RecordAttendance
   Records attendance for a student in a course on a given date.
   Validations:
     - Student exists and is Active
     - Course exists and is Active
     - No duplicate attendance record for same student/course/session date
   Returns status: 'Recorded' or 'Duplicate'
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_RecordAttendance
    @StudentID INT,
    @CourseID INT,
    @SessionDate DATE,
    @Status NVARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @StudentStatus NVARCHAR(20),
            @CourseIsActive BIT;

    /* --- Validate the student ----------------------------------------- */
    IF NOT EXISTS (SELECT 1 FROM dbo.Students WHERE StudentID = @StudentID)
        THROW 52001, 'Student not found.', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.Students WHERE StudentID = @StudentID AND Status = 'Active')
        THROW 52002, 'Student is not active and cannot have attendance recorded.', 1;

    /* --- Validate the course ------------------------------------------ */
    IF NOT EXISTS (SELECT 1 FROM dbo.Courses WHERE CourseID = @CourseID)
        THROW 52003, 'Course not found.', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.Courses WHERE CourseID = @CourseID AND IsActive = 1)
        THROW 52004, 'Course is not active and cannot accept attendance.', 1;

    /* --- Check for duplicate attendance record -------------------------- */
    IF EXISTS (
        SELECT 1
        FROM dbo.Attendance
        WHERE StudentID = @StudentID
          AND CourseID = @CourseID
          AND SessionDate = @SessionDate
    )
    BEGIN
        SELECT 'Duplicate' AS Status, 'Attendance already recorded for this date' AS Message;
        RETURN;
    END

    /* --- Insert inside a transaction ------------------------------------ */
    BEGIN TRY
        BEGIN TRANSACTION;

        INSERT INTO dbo.Attendance (StudentID, CourseID, SessionDate, Status)
        VALUES (@StudentID, @CourseID, @SessionDate, @Status);

        COMMIT TRANSACTION;

        SELECT 'Recorded' AS Status, 'Attendance recorded successfully.' AS Message;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
