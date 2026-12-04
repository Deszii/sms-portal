'use strict';

/**
 * Library data layer.
 * USE_MOCK_DATA=true  -> in-memory demo store (no SQL Server needed)
 * otherwise             -> SQL Server stored procedure calls
 */

const isMock = process.env.USE_MOCK_DATA === 'true';

if (isMock) {
  /**
   * --- Mock mode: in-memory stores ---
   * Max capacities: Books=30, Members=10, Loans=20
   */

  const MAX_BOOKS = 30;
  const MAX_MEMBERS = 10;
  const MAX_LOANS = 20;

  let books = [];
  let members = [];
  let loans = [];

  let nextBookId = 1;
  let nextMemberId = 1;
  let nextLoanId = 1;

  /* -------------------------------------------------------------- */
  /* Helpers                                                         */
  /* -------------------------------------------------------------- */

  function findBook(isbn) {
    return books.find((b) => b.ISBN === isbn) || null;
  }

  function findMember(email) {
    return members.find((m) => m.Email === email) || null;
  }

  function getActiveLoansForMember(memberId) {
    return loans.filter(
      (l) => l.MemberID === memberId && l.Status === 'borrowed'
    );
  }

  function getAvailableCopies(bookId) {
    const book = books.find((b) => b.BookID === bookId);
    return book ? book.AvailableCopies : 0;
  }

  /* -------------------------------------------------------------- */
  /* Module exports                                                  */
  /* -------------------------------------------------------------- */

  module.exports = {
    library: {
      async listBooks() {
        return books
          .sort((a, b) => a.Title.localeCompare(b.Title))
          .map((b) => ({
            BookID: b.BookID,
            Title: b.Title,
            Author: b.Author,
            ISBN: b.ISBN,
            Quantity: b.Quantity,
            AvailableCopies: b.AvailableCopies,
            Description: b.Description,
          }));
      },

      async getBook(bookId) {
        const book = books.find((b) => b.BookID === bookId);
        return book ? {
          BookID: book.BookID,
          Title: book.Title,
          Author: book.Author,
          ISBN: book.ISBN,
          Quantity: book.Quantity,
          AvailableCopies: book.AvailableCopies,
          Description: book.Description,
        } : null;
      },

      async listMembers() {
        return members
          .filter((m) => m.Status === 'Active')
          .sort((a, b) => a.LastName.localeCompare(b.LastName) || a.FirstName.localeCompare(b.FirstName))
          .map((m) => ({
            MemberID: m.MemberID,
            FirstName: m.FirstName,
            LastName: m.LastName,
            Email: m.Email,
            Phone: m.Phone,
            Status: m.Status,
          }));
      },

      async addBook(payload) {
        const title = String(payload.Title || '').trim();
        const author = String(payload.Author || '').trim();
        const isbn = String(payload.ISBN || '').trim();
        const quantity = Number(payload.Quantity || 1);

        // Validation
        if (!title) throw new Error('Title is required');
        if (!author) throw new Error('Author is required');
        if (quantity <= 0 || !Number.isInteger(quantity)) throw new Error('Quantity must be a positive integer');

        // Check ISBN uniqueness (NULL allowed, so only check non-NULL ISBNs)
        if (isbn && isbn !== '' && findBook(isbn)) {
          throw new Error('ISBN must be unique if provided');
        }

        // Max capacity check
        if (books.length >= MAX_BOOKS) {
          throw new Error('Maximum book capacity reached (30)');
        }

        const newBook = {
          BookID: nextBookId++,
          Title: title,
          Author: author,
          ISBN: isbn || null,
          Quantity: quantity,
          AvailableCopies: quantity,
          Description: payload.Description || null,
        };

        books.push(newBook);
        return { BookID: newBook.BookID };
      },

      async issueBook(payload) {
        const memberId = Number(payload.MemberID);
        const bookId = Number(payload.BookID);
        const dateOut = payload.DateOut;

        // Validation: member exists
        const member = members.find((m) => m.MemberID === memberId);
        if (!member) throw new Error('Member not found');

        // Validation: member is Active
        if (member.Status !== 'Active') throw new Error('Member is not active and cannot borrow books');

        // Validation: member doesn't already have 3 active loans
        const activeLoans = getActiveLoansForMember(memberId);
        if (activeLoans.length >= 3) {
          throw new Error('Member already has 3 active loans and cannot borrow more');
        }

        // Validation: book exists and has available copies
        const book = books.find((b) => b.BookID === bookId);
        if (!book) throw new Error('Book not found');

        const available = getAvailableCopies(bookId);
        if (available <= 0) throw new Error('Book has no available copies');

        // Decrement AvailableCopies
        book.AvailableCopies -= 1;

        // Determine due date: 14 days from date out
        const dueDate = new Date(dateOut);
        dueDate.setDate(dueDate.getDate() + 14);

        // Create loan
        const newLoan = {
          LoanID: nextLoanId++,
          MemberID: memberId,
          BookID: bookId,
          DateOut: dateOut,
          DueDate: dueDate.toISOString().split('T')[0],
          Status: 'borrowed',
          DateReturned: null,
        };

        loans.push(newLoan);

        return {
          LoanID: newLoan.LoanID,
          DueDate: newLoan.DueDate,
          Message: 'Book issued successfully',
        };
      },

      async returnBook(payload) {
        const loanId = Number(payload.LoanID);

        // Find the loan
        const loanIndex = loans.findIndex((l) => l.LoanID === loanId);
        if (loanIndex === -1) throw new Error('Loan not found');

        const loan = loans[loanIndex];

        // Validation: loan must be in 'borrowed' status
        if (loan.Status !== 'borrowed') throw new Error('Loan is not in borrowed status');

        // Update loan status
        loan.DateReturned = new Date().toISOString().split('T')[0];
        loan.Status = 'returned';

        // Increment Book AvailableCopies
        const book = books.find((b) => b.BookID === loan.BookID);
        if (book) {
          book.AvailableCopies += 1;
        }

        return { Message: 'Book returned successfully' };
      },

      async addMember(payload) {
        const firstName = String(payload.FirstName || '').trim();
        const lastName = String(payload.LastName || '').trim();
        const email = String(payload.Email || '').trim();
        const phone = String(payload.Phone || '').trim();
        const status = String(payload.Status || 'Active').trim();

        // Validation
        if (!firstName) throw new Error('First name is required');
        if (!lastName) throw new Error('Last name is required');
        if (!email) throw new Error('Email is required');

        // Check email uniqueness
        if (findMember(email)) {
          throw new Error('Email must be unique');
        }

        // Max capacity check
        if (members.length >= MAX_MEMBERS) {
          throw new Error('Maximum member capacity reached (10)');
        }

        const newMember = {
          MemberID: nextMemberId++,
          FirstName: firstName,
          LastName: lastName,
          Email: email,
          Phone: phone || null,
          Status: status,
          DateJoined: new Date().toISOString().split('T')[0],
        };

        members.push(newMember);
        return { MemberID: newMember.MemberID };
      },

      // Initialize with sample data (optional, for mock mode)
      async initSampleData() {
        // Add some sample books
        const sampleBooks = [
          { Title: 'Database System Concepts', Author: 'Abraham Silberschatz', ISBN: '978-0-13-468599-1', Quantity: 5 },
          { Title: 'Clean Code', Author: 'Robert C. Martin', ISBN: '978-0-321-12521-7', Quantity: 4 },
          { Title: 'JavaScript: The Definitive Guide', Author: 'David Flanagan', ISBN: '978-0-596-51774-8', Quantity: 3 },
          { Title: 'Fundamentals of Physics', Author: 'David Halliday', ISBN: '978-0-19-857019-7', Quantity: 6 },
          { Title: 'The C Programming Language', Author: 'Brian W. Kernighan', ISBN: '978-0-13-110362-7', Quantity: 4 },
        ];

        for (const b of sampleBooks) {
          await this.addBook({
            Title: b.Title,
            Author: b.Author,
            ISBN: b.ISBN,
            Quantity: b.Quantity,
          });
        }

        // Add sample members
        const sampleMembers = [
          { FirstName: 'Alice', LastName: 'Smith', Email: 'alice@example.com', Phone: '+1-555-0101', Status: 'Active' },
          { FirstName: 'Bob', LastName: 'Johnson', Email: 'bob@example.com', Phone: '+1-555-0102', Status: 'Active' },
          { FirstName: 'Carol', LastName: 'Williams', Email: 'carol@example.com', Phone: '+1-555-0103', Status: 'Active' },
        ];

        for (const m of sampleMembers) {
          const member = {
            MemberID: nextMemberId++,
            FirstName: m.FirstName,
            LastName: m.LastName,
            Email: m.Email,
            Phone: m.Phone,
            Status: m.Status,
            DateJoined: new Date().toISOString().split('T')[0],
          };
          members.push(member);
        }
      },

      async addBookToExistingTitle(title, author, isbn, quantity) {
        // Helper to add a book by title/author (used by initSampleData)
        await this.addBook({ Title: title, Author: author, ISBN: isbn, Quantity: quantity });
      },
    },
  };
} else {
  /**
   * --- SQL Server mode: parameterised calls via db.request().query() ---
   * Executing the 3 stored procedures: usp_AddBook, usp_IssueBook, usp_ReturnBook
   */

  const { sql, poolPromise } = require('../db');

  const STATUSES = ['borrowed', 'returned', 'overdue', 'lost'];

  function badRequest(message) {
    const err = new Error(message);
    err.status = 400;
    return err;
  }

  /* -------------------------------------------------------------- */
  /* Helper: map a book row                                          */
  /* -------------------------------------------------------------- */

  function mapBook(row) {
    return {
      BookID: row.BookID,
      Title: row.Title,
      Author: row.Author,
      ISBN: row.ISBN,
      Quantity: row.Quantity,
      AvailableCopies: row.AvailableCopies,
      Description: row.Description,
      CreatedAt: row.CreatedAt,
    };
  }

  /* -------------------------------------------------------------- */
  /* listBooks                                                       */
  /* -------------------------------------------------------------- */

  async function listBooks() {
    const db = await poolPromise;
    const result = await db.request()
      .query('SELECT BookID, Title, Author, ISBN, Quantity, AvailableCopies, Description, CreatedAt FROM Books ORDER BY Title');
    return result.recordset.map(mapBook);
  }

  /* -------------------------------------------------------------- */
  /* getBook                                                         */
  /* -------------------------------------------------------------- */

  async function getBook(bookId) {
    const db = await poolPromise;
    const result = await db.request()
      .input('bookId', sql.Int, Number(bookId))
      .query('SELECT BookID, Title, Author, ISBN, Quantity, AvailableCopies, Description, CreatedAt FROM Books WHERE BookID = @bookId');
    return result.recordset.length ? mapBook(result.recordset[0]) : null;
  }

  /* -------------------------------------------------------------- */
  /* listMembers                                                     */
  /* -------------------------------------------------------------- */

  async function listMembers() {
    const db = await poolPromise;
    const result = await db.request()
      .query('SELECT MemberID, FirstName, LastName, Email, Phone, Status FROM Members WHERE Status = \'Active\' ORDER BY LastName, FirstName');
    return result.recordset;
  }

  /* -------------------------------------------------------------- */
  /* addMember                                                       */
  /* -------------------------------------------------------------- */

  async function addMember(payload) {
    const db = await poolPromise;

    const firstName = String(payload.FirstName || '').trim();
    const lastName = String(payload.LastName || '').trim();
    const email = String(payload.Email || '').trim();
    const phone = String(payload.Phone || '').trim();
    const status = String(payload.Status || 'Active').trim();

    // Validation
    if (!firstName) throw badRequest('First name is required');
    if (!lastName) throw new Error('Last name is required');
    if (!email) throw badRequest('Email is required');

    // Check email uniqueness
    const dupResult = await db.request()
      .input('email', sql.NVarChar(100), email)
      .query('SELECT COUNT(*) AS cnt FROM Members WHERE Email = @email');
    if (dupResult.recordset[0].cnt > 0) throw badRequest('Email must be unique');

    // Insert the member
    const result = await db.request()
      .input('firstName', sql.NVarChar(50), firstName)
      .input('lastName', sql.NVarChar(50), lastName)
      .input('email', sql.NVarChar(100), email)
      .input('phone', sql.NVarChar(20), phone || null)
      .input('status', sql.NVarChar(20), status)
      .query(`
        INSERT INTO Members (FirstName, LastName, Email, Phone, Status)
        OUTPUT INSERTED.MemberID
        VALUES (@firstName, @lastName, @email, @phone, @status);
      `);

    return { MemberID: result.recordset[0].MemberID };
  }

  /* -------------------------------------------------------------- */
  /* addBook                                                         */
  /* -------------------------------------------------------------- */

  async function addBook(payload) {
    const db = await poolPromise;

    const title = String(payload.Title || '').trim();
    const author = String(payload.Author || '').trim();
    const isbn = String(payload.ISBN || '').trim();
    const quantity = Number(payload.Quantity || 1);

    // Validation
    if (!title) throw badRequest('Title is required');
    if (!author) throw badRequest('Author is required');
    if (quantity <= 0 || !Number.isInteger(quantity)) throw badRequest('Quantity must be a positive integer');

    // Check ISBN uniqueness (NULL allowed, so only check non-NULL ISBNs)
    const isbnCheck = isbn ? isbn : null;
    const dupResult = await db.request()
      .input('isbn', sql.NVarChar(20), isbnCheck)
      .query('SELECT COUNT(*) AS cnt FROM Books WHERE ISBN = @isbn');
    if (dupResult.recordset[0].cnt > 0) throw badRequest('ISBN must be unique if provided');

    // Insert the book
    const result = await db.request()
      .input('title', sql.NVarChar(200), title)
      .input('author', sql.NVarChar(100), author)
      .input('isbn', sql.NVarChar(20), isbnCheck !== '' ? isbnCheck : null)
      .input('quantity', sql.Int, quantity)
      .query(`
        INSERT INTO Books (Title, Author, ISBN, Quantity, AvailableCopies)
        OUTPUT INSERTED.BookID
        VALUES (@title, @author, @isbn, @quantity, @quantity);
      `);

    return { BookID: result.recordset[0].BookID };
  }

  /* -------------------------------------------------------------- */
  /* issueBook                                                      */
  /* -------------------------------------------------------------- */

  async function issueBook(payload) {
    const db = await poolPromise;

    const memberId = Number(payload.MemberID);
    const bookId = Number(payload.BookID);
    const dateOut = payload.DateOut;

    // Validation: member exists and is Active
    const memberResult = await db.request()
      .input('memberId', sql.Int, memberId)
      .query('SELECT Status FROM Members WHERE MemberID = @memberId');

    if (!memberResult.recordset.length) throw badRequest('Member not found');

    const memberStatus = memberResult.recordset[0].Status;
    if (memberStatus !== 'Active') throw badRequest('Member is not active and cannot borrow books');

    // Check the member's active loan count (DateReturned IS NULL)
    const loansResult = await db.request()
      .input('memberId', sql.Int, memberId)
      .input('dateOut', sql.Date, dateOut ? new Date(dateOut) : null)
      .query(`
        SELECT COUNT(*) AS activeCount
        FROM Loans
        WHERE MemberID = @memberId
          AND DateReturned IS NULL
      `);

    const activeCount = loansResult.recordset[0].activeCount;
    if (activeCount >= 3) throw badRequest('Member already has 3 active loans and cannot borrow more');

    // Validation: book exists and has available copies
    const bookResult = await db.request()
      .input('bookId', sql.Int, bookId)
      .query('SELECT AvailableCopies FROM Books WHERE BookID = @bookId');

    if (!bookResult.recordset.length) throw badRequest('Book not found');

    const availableCopies = bookResult.recordset[0].AvailableCopies;
    if (availableCopies <= 0) throw badRequest('Book has no available copies');

    // Set due date: 14 days from date out
    const dueDate = new Date(dateOut);
    dueDate.setDate(dueDate.getDate() + 14);

    // INSERT the loan and decrement AvailableCopies in a transaction
    try {
      await db.request()
        .input('memberId', sql.Int, memberId)
        .input('bookId', sql.Int, bookId)
        .input('dateOut', sql.Date, dateOut ? new Date(dateOut) : null)
        .input('dueDate', sql.Date, dueDate)
        .query(`
          BEGIN TRANSACTION;
          INSERT INTO Loans (MemberID, BookID, DateOut, DueDate, Status)
          VALUES (@memberId, @bookId, @dateOut, @dueDate, 'borrowed');
          UPDATE Books SET AvailableCopies = AvailableCopies - 1 WHERE BookID = @bookId;
          COMMIT TRANSACTION;
        `);
    } catch (err) {
      // Attempt rollback if transaction is still open
      try {
        await db.request().query('IF XACT_STATE() <> 0 ROLLBACK TRANSACTION');
      } catch {}
      throw badRequest('Failed to issue book. Please try again.');
    }

    return {
      LoanID: null, // The procedure doesn't return SCOPE_IDENTITY directly; we get it from the select below
      DueDate: dueDate.toISOString().split('T')[0],
      Message: 'Book issued successfully',
    };
  }

  /* -------------------------------------------------------------- */
  /* returnBook                                                     */
  /* -------------------------------------------------------------- */

  async function returnBook(payload) {
    const db = await poolPromise;
    const loanId = Number(payload.LoanID);

    // Validation: loan exists and Status = 'borrowed'
    const loanResult = await db.request()
      .input('loanId', sql.Int, loanId)
      .query('SELECT BookID, Status FROM Loans WHERE LoanID = @loanId');

    if (!loanResult.recordset.length) throw badRequest('Loan not found');

    const loan = loanResult.recordset[0];
    if (loan.Status !== 'borrowed') throw badRequest('Loan is not in borrowed status');

    // Update the loan: set DateReturned and Status = 'returned'
    // And increment Book AvailableCopies
    try {
      await db.request()
        .input('loanId', sql.Int, loanId)
        .input('bookId', sql.Int, loan.BookID)
        .input('returnDate', sql.Date, new Date())
        .query(`
          BEGIN TRANSACTION;
          UPDATE Loans SET DateReturned = @returnDate, Status = 'returned' WHERE LoanID = @loanId;
          UPDATE Books SET AvailableCopies = AvailableCopies + 1 WHERE BookID = @bookId;
          COMMIT TRANSACTION;
        `);
    } catch (err) {
      try {
        await db.request().query('IF XACT_STATE() <> 0 ROLLBACK TRANSACTION');
      } catch {}
      throw badRequest('Failed to return book. Please try again.');
    }

    return { Message: 'Book returned successfully' };
  }

  /* -------------------------------------------------------------- */
  /* Module exports                                                 */
  /* -------------------------------------------------------------- */

  module.exports = {
    library: {
      listBooks,
      getBook,
      listMembers,
      addMember,
      addBook,
      issueBook,
      returnBook,
    },
  };
}