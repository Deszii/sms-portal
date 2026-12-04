'use strict';

const express = require('express');
const jwt = require('jsonwebtoken');
const data = require('../data');

const router = express.Router();

/**
 * POST /api/auth/login
 * Public endpoint — no JWT required.
 */
router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {};

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const user = await data.auth.login(username, password);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user.userId, username: user.username, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    return res.json({
      token,
      user: {
        userId: user.userId,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/logout
 * Stateless JWT logout — the client discards its token.
 */
router.post('/logout', (req, res) => {
  res.json({ message: 'Logged out' });
});

module.exports = router;
