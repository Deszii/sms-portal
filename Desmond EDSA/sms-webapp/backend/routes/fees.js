'use strict';

const express = require('express');
const data = require('../data');

const router = express.Router();

// GET /api/fees — fee balances for a student (optional studentId query param)
router.get('/', async (req, res) => {
  try {
    const studentId = req.query.studentId ? Number(req.query.studentId) : null;
    const fees = await data.fees.list(studentId);
    res.json(fees);
  } catch (err) {
    console.error('[fees]', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/feepayments — record a payment for a fee
router.post('/', async (req, res) => {
  try {
    const body = req.body || {};

    if (!body.FeeID || isNaN(Number(body.FeeID))) {
      return res.status(400).json({ error: 'FeeID is required' });
    }
    if (!body.AmountPaid || isNaN(Number(body.AmountPaid)) || Number(body.AmountPaid) <= 0) {
      return res.status(400).json({ error: 'AmountPaid must be a positive number' });
    }
    if (!body.PaymentMethod || !['BankTransfer', 'Card', 'Bursary', 'Cash'].includes(body.PaymentMethod)) {
      return res.status(400).json({ error: 'PaymentMethod must be BankTransfer, Card, Bursary, or Cash' });
    }

    const result = await data.fees.recordPayment({
      FeeID: Number(body.FeeID),
      AmountPaid: Number(body.AmountPaid),
      PaymentMethod: body.PaymentMethod,
      Reference: body.Reference || 'Auto-' + Date.now(),
    });

    res.status(201).json(result);
  } catch (err) {
    console.error('[fees]', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
