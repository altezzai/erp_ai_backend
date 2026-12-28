'use strict';

/**
 * Idempotently inserts rows into a table using the given unique key columns.
 * Existing rows are skipped, and the returned array always contains the resolved
 * database `id` for every input row (existing or newly inserted) so downstream
 * foreign-key references remain valid on repeated seed runs.
 */
async function ensureRows(queryInterface, table, rows, uniqueKeys) {
  if (!rows || rows.length === 0) return [];

  const qg = queryInterface.queryGenerator;
  const cols = Array.from(new Set(['id', ...uniqueKeys]));
  const quotedCols = cols.map((c) => qg.quoteIdentifier(c)).join(', ');
  const quotedTable = qg.quoteTable(table);

  const [existingRows] = await queryInterface.sequelize.query(
    `SELECT ${quotedCols} FROM ${quotedTable}`,
  );

  const makeKey = (row) => uniqueKeys.map((k) => String(row[k] ?? '')).join('\u0000');
  const existingMap = new Map(existingRows.map((row) => [makeKey(row), row]));

  const toInsert = [];
  const resolved = [];

  for (const row of rows) {
    const k = makeKey(row);
    const found = existingMap.get(k);
    if (found) {
      resolved.push({ ...row, id: found.id });
    } else {
      existingMap.set(k, row);
      toInsert.push(row);
      resolved.push(row);
    }
  }

  if (toInsert.length > 0) {
    await queryInterface.bulkInsert(table, toInsert);
  }

  return resolved;
}

module.exports = { ensureRows };
