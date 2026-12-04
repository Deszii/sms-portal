'use strict';

/**
 * Data-layer selector.
 * USE_MOCK_DATA=true  -> in-memory demo store (no SQL Server needed)
 * otherwise           -> SQL Server implementation
 */

require('dotenv').config();

const isMock = process.env.USE_MOCK_DATA === 'true';
const implementation = isMock ? require('./mock') : require('./sql');
const fees = require('./fees');

module.exports = {
  ...implementation,
  mode: isMock ? 'mock' : 'sql',
  isMock,
};
