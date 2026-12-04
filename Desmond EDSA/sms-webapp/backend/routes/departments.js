'use strict';

const express = require('express');
const data = require('../data');

const router = express.Router();

// GET /api/departments
router.get('/', async (req, res, next) => {
  try {
    const departments = await data.departments.list();
    res.json(departments);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
