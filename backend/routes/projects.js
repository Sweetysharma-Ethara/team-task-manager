const router = require('express').Router();
const { db } = require('../database');
const auth = require('../middleware/auth');
const requireRole = require('../middleware/role');

// GET all projects for logged-in user
router.get('/', auth, (req, res) => {
  const projects = db.prepare(`
    SELECT p.*, pm.role as my_role,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) as task_count,
      (SELECT COUNT(*) FROM project_members pm2 WHERE pm2.project_id = p.id) as member_count
    FROM projects p
    JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
    ORDER BY p.created_at DESC
  `).all(req.user.id);
  res.json({ projects });
});

// POST create project
router.post('/', auth, (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name is required' });
  const insert = db.transaction(() => {
    const proj = db.prepare('INSERT INTO projects (name,description,created_by) VALUES (?,?,?)').run(name, description||'', req.user.id);
    db.prepare('INSERT INTO project_members (project_id,user_id,role) VALUES (?,?,?)').run(proj.lastInsertRowid, req.user.id, 'admin');
    return proj.lastInsertRowid;
  });
  const id = insert();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  res.status(201).json({ project, my_role: 'admin' });
});

// GET single project
router.get('/:id', auth, requireRole('admin','member'), (req, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const members = db.prepare(`SELECT u.id,u.name,u.email,pm.role FROM project_members pm JOIN users u ON u.id=pm.user_id WHERE pm.project_id=?`).all(req.params.id);
  res.json({ project, members, my_role: req.projectRole });
});

// PUT update project
router.put('/:id', auth, requireRole('admin'), (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name required' });
  db.prepare('UPDATE projects SET name=?,description=? WHERE id=?').run(name, description||'', req.params.id);
  res.json({ project: db.prepare('SELECT * FROM projects WHERE id=?').get(req.params.id) });
});

// DELETE project
router.delete('/:id', auth, requireRole('admin'), (req, res) => {
  db.prepare('DELETE FROM projects WHERE id=?').run(req.params.id);
  res.json({ message: 'Project deleted' });
});

// POST add member
router.post('/:id/members', auth, requireRole('admin'), (req, res) => {
  const { email, role = 'member' } = req.body;
  if (!email) return res.status(400).json({ error: 'Email required' });
  if (!['admin','member'].includes(role)) return res.status(400).json({ error: 'Role must be admin or member' });
  const user = db.prepare('SELECT id,name,email FROM users WHERE email=?').get(email);
  if (!user) return res.status(404).json({ error: 'User not found. Ask them to sign up first.' });
  if (db.prepare('SELECT 1 FROM project_members WHERE project_id=? AND user_id=?').get(req.params.id, user.id))
    return res.status(409).json({ error: 'User is already a member' });
  db.prepare('INSERT INTO project_members (project_id,user_id,role) VALUES (?,?,?)').run(req.params.id, user.id, role);
  res.status(201).json({ message: 'Member added', user, role });
});

// DELETE remove member
router.delete('/:id/members/:userId', auth, requireRole('admin'), (req, res) => {
  if (String(req.user.id) === String(req.params.userId)) return res.status(400).json({ error: 'Cannot remove yourself' });
  const r = db.prepare('DELETE FROM project_members WHERE project_id=? AND user_id=?').run(req.params.id, req.params.userId);
  if (r.changes === 0) return res.status(404).json({ error: 'Member not found' });
  res.json({ message: 'Member removed' });
});

// GET members
router.get('/:id/members', auth, requireRole('admin','member'), (req, res) => {
  const members = db.prepare(`SELECT u.id,u.name,u.email,pm.role FROM project_members pm JOIN users u ON u.id=pm.user_id WHERE pm.project_id=?`).all(req.params.id);
  res.json({ members });
});

module.exports = router;
