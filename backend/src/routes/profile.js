const router = require('express').Router();
const { authMiddleware } = require('../middleware/auth');

// Get own profile
router.get('/', authMiddleware, async (req, res) => {
  const { data, error } = await req.supabase.from('users').select('*').eq('id', req.user.id).single();
  if (error) return res.status(404).json({ error: 'Profile not found' });
  res.json(data);
});

// Update own profile
// Students may only edit their name and phone — never designation,
// department or branch (those are academic/administrative records).
router.patch('/', authMiddleware, async (req, res) => {
  const { name, phone, designation, department } = req.body || {};
  const updates = {};

  if (typeof name === 'string' && name.trim()) updates.name = name.trim();
  if (phone !== undefined) updates.phone = phone || null;

  if (req.user.role === 'faculty') {
    if (designation !== undefined) updates.designation = designation || null;
    if (department !== undefined) updates.department = department || null;
  }

  if (!Object.keys(updates).length) {
    return res.status(400).json({ error: 'No valid fields to update' });
  }

  updates.updated_at = new Date().toISOString();

  const { data, error } = await req.supabase.from('users').update(updates).eq('id', req.user.id).select().single();
  if (error) return res.status(400).json({ error: error.message });
  res.json({ message: 'Profile updated', user: data });
});

// Get faculty list (for student dropdown)
router.get('/faculty', authMiddleware, async (req, res) => {
  const { data, error } = await req.supabase
    .from('users')
    .select('id, name, email, designation, department')
    .eq('role', 'faculty')
    .eq('status', 'active')
    .order('name');
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

module.exports = router;
