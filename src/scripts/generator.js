const crypto = require('crypto');
const { pool } = require('../config/db');

const KINDS = {
    student: { prefix: 'STU', digits: 6, table: 'students', column: 'admission_no' },
    staff: { prefix: 'STF', digits: 5, table: 'teachers', column: 'staff_no' },
};

const randomDigits = (n) => {
    return String(crypto.randomInt(0, 10 ** n)).padStart(n, '0');
};

const formatNo = (kind, year, digits) => `${KINDS[kind].prefix}-${year}-${digits}`;

async function generateNo(kind, conn = pool, date = new Date()) {
    const cfg = KINDS[kind];
    if (!cfg) throw new Error(`Unknown ID kind: ${kind}`);
    const year = date.getFullYear();

    for (let attempt = 0; attempt < 10; attempt += 1) {
        const candidate = formatNo(kind, year, randomDigits(cfg.digits));
        const [rows] = await conn.execute(
            `SELECT 1 FROM ${cfg.table} WHERE ${cfg.column} = ? LIMIT 1`,
            [candidate],
        );
        if (rows.length === 0) return candidate;
    }
    throw new Error(`Could not find a free ${kind} number after 10 tries`);
}


const generateStudentNo = (conn, date) => generateNo('student', conn, date);
const generateStaffNo = (conn, date) => generateNo('staff', conn, date);


async function createUniqueNumber(kind, conn = pool, insertFn, attempts = 5) {
    const cfg = KINDS[kind];
    if (!cfg) throw new Error(`Unknown ID kind: ${kind}`);
    if (typeof insertFn !== 'function') throw new TypeError('insertFn must be a function');
    const { column } = cfg;
    for (let i = 0; i < attempts; i += 1) {
        const no = await generateNo(kind, conn);
        try {
            const result = await insertFn(no);
            return { no, result };
        } catch (err) {
            const clash = err.code === 'ER_DUP_ENTRY' && String(err.sqlMessage || '').includes(column);
            if (!clash) throw err;
        }
    }
    throw new Error(`Could not save a unique ${kind} number after ${attempts} tries`);
}

module.exports = { generateStudentNo, generateStaffNo, createUniqueNumber, formatNo, randomDigits, KINDS };
