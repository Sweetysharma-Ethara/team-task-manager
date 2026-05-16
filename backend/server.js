require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');
const { initDb } = require('./database');

const app = express();

// __dirname = team-task-manager/backend
// ../frontend = team-task-manager/frontend
const FRONTEND = path.join(__dirname, '..', 'frontend');

app.use(cors());
app.use(express.json());
app.use(express.static(FRONTEND));

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

initDb().then(() => {
  console.log('✅ Database ready');

  app.use('/api/auth',     require('./routes/auth'));
  app.use('/api/projects', require('./routes/projects'));
  app.use('/api/projects/:id/tasks', require('./routes/tasks'));
  app.use('/api/tasks',    require('./routes/tasks'));
  app.use('/api/dashboard', require('./routes/dashboard'));

  // SPA fallback
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) return res.status(404).json({ error: 'Not found' });
    res.sendFile(path.join(FRONTEND, 'index.html'));
  });

  app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Internal server error' });
  });

  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`🚀 TaskFlow → http://localhost:${PORT}`));

}).catch(err => { console.error('❌ DB init failed:', err); process.exit(1); });
