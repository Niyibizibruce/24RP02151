const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { init, all, one, run } = require('./db');

const app = express();
app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({ secret: process.env.SESSION_SECRET || 'change-me-in-production', resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 } }));
app.use((req, res, next) => { res.locals.user = req.session.user || null; res.locals.msg = req.session.msg; delete req.session.msg; next(); });

const upload = multer({ storage: multer.diskStorage({ destination: 'uploads',
  filename: (r, f, cb) => cb(null, Date.now() + '-' + f.originalname.replace(/[^\w.\-]/g, '_')) }),
  limits: { fileSize: 50 * 1024 * 1024 } });

const need = (...roles) => (req, res, next) => {
  const u = req.session.user;
  if (!u) return res.redirect('/login');
  if (roles.length && !roles.includes(u.role)) return res.status(403).render('error', { text: 'You do not have access to this page.' });
  next();
};
const flash = (req, text) => { req.session.msg = text; };
const options = () => all('SELECT o.*, d.DepartmentName FROM `Option` o JOIN Department d USING(DepartmentCode) ORDER BY d.DepartmentName, o.OptionName');
const getProject = id => one(`SELECT p.*, o.OptionName, d.DepartmentName, CONCAT(s.StudentFirstName,' ',s.StudentLastName) AS StudentName,
  CONCAT(sv.SupervisorFirstName,' ',sv.SupervisorLastName) AS SupervisorName FROM Project p
  LEFT JOIN \`Option\` o USING(OptionCode) LEFT JOIN Department d ON d.DepartmentCode=o.DepartmentCode LEFT JOIN Student s USING(StudentRegNumber)
  LEFT JOIN Supervisor sv USING(SupervisorEmail) WHERE ProjectCode=?`, id);
const similar = async text => {
  const words = [...new Set(text.toLowerCase().match(/[a-z]{4,}/g) || [])].slice(0, 6);
  if (!words.length) return [];
  const where = words.map(() => '(lower(ProjectName) LIKE ? OR lower(ProjectAbstract) LIKE ?)').join(' OR ');
  return all(`SELECT ProjectCode, ProjectName, ProjectStatus FROM Project WHERE ProjectStatus IN ('Approved','Completed') AND (${where}) LIMIT 5`,
    ...words.flatMap(w => [`%${w}%`, `%${w}%`]));
};

app.get('/', async (req, res) => {
  const stats = await one(`SELECT COUNT(*) total, SUM(ProjectStatus='Completed') done FROM Project`);
  const recent = await all(`SELECT ProjectCode, ProjectName, ProjectAbstract, OptionName FROM Project JOIN \`Option\` USING(OptionCode)
    WHERE ProjectStatus='Completed' ORDER BY CreatedAt DESC LIMIT 4`);
  res.render('home', { stats, recent });
});

// ---------- Auth ----------
app.get('/register', async (req, res) => res.render('register', { options: await options(), error: null, f: {} }));
app.post('/register', async (req, res) => {
  const f = req.body;
  const opts = await options();
  const fail = error => res.render('register', { options: opts, error, f });
  f.reg = (f.reg || '').trim().toUpperCase();
  if (!/^\d{2}RP\d{5}$/.test(f.reg)) return fail('Registration number must look like 24RP02151: two digits, RP, then five digits.');
  if ((f.password || '').length < 6) return fail('Password must be at least 6 characters.');
  try {
    await run('INSERT INTO Student VALUES (?,?,?,?,?,?,?,?)', f.reg, f.first.trim(), f.last.trim(), f.gender,
      f.email.trim().toLowerCase(), f.phone.trim(), f.option, bcrypt.hashSync(f.password, 10));
  } catch (e) { return fail('That registration number, email or phone number is already registered.'); }
  flash(req, 'Account created. You can log in now.');
  res.redirect('/login');
});
app.get('/login', (req, res) => res.render('login', { error: null }));
app.post('/login', async (req, res) => {
  const id = (req.body.id || '').trim(), pw = req.body.password || '';
  const lookups = [
    ['student', 'SELECT * FROM Student WHERE StudentRegNumber=?', r => ({ id: r.StudentRegNumber, name: r.StudentFirstName + ' ' + r.StudentLastName })],
    ['coordinator', 'SELECT * FROM Coordinator WHERE CoordinatorEmail=?', r => ({ id: r.CoordinatorEmail, name: r.CoordinatorName })],
    ['supervisor', 'SELECT * FROM Supervisor WHERE SupervisorEmail=?', r => ({ id: r.SupervisorEmail, name: r.SupervisorFirstName + ' ' + r.SupervisorLastName })]];
  for (const [role, sql, shape] of lookups) {
    const row = await one(sql, role === 'student' ? id.toUpperCase() : id.toLowerCase());
    if (row && bcrypt.compareSync(pw, row.PasswordHash)) {
      return req.session.regenerate(() => { req.session.user = { role, ...shape(row) }; res.redirect('/dashboard'); });
    }
  }
  res.render('login', { error: 'Registration number / email or password is incorrect.' });
});
app.post('/logout', (req, res) => req.session.destroy(() => res.redirect('/')));

// ---------- Dashboard ----------
app.get('/dashboard', need(), async (req, res) => {
  const u = req.session.user;
  const base = `SELECT p.*, CONCAT(s.StudentFirstName,' ',s.StudentLastName) AS StudentName, CONCAT(sv.SupervisorFirstName,' ',sv.SupervisorLastName) AS SupervisorName
    FROM Project p JOIN Student s USING(StudentRegNumber) LEFT JOIN Supervisor sv USING(SupervisorEmail)`;
  let projects;
  if (u.role === 'student') projects = await all(base + ' WHERE p.StudentRegNumber=? ORDER BY p.CreatedAt DESC', u.id);
  else if (u.role === 'supervisor') projects = await all(base + ' WHERE p.SupervisorEmail=? ORDER BY p.CreatedAt DESC', u.id);
  else projects = await all(base + " ORDER BY (p.ProjectStatus='Pending') DESC, p.CreatedAt DESC");
  const supervisors = u.role === 'coordinator' ? await all('SELECT * FROM Supervisor') : [];
  res.render('dashboard', { projects, supervisors });
});

// ---------- Projects ----------
app.get('/projects', need(), async (req, res) => {
  const q = (req.query.q || '').trim();
  const like = `%${q}%`;
  const results = await all(`SELECT p.*, o.OptionName, d.DepartmentName FROM Project p JOIN \`Option\` o USING(OptionCode) JOIN Department d ON d.DepartmentCode=o.DepartmentCode
    WHERE ProjectStatus IN ('Approved','Completed') AND (? = '' OR ProjectName LIKE ? OR ProjectProblems LIKE ? OR ProjectSolutions LIKE ? OR ProjectAbstract LIKE ? OR o.OptionName LIKE ? OR d.DepartmentName LIKE ?)
    ORDER BY p.CreatedAt DESC`, q, like, like, like, like, like, like);
  res.render('search', { q, results });
});
app.get('/projects/new', need('student'), async (req, res) =>
  res.render('project_form', { p: {}, options: await options(), matches: [], action: '/projects', title: 'Submit a project proposal' }));
app.post('/projects', need('student'), async (req, res) => {
  const f = req.body;
  const matches = f.confirm ? [] : await similar(f.name + ' ' + f.abstract);
  if (matches.length) return res.render('project_form', { p: { ProjectName: f.name, ProjectProblems: f.problems, ProjectSolutions: f.solutions,
    ProjectAbstract: f.abstract, OptionCode: f.option }, options: await options(), matches, action: '/projects', title: 'Submit a project proposal' });
  const r = await run('INSERT INTO Project (ProjectName,ProjectProblems,ProjectSolutions,ProjectAbstract,OptionCode,StudentRegNumber) VALUES (?,?,?,?,?,?)',
    f.name, f.problems, f.solutions, f.abstract, f.option, req.session.user.id);
  flash(req, 'Proposal submitted. Your Program will review it.');
  res.redirect('/projects/' + r.insertId);
});
const canSee = (u, p) => p.ProjectStatus !== 'Pending' && p.ProjectStatus !== 'Rejected' || u.role === 'coordinator' || p.StudentRegNumber === u.id || p.SupervisorEmail === u.id;
const canChat = (u, p) => p.SupervisorEmail && (u.role === 'coordinator' || p.StudentRegNumber === u.id || p.SupervisorEmail === u.id);
app.get('/projects/:id', need(), async (req, res) => {
  const p = await getProject(req.params.id), u = req.session.user;
  if (!p || !canSee(u, p)) return res.status(404).render('error', { text: 'Project not found.' });
  const messages = canChat(u, p) ? await all('SELECT * FROM Message WHERE ProjectCode=? ORDER BY MessageId', p.ProjectCode) : null;
  res.render('project', { p, messages, owner: u.role === 'student' && p.StudentRegNumber === u.id,
    intake: '20' + p.StudentRegNumber.slice(0, 2), showStudent: u.role === 'coordinator' || p.StudentRegNumber === u.id || p.SupervisorEmail === u.id });
});
const ownPending = async (req, res, next) => {
  const p = await one('SELECT * FROM Project WHERE ProjectCode=? AND StudentRegNumber=?', req.params.id, req.session.user.id);
  if (!p) return res.status(404).render('error', { text: 'Project not found.' });
  if (p.ProjectStatus !== 'Pending') return res.status(403).render('error', { text: 'Only projects that are waiting for approval can be changed.' });
  req.project = p; next();
};
app.get('/projects/:id/edit', need('student'), ownPending, async (req, res) =>
  res.render('project_form', { p: req.project, options: await options(), matches: [], action: `/projects/${req.params.id}/edit`, title: 'Edit proposal' }));
app.post('/projects/:id/edit', need('student'), ownPending, async (req, res) => {
  const f = req.body;
  await run('UPDATE Project SET ProjectName=?,ProjectProblems=?,ProjectSolutions=?,ProjectAbstract=?,OptionCode=? WHERE ProjectCode=?',
    f.name, f.problems, f.solutions, f.abstract, f.option, req.params.id);
  flash(req, 'Proposal updated.'); res.redirect('/projects/' + req.params.id);
});
app.post('/projects/:id/delete', need('student'), ownPending, async (req, res) => {
  await run('DELETE FROM Project WHERE ProjectCode=?', req.params.id);
  flash(req, 'Proposal deleted.'); res.redirect('/dashboard');
});
app.post('/projects/:id/decide', need('coordinator'), async (req, res) => {
  const { decision, supervisor } = req.body;
  if (decision === 'Approved') {
    if (!supervisor) { flash(req, 'Choose a supervisor before approving.'); return res.redirect('/dashboard'); }
    await run("UPDATE Project SET ProjectStatus='Approved', SupervisorEmail=? WHERE ProjectCode=?", supervisor, req.params.id);
  } else await run("UPDATE Project SET ProjectStatus='Rejected' WHERE ProjectCode=?", req.params.id);
  flash(req, 'Decision saved.'); res.redirect('/dashboard');
});
app.post('/projects/:id/files', need('student'), upload.fields([{ name: 'dissertation', maxCount: 1 }, { name: 'source', maxCount: 1 }]), async (req, res) => {
  const p = await one("SELECT * FROM Project WHERE ProjectCode=? AND StudentRegNumber=? AND ProjectStatus IN ('Approved','Completed')", req.params.id, req.session.user.id);
  if (!p) return res.status(404).render('error', { text: 'Project not found.' });
  const d = req.files.dissertation?.[0]?.filename || p.ProjectDissertation, s = req.files.source?.[0]?.filename || p.ProjectSourceCodes;
  await run('UPDATE Project SET ProjectDissertation=?, ProjectSourceCodes=?, ProjectStatus=? WHERE ProjectCode=?',
    d, s, d && s ? 'Completed' : 'Approved', p.ProjectCode);
  flash(req, d && s ? 'Both files uploaded. Project marked as completed.' : 'File uploaded. Add the other file to complete the project.');
  res.redirect('/projects/' + p.ProjectCode);
});
app.get('/projects/:id/download/:kind', need(), async (req, res) => {
  const p = await getProject(req.params.id), u = req.session.user;
  const file = p && (req.params.kind === 'dissertation' ? p.ProjectDissertation : p.ProjectSourceCodes);
  if (!file || !canSee(u, p)) return res.status(404).render('error', { text: 'File not found.' });
  res.download(path.join(__dirname, 'uploads', path.basename(file)));
});
app.post('/projects/:id/messages', need(), async (req, res) => {
  const p = await getProject(req.params.id), u = req.session.user;
  if (!p || !canChat(u, p) || !req.body.body?.trim()) return res.redirect('/projects/' + req.params.id);
  await run('INSERT INTO Message (ProjectCode,SenderName,SenderRole,Body) VALUES (?,?,?,?)', p.ProjectCode, u.name, u.role, req.body.body.trim());
  res.redirect('/projects/' + p.ProjectCode + '#chat');
});

app.use((req, res) => res.status(404).render('error', { text: 'Page not found.' }));
app.use((err, req, res, next) => { console.error(err); res.status(500).render('error', { text: 'Server error. Is MySQL running in XAMPP?' }); });
init().then(() => app.listen(process.env.PORT || 3000, () => console.log('RP FYP Portal running on http://localhost:' + (process.env.PORT || 3000))))
  .catch(e => { console.error('Cannot connect to MySQL. Start MySQL in the XAMPP Control Panel, then run npm start again.\n', e.message); process.exit(1); });
