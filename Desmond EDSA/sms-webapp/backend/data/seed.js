'use strict';

/**
 * Deterministic demo seed data for the Student Management System.
 * Used by data/mock.js when USE_MOCK_DATA=true.
 */

const departments = [
  { DepartmentID: 1, DeptCode: 'CS', DeptName: 'Computer Science' },
  { DepartmentID: 2, DeptCode: 'BUS', DeptName: 'Business' },
  { DepartmentID: 3, DeptCode: 'ENG', DeptName: 'Engineering' },
  { DepartmentID: 4, DeptCode: 'SCI', DeptName: 'Science' },
  { DepartmentID: 5, DeptCode: 'EDU', DeptName: 'Education' },
];

const courses = [
  {
    CourseID: 1,
    CourseCode: 'CSD624',
    CourseName: 'Advanced Database Management',
    DepartmentID: 1,
    LecturerTitle: 'Dr.',
    LecturerName: 'Pieter van Wyk',
    Level: 6,
    Semester: 1,
    Credits: 20,
    MaxStudents: 40,
    IsActive: true,
  },
  {
    CourseID: 2,
    CourseCode: 'CSC401',
    CourseName: 'Programming Fundamentals',
    DepartmentID: 1,
    LecturerTitle: 'Prof.',
    LecturerName: 'Lindiwe Khumalo',
    Level: 4,
    Semester: 1,
    Credits: 15,
    MaxStudents: 50,
    IsActive: true,
  },
  {
    CourseID: 3,
    CourseCode: 'CSD610',
    CourseName: 'Data Structures and Algorithms',
    DepartmentID: 1,
    LecturerTitle: 'Dr.',
    LecturerName: 'Ahmed Farouk',
    Level: 6,
    Semester: 2,
    Credits: 20,
    MaxStudents: 45,
    IsActive: true,
  },
  {
    CourseID: 4,
    CourseCode: 'BUS305',
    CourseName: 'Marketing Management',
    DepartmentID: 2,
    LecturerTitle: 'Ms.',
    LecturerName: 'Sarah Jennings',
    Level: 5,
    Semester: 1,
    Credits: 15,
    MaxStudents: 60,
    IsActive: true,
  },
  {
    CourseID: 5,
    CourseCode: 'BUS410',
    CourseName: 'Financial Accounting',
    DepartmentID: 2,
    LecturerTitle: 'Mr.',
    LecturerName: 'David Osei',
    Level: 6,
    Semester: 2,
    Credits: 20,
    MaxStudents: 55,
    IsActive: true,
  },
  {
    CourseID: 6,
    CourseCode: 'ENG210',
    CourseName: 'Structural Engineering',
    DepartmentID: 3,
    LecturerTitle: 'Dr.',
    LecturerName: 'Maria Fernandez',
    Level: 5,
    Semester: 1,
    Credits: 18,
    MaxStudents: 35,
    IsActive: true,
  },
  {
    CourseID: 7,
    CourseCode: 'SCI120',
    CourseName: 'General Chemistry',
    DepartmentID: 4,
    LecturerTitle: 'Prof.',
    LecturerName: 'James Whitfield',
    Level: 4,
    Semester: 2,
    Credits: 15,
    MaxStudents: 80,
    IsActive: true,
  },
  {
    CourseID: 8,
    CourseCode: 'EDU150',
    CourseName: 'Foundations of Education',
    DepartmentID: 5,
    LecturerTitle: 'Dr.',
    LecturerName: 'Nomvula Sithole',
    Level: 4,
    Semester: 1,
    Credits: 12,
    MaxStudents: 70,
    IsActive: true,
  },
];

const students = [
  { StudentID: 1, StudentNumber: 'STU-2024-001', FirstName: 'Thabo', LastName: 'Mokoena', DateOfBirth: '2002-05-14', Gender: 'Male', Email: 'thabo.mokoena@student.edusa.ac.za', Phone: '+27 82 555 0101', Address: '18 Jan Smuts Avenue, Johannesburg', DepartmentID: 1, EnrolmentYear: 2024, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 2, StudentNumber: 'STU-2024-002', FirstName: 'Aisha', LastName: 'Patel', DateOfBirth: '2001-11-02', Gender: 'Female', Email: 'aisha.patel@student.edusa.ac.za', Phone: '+27 82 555 0102', Address: '42 Oxford Road, Cape Town', DepartmentID: 1, EnrolmentYear: 2023, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 3, StudentNumber: 'STU-2024-003', FirstName: "Liam", LastName: "O'Connor", DateOfBirth: '2000-03-21', Gender: 'Male', Email: 'liam.oconnor@student.edusa.ac.za', Phone: '+27 82 555 0103', Address: '7 Berea Road, Durban', DepartmentID: 1, EnrolmentYear: 2023, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 4, StudentNumber: 'STU-2024-004', FirstName: 'Naledi', LastName: 'Dlamini', DateOfBirth: '2003-08-09', Gender: 'Female', Email: 'naledi.dlamini@student.edusa.ac.za', Phone: '+27 82 555 0104', Address: '91 Church Street, Pretoria', DepartmentID: 1, EnrolmentYear: 2024, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 5, StudentNumber: 'STU-2024-005', FirstName: 'Sipho', LastName: 'Nkosi', DateOfBirth: '1999-12-30', Gender: 'Male', Email: 'sipho.nkosi@student.edusa.ac.za', Phone: '+27 82 555 0105', Address: '23 Nelson Mandela Drive, Bloemfontein', DepartmentID: 1, EnrolmentYear: 2022, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 6, StudentNumber: 'STU-2024-006', FirstName: 'Emma', LastName: 'van der Merwe', DateOfBirth: '2002-07-18', Gender: 'Female', Email: 'emma.vandermerwe@student.edusa.ac.za', Phone: '+27 82 555 0106', Address: '5 Protea Close, Stellenbosch', DepartmentID: 1, EnrolmentYear: 2024, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 7, StudentNumber: 'STU-2024-007', FirstName: 'Daniel', LastName: 'Kim', DateOfBirth: '1998-02-11', Gender: 'Male', Email: 'daniel.kim@student.edusa.ac.za', Phone: '+27 82 555 0107', Address: '16 Sandton Drive, Johannesburg', DepartmentID: 1, EnrolmentYear: 2023, ProgrammeLevel: 'MSc', Status: 'Active' },
  { StudentID: 8, StudentNumber: 'STU-2024-008', FirstName: 'Fatima', LastName: 'Hassan', DateOfBirth: '2001-09-25', Gender: 'Female', Email: 'fatima.hassan@student.edusa.ac.za', Phone: '+27 82 555 0108', Address: '30 Long Street, Cape Town', DepartmentID: 1, EnrolmentYear: 2024, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 9, StudentNumber: 'STU-2024-009', FirstName: 'Lucas', LastName: 'Silva', DateOfBirth: '2002-04-06', Gender: 'Male', Email: 'lucas.silva@student.edusa.ac.za', Phone: '+27 82 555 0109', Address: '12 Rivonia Road, Johannesburg', DepartmentID: 2, EnrolmentYear: 2023, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 10, StudentNumber: 'STU-2024-010', FirstName: 'Chloe', LastName: 'Brown', DateOfBirth: '2003-01-17', Gender: 'Female', Email: 'chloe.brown@student.edusa.ac.za', Phone: '+27 82 555 0110', Address: '8 Kloof Street, Cape Town', DepartmentID: 2, EnrolmentYear: 2024, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 11, StudentNumber: 'STU-2024-011', FirstName: 'Kofi', LastName: 'Mensah', DateOfBirth: '2000-06-23', Gender: 'Male', Email: 'kofi.mensah@student.edusa.ac.za', Phone: '+27 82 555 0111', Address: '54 Empire Road, Johannesburg', DepartmentID: 2, EnrolmentYear: 2023, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 12, StudentNumber: 'STU-2024-012', FirstName: 'Priya', LastName: 'Naidoo', DateOfBirth: '1999-10-05', Gender: 'Female', Email: 'priya.naidoo@student.edusa.ac.za', Phone: '+27 82 555 0112', Address: '77 Florida Road, Durban', DepartmentID: 2, EnrolmentYear: 2022, ProgrammeLevel: 'MSc', Status: 'Active' },
  { StudentID: 13, StudentNumber: 'STU-2024-013', FirstName: 'Ethan', LastName: 'Wilson', DateOfBirth: '2002-03-12', Gender: 'Male', Email: 'ethan.wilson@student.edusa.ac.za', Phone: '+27 82 555 0113', Address: '19 Main Road, Port Elizabeth', DepartmentID: 3, EnrolmentYear: 2024, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 14, StudentNumber: 'STU-2024-014', FirstName: 'Zanele', LastName: 'Mthembu', DateOfBirth: '2001-08-28', Gender: 'Female', Email: 'zanele.mthembu@student.edusa.ac.za', Phone: '+27 82 555 0114', Address: '3 Umhlanga Ridge, Durban', DepartmentID: 3, EnrolmentYear: 2023, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 15, StudentNumber: 'STU-2024-015', FirstName: 'Noah', LastName: 'Johnson', DateOfBirth: '2003-05-19', Gender: 'Male', Email: 'noah.johnson@student.edusa.ac.za', Phone: '+27 82 555 0115', Address: '61 Beyers Naude Drive, Johannesburg', DepartmentID: 3, EnrolmentYear: 2024, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 16, StudentNumber: 'STU-2024-016', FirstName: 'Amara', LastName: 'Okafor', DateOfBirth: '1997-12-01', Gender: 'Female', Email: 'amara.okafor@student.edusa.ac.za', Phone: '+27 82 555 0116', Address: '25 Hatfield, Pretoria', DepartmentID: 3, EnrolmentYear: 2022, ProgrammeLevel: 'PhD', Status: 'Active' },
  { StudentID: 17, StudentNumber: 'STU-2024-017', FirstName: 'Sophie', LastName: 'Martin', DateOfBirth: '2002-09-14', Gender: 'Female', Email: 'sophie.martin@student.edusa.ac.za', Phone: '+27 82 555 0117', Address: '14 Rosebank, Cape Town', DepartmentID: 4, EnrolmentYear: 2024, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 18, StudentNumber: 'STU-2024-018', FirstName: 'Ruan', LastName: 'Botha', DateOfBirth: '2003-02-27', Gender: 'Male', Email: 'ruan.botha@student.edusa.ac.za', Phone: '+27 82 555 0118', Address: '9 Kerk Street, Potchefstroom', DepartmentID: 4, EnrolmentYear: 2024, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 19, StudentNumber: 'STU-2024-019', FirstName: 'Grace', LastName: 'Adeyemi', DateOfBirth: '2000-07-08', Gender: 'Female', Email: 'grace.adeyemi@student.edusa.ac.za', Phone: '+27 82 555 0119', Address: '38 Govan Mbeki Avenue, Port Elizabeth', DepartmentID: 4, EnrolmentYear: 2023, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 20, StudentNumber: 'STU-2024-020', FirstName: 'Michael', LastName: 'Chen', DateOfBirth: '1998-11-22', Gender: 'Male', Email: 'michael.chen@student.edusa.ac.za', Phone: '+27 82 555 0120', Address: '48 Morningside, Sandton', DepartmentID: 4, EnrolmentYear: 2022, ProgrammeLevel: 'MSc', Status: 'Active' },
  { StudentID: 21, StudentNumber: 'STU-2024-021', FirstName: 'Lerato', LastName: 'Mahlangu', DateOfBirth: '2002-06-16', Gender: 'Female', Email: 'lerato.mahlangu@student.edusa.ac.za', Phone: '+27 82 555 0121', Address: '22 Vilakazi Street, Soweto', DepartmentID: 5, EnrolmentYear: 2023, ProgrammeLevel: 'BSc', Status: 'Active' },
  { StudentID: 22, StudentNumber: 'STU-2024-022', FirstName: 'Isabella', LastName: 'Rossi', DateOfBirth: '2004-04-30', Gender: 'Female', Email: 'isabella.rossi@student.edusa.ac.za', Phone: '+27 82 555 0122', Address: '6 Green Point, Cape Town', DepartmentID: 5, EnrolmentYear: 2024, ProgrammeLevel: 'Foundation', Status: 'Suspended' },
  { StudentID: 23, StudentNumber: 'STU-2024-023', FirstName: 'Tshepo', LastName: 'Molefe', DateOfBirth: '1999-01-09', Gender: 'Male', Email: 'tshepo.molefe@student.edusa.ac.za', Phone: '+27 82 555 0123', Address: '11 Midrand Boulevard, Johannesburg', DepartmentID: 2, EnrolmentYear: 2020, ProgrammeLevel: 'BSc', Status: 'Graduated' },
  { StudentID: 24, StudentNumber: 'STU-2024-024', FirstName: 'Hannah', LastName: 'Jacobs', DateOfBirth: '2000-10-13', Gender: 'Female', Email: 'hannah.jacobs@student.edusa.ac.za', Phone: '+27 82 555 0124', Address: '2 Table View, Cape Town', DepartmentID: 5, EnrolmentYear: 2021, ProgrammeLevel: 'BSc', Status: 'Graduated' },
];

// [StudentID, CourseID] pairs used to build the deterministic enrolment set.
const enrolmentPairs = [
  [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1],
  [1, 2], [2, 2], [3, 2], [9, 2], [10, 2], [11, 2], [12, 2],
  [4, 3], [5, 3], [6, 3], [13, 3], [14, 3], [15, 3],
  [9, 4], [10, 4], [11, 4], [12, 4], [13, 4], [17, 4], [18, 4], [19, 4],
  [14, 5], [15, 5], [16, 5], [20, 5], [21, 5],
  [17, 6], [18, 6], [19, 6], [20, 6], [21, 6],
  [8, 7], [9, 7], [10, 7], [20, 7],
  [13, 8], [14, 8], [15, 8], [16, 8], [17, 8], [18, 8], [19, 8],
];

// Base academic performance per student. Values below 50 produce at-risk students.
const performance = {
  1: 82, 2: 74, 3: 65, 4: 58, 5: 42, 6: 88, 7: 38, 8: 70,
  9: 77, 10: 55, 11: 62, 12: 91, 13: 68, 14: 72, 15: 44, 16: 84,
  17: 60, 18: 35, 19: 66, 20: 79, 21: 40, 22: 50, 23: 76, 24: 80,
};

// Demo system users. Passwords are hashed at load time by data/mock.js.
const users = [
  { userId: 1, username: 'admin', password: 'Admin@2024!', fullName: 'System Administrator', role: 'Admin' },
  { userId: 2, username: 'registrar', password: 'Registrar@2024!', fullName: 'Academic Registrar', role: 'Registrar' },
  { userId: 3, username: 'lecturer', password: 'Lecturer@2024!', fullName: 'Demo Lecturer', role: 'Lecturer' },
];

module.exports = {
  departments,
  courses,
  students,
  enrolmentPairs,
  performance,
  users,
};
