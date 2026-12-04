'use strict';

// Fees data layer — mock mode (default) or SQL Server fallback.
// The data/index.js selects the right implementation based on USE_MOCK_DATA.

const useMockData = process.env.USE_MOCK_DATA === 'true';

/* --------------------------------------------------------------------------
   Mock mode — in-memory fee store
   Initialised once per Node process. Used when USE_MOCK_DATA=true.
   -------------------------------------------------------------------------- */

if (useMockData) {
  // Initialise fee store from seed data — 24 students × 2 fee types = 48 rows
  var fees = [];
  var feePayments = [];
  var studentIdsFromSeed = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];

  for (var i = 0; i < studentIdsFromSeed.length; i++) {
    var sid = studentIdsFromSeed[i];
    // Tuition fee
    fees.push({
      FeeID: fees.length + 1,
      StudentID: sid,
      FeeType: 'Tuition',
      FeeDue: 5200.00,
      Status: 'Unpaid',
    });
    // Library fee
    fees.push({
      FeeID: fees.length + 1,
      StudentID: sid,
      FeeType: 'Library',
      FeeDue: 150.00,
      Status: 'Unpaid',
    });
  }

  // --- Exported functions (only this block runs in mock mode) ---
  // list([studentId]) -> returns all fees, or filtered by student
  // recordPayment(payload) -> records a payment and returns { payment, fee }
  module.exports = {
    list: function (studentId) {
      var result = fees.filter(function (f) {
        return !studentId || f.StudentID === Number(studentId);
      });
      return JSON.parse(JSON.stringify(result)); // return a copy
    },

    listByStudent: function (studentId) {
      return this.list(studentId);
    },

    recordPayment: function (payload) {
      var feeId = Number(payload.FeeID);
      var amount = Number(payload.AmountPaid);
      var method = String(payload.PaymentMethod);
      var reference = String(payload.Reference || 'Auto-' + Date.now());

      // Find the fee row
      var fee = fees.find(function (f) { return f.FeeID === feeId; });
      if (!fee) {
        throw new Error('Fee not found (FeeID=' + feeId + ')');
      }

      // Record the payment
      var payment = {
        PaymentID: feePayments.length + 1,
        FeeID: feeId,
        StudentID: fee.StudentID,
        AmountPaid: amount,
        PaymentMethod: method,
        Reference: reference,
        PaymentDate: new Date().toISOString().slice(0, 10),
      };
      feePayments.push(payment);

      // Update fee status: calculate total paid for this FeeID
      var totalPaid = feePayments.filter(function (p) { return p.FeeID === feeId; })
        .reduce(function (sum, p) { return sum + p.AmountPaid; }, 0);

      if (totalPaid >= fee.FeeDue) {
        fee.Status = 'Paid';
      } else if (totalPaid > 0) {
        fee.Status = 'Partial';
      }

      return {
        payment: payment,
        fee: {
          FeeID: fee.FeeID,
          StudentID: fee.StudentID,
          FeeType: fee.FeeType,
          FeeDue: fee.FeeDue,
          Status: fee.Status,
        },
      };
    },
  };
} else {
  /* --------------------------------------------------------------------------
     SQL Server mode — parameterised implementations
     Only loaded when USE_MOCK_DATA is NOT 'true'.
     -------------------------------------------------------------------------- */

  function formatCurrency(value) {
    if (value === null || value === undefined) return '0.00';
    return Number(value).toFixed(2);
  }

  function formatDate(value) {
    if (!value) return null;
    if (typeof value === 'string') return value.slice(0, 10);
    var date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
  }

  function mapFeeRow(row) {
    return {
      FeeID: row.FeeID,
      StudentID: row.StudentID,
      FeeType: row.FeeType,
      FeeDue: formatCurrency(row.FeeDue),
      Status: row.Status || 'Unpaid',
    };
  }

  function mapPaymentRow(row) {
    return {
      PaymentID: row.PaymentID,
      FeeID: row.FeeID,
      StudentID: row.StudentID,
      AmountPaid: formatCurrency(row.AmountPaid),
      PaymentMethod: row.PaymentMethod,
      Reference: row.Reference || '',
      PaymentDate: formatDate(row.PaymentDate),
    };
  }

  /* exported for use by the route layer (SQL mode only) */
  module.exports = {
    list: async function (studentId, db) {
      var query = `
        SELECT f.FeeID, f.StudentID, f.FeeType, f.FeeDue, f.Status
        FROM dbo.Fees f
      `;
      var params = [];
      if (studentId !== undefined && studentId !== null) {
        query += ' WHERE f.StudentID = @studentId';
      }

      var request = db.request();
      if (studentId !== undefined && studentId !== null) {
        request.input('studentId', sql.Int, studentId);
      }

      var result = await request.query(query);
      return result.recordset.map(mapFeeRow);
    },

    recordPayment: async function (payload, db) {
      var FeeID = payload.FeeID;
      var AmountPaid = payload.AmountPaid;
      var PaymentMethod = payload.PaymentMethod;
      var Reference = payload.Reference || 'Auto-' + Date.now();

      // Insert payment record
      var paymentResult = await db.request()
        .input('FeeID', sql.Int, FeeID)
        .input('AmountPaid', sql.Decimal(10, 2), AmountPaid)
        .input('PaymentMethod', sql.NVarChar(50), PaymentMethod)
        .input('Reference', sql.NVarChar(100), Reference)
        .query(`
          INSERT INTO dbo.FeePayments (FeeID, AmountPaid, PaymentMethod, Reference, PaymentDate, StudentID)
          OUTPUT INSERTED.PaymentID, INSERTED.AmountPaid, INSERTED.PaymentMethod, INSERTED.Reference, INSERTED.PaymentDate, INSERTED.StudentID
          VALUES (@FeeID, @AmountPaid, @PaymentMethod, @Reference, GETDATE(), (
            SELECT StudentID FROM dbo.Fees WHERE FeeID = @FeeID
          ))
        `);

      var newPayment = mapPaymentRow(paymentResult.recordset[0]);

      // Update fee status: calculate total paid for this FeeID
      var totalPaidResult = await db.request()
        .input('FeeID', sql.Int, FeeID)
        .query(`
          SELECT ISNULL(SUM(AmountPaid), 0) AS TotalPaid
          FROM dbo.FeePayments
          WHERE FeeID = @FeeID
        `);
      var totalPaid = Number(totalPaidResult.recordset[0].TotalPaid);
      var feeDueResult = await db.request()
        .input('FeeID', sql.Int, FeeID)
        .query(`SELECT ISNULL(FeeDue, 0) FROM dbo.Fees WHERE FeeID = @FeeID`);
      var feeDue = Number(feeDueResult.recordset[0].FeeDue);

      var status = 'Unpaid';
      if (totalPaid >= feeDue) status = 'Paid';
      else if (totalPaid > 0) status = 'Partial';

      return {
        payment: newPayment,
        fee: {
          FeeID: FeeID,
          FeeDue: feeDue.toFixed(2),
          Status: status,
        },
      };
    },
  };
}