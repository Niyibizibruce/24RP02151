// MySQL/MariaDB (XAMPP defaults: host 127.0.0.1, user root, empty password, database FYP)
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const cfg = { host: process.env.DB_HOST || '127.0.0.1', port: +(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '' };
const DB = process.env.DB_NAME || 'FYP';
let pool;

const all = async (sql, ...p) => (await pool.query(sql, p))[0];
const one = async (sql, ...p) => (await all(sql, ...p))[0];
const run = async (sql, ...p) => (await pool.query(sql, p))[0];

async function init() {
  const boot = await mysql.createConnection({ ...cfg, multipleStatements: true });
  await boot.query(fs.readFileSync(__dirname + '/schema.sql', 'utf8').replace(/FYP/g, DB));
  await boot.end();
  pool = mysql.createPool({ ...cfg, database: DB, connectionLimit: 10, dateStrings: true });
  if (!(await one('SELECT 1 FROM `Option` LIMIT 1'))) {
    const catalogue = {
      AGR: ['Agricultural Engineering', ['CP', 'Crop Production'], ['IDT', 'Irrigation and Drainage Technology'], ['FP', 'Food Processing']],
      CIV: ['Civil Engineering', ['CT', 'Construction Technology'], ['HT', 'Highway Technology'], ['WST', 'Water and Sanitation Technology']],
      EEE: ['Electrical and Electronics Engineering', ['ET', 'Electrical Technology'], ['EAT', 'Electrical Automation Technology']],
      HOS: ['Hospitality Management', ['CA', 'Culinary Arts'], ['FBO', 'Food and Beverage Operations'], ['RDM', 'Room Division Management']],
      ICT: ['Information and Communication Technology (ICT)', ['IT', 'Information Technology'], ['EC', 'E-commerce']] };
    for (const [d, [dname, ...progs]] of Object.entries(catalogue)) {
      await run('INSERT INTO Department VALUES (?,?)', d, dname);
      for (const [c, n] of progs) await run('INSERT INTO `Option` VALUES (?,?,?)', d + '-' + c, n, d);
    }
    await run('INSERT INTO Coordinator VALUES (?,?,?)', 'program@rpmusanze.ac.rw', 'Program Coordinator', bcrypt.hashSync('admin123', 10));
    await run('INSERT INTO Supervisor VALUES (?,?,?,?,?)', 'supervisor@rpmusanze.ac.rw', 'Jean', 'Mugabo', '0780000000', bcrypt.hashSync('super123', 10));
  }
}
module.exports = { init, all, one, run };
