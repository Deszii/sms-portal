'use strict';

const express = require('express');
const data = require('../data');

const router = express.Router();

// GET /api/library/books — return all books with AvailableCopies
router.get('/books', async (req, res) => {
  try {
    const db = await data.poolPromise;
    const result = await db.request()
      .query('SELECT BookID, Title, Author, ISBN, Quantity, AvailableCopies, Description, CreatedAt FROM Books ORDER BY Title');
    res.json(result.recordset);
  } catch (err) {
    console.error('[library]', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/library/books/:bookId — return single book details
router.get('/books/:bookId', async (req, res) => {
  try {
    const bookId = parseInt(req.params.bookId, 10);
    if (isNaN(bookId) || bookId < 1) {
      return res.status(400).json({ error: 'Invalid book ID' });
    }

    const db = await data.poolPromise;
    const result = await db.request()
      .input('bookId', require('mssql').Int, bookId)
      .query('SELECT BookID, Title, Author, ISBN, Quantity, AvailableCopies, Description, CreatedAt FROM Books WHERE BookID = @bookId');

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Book not found' });
    }

    res.json(result.recordset[0]);
  } catch (err) {
    console.error('[library]', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/library/members — return all active members
router.get('/members', async (req, res) => {
  try {
    const db = await data.poolPromise;
    const result = await db.request()
      .query('SELECT MemberID, FirstName, LastName, Email, Phone, Status FROM Members WHERE Status = \'Active\' ORDER BY LastName, FirstName');
    res.json(result.recordset);
  } catch (err) {
    console.error('[library]', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/library/issue — issue book
router.post('/issue', async (req, res) => {
  try {
    const body = req.body || {};

    // Validation: required fields
    if (!body.MemberID || isNaN(Number(body.MemberID))) {
      return res.status(400).json({ error: 'MemberID is required and must be a positive integer' });
    }
    if (!body.BookID || isNaN(Number(body.BookID))) {
      return res.status(400).json({ error: 'BookID is required and must be a positive integer' });
    }
    if (!body.DateOut) {
      return res.status(400).json({ error: 'DateOut is required' });
    }

    const memberId = Number(body.MemberID);
    const bookId = Number(body.BookID);
    const dateOut = body.DateOut;

    const result = await data.library.issueBook({ MemberID: memberId, BookID: bookId, DateOut: dateOut });
    res.status(201).json(result);
  } catch (err) {
    console.error('[library issue]', err.message);
    if (err.status && Number.isInteger(err.status)) {
      return res.status(err.status).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/library/return — return book
router.post('/return', async (req, res) => {
  try {
    const body = req.body || {};

    if (!body.LoanID || isNaN(Number(body.LoanID))) {
      return res.status(400).json({ error: 'LoanID is required and must be a positive integer' });
    }

    const loanId = Number(body.LoanID);

    const result = await data.library.returnBook({ LoanID: loanId });
    res.json(result);
  } catch (err) {
    console.error('[library return]', err.message);
    if (err.status && Number.isInteger(err.status)) {
      return res.status(err.status).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/library/addbook — add a new book to the catalogue
router.post('/addbook', async (req, res) => {
  try {
    const body = req.body || {};

    const result = await data.library.addBook(body);
    res.status(201).json(result);
  } catch (err) {
    console.error('[library addbook]', err.message);
    if (err.status && Number.isInteger(err.status)) {
      return res.status(err.status).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/library/addmember — add a new member
router.post('/addmember', async (req, res) => {
  try {
    const body = req.body || {};

    const result = await data.library.addMember(body);
    res.status(201).json(result);
  } catch (err) {
    console.error('[library addmember]', err.message);
    if (err.status && Number.isInteger(err.status)) {
      return res.status(err.status).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;