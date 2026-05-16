const router = require('express').Router({ mergeParams: true });
const { db } = require('../database');
const auth = require('../middleware/auth');
const requireRole = require('../middleware/role');

const taskSelect = `SELECT t.*,u.name AS assigned_name,u.email AS assigned_email,c.name AS created_by_name
  FROM tasks t LEFT JOIN users u ON u.id=t.assigned_to LEFT JOIN users c ON c.id=t.created_by`;

// GET /api/projects/:id/tasks
router.get('/', auth, requireRole('admin','member'), (req, res) => {
  const tasks = db.prepare(`${taskSelect} WHERE t.project_id=? ORDER BY t.created_at DESC`).all(req.params.id);
  res.json({ tasks });
});

// POST /api/projects/:id/tasks
router.post('/', auth, requireRole('admin'), (req, res) => {
  const { title, description, due_date, priority, assigned_to } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required' });
  if (priority && !['low','medium','high'].includes(priority)) return res.status(400).json({ error: 'Invalid priority' });
  if (assigned_to && !db.prepare('SELECT 1 FROM project_members WHERE project_id=? AND user_id=?').get(req.params.id, assigned_to))
    return res.status(400).json({ error: 'Assignee must be a project member' });
  const r = db.prepare('INSERT INTO tasks (project_id,title,description,due_date,priority,assigned_to,created_by) VALUES (?,?,?,?,?,?,?)')
    .run(req.params.id, title, description||'', due_date||null, priority||'medium', assigned_to||null, req.user.id);
  const task = db.prepare(`${taskSelect} WHERE t.id=?`).get(r.lastInsertRowid);
  res.status(201).json({ task });
});

// PUT /api/tasks/:taskId
router.put('/:taskId', auth, (req, res) => {
  const task = db.prepare('SELECT * FROM tasks WHERE id=?').get(req.params.taskId);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  const member = db.prepare('SELECT role FROM project_members WHERE project_id=? AND user_id=?').get(task.project_id, req.user.id);
  if (!member) return res.status(403).json({ error: 'Not a project member' });
  const isAdmin = member.role === 'admin';
  const isAssignee = String(task.assigned_to) === String(req.user.id);
  if (!isAdmin && !isAssignee) return res.status(403).json({ error: 'Can only update your assigned tasks' });

  if (isAdmin) {
    const { title, description, due_date, priority, status, assigned_to } = req.body;
    if (!title) return res.status(400).json({ error: 'Title required' });
    db.prepare('UPDATE tasks SET title=?,description=?,due_date=?,priority=?,status=?,assigned_to=? WHERE id=?')
      .run(title, description??task.description, due_date??task.due_date, priority??task.priority, status??task.status,
           assigned_to!==undefined?(assigned_to||null):task.assigned_to, req.params.taskId);
  } else {
    const { status } = req.body;
    if (!status) return res.status(400).json({ error: 'Members can only update status' });
    if (!['todo','in_progress','done'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
    db.prepare('UPDATE tasks SET status=? WHERE id=?').run(status, req.params.taskId);
  }
  res.json({ task: db.prepare(`${taskSelect} WHERE t.id=?`).get(req.params.taskId) });
});

// DELETE /api/tasks/:taskId
router.delete('/:taskId', auth, (req, res) => {
  const task = db.prepare('SELECT * FROM tasks WHERE id=?').get(req.params.taskId);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  const member = db.prepare('SELECT role FROM project_members WHERE project_id=? AND user_id=?').get(task.project_id, req.user.id);
  if (!member || member.role !== 'admin') return res.status(403).json({ error: 'Only admins can delete tasks' });
  db.prepare('DELETE FROM tasks WHERE id=?').run(req.params.taskId);
  res.json({ message: 'Task deleted' });
});

module.exports = router;
