const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const { createClient } = require('@supabase/supabase-js');
const { authMiddleware } = require('../middleware/auth');
const { notifyMany } = require('../services/notificationService');

// Register (public signup is limited to students and faculty)
router.post('/register', [
  body('email').isEmail().withMessage('Please enter a valid email address'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('role').isIn(['student', 'faculty']).withMessage('Role must be student or faculty'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

  const { email, password, name, role, usn, branch, batch, designation, department, phone } = req.body;
  const sb = req.supabase;
  const status = role === 'faculty' ? 'pending' : 'active';

  try {
    // Create auth user
    const { data: authData, error: authError } = await sb.auth.admin.createUser({
      email, password, email_confirm: true
    });
    if (authError) return res.status(400).json({ error: authError.message });

    // Insert profile
    const { error: profileError } = await sb.from('users').insert({
      id: authData.user.id,
      email, name, role,
      usn: usn || null,
      branch: branch || null,
      batch: batch ? parseInt(batch) : null,
      designation: designation || null,
      department: department || null,
      phone: phone || null,
      status
    });

    if (profileError) {
      await sb.auth.admin.deleteUser(authData.user.id);
      return res.status(400).json({ error: profileError.message });
    }

    // Faculty accounts are approved by the department coordinator (admins have
    // a read-only statistics view). Notify the matching coordinator and admins.
    if (role === 'faculty') {
      const { data: staff } = await sb
        .from('users')
        .select('id, role, department')
        .in('role', ['coordinator', 'admin'])
        .eq('status', 'active');

      const recipients = (staff || []).filter(u => (
        u.role === 'admin'
        || !u.department
        || !department
        || u.department === department
      ));

      if (recipients.length) {
        await notifyMany(sb, recipients.map(u => u.id), {
          title: 'New faculty approval pending',
          message: `${name}${department ? ` (${department})` : ''} has registered as a faculty member and is awaiting approval.`,
          type: 'account',
        });
      }

      return res.status(201).json({
        message: 'Registration submitted. Your account will be available after coordinator approval.',
        status: 'pending',
      });
    }

    res.status(201).json({ message: 'Registration successful. You can now log in.', status: 'active' });
  } catch (err) {
    req.logger.error('Register error', { err: err.message });
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
router.post('/login', [
  body('email').isEmail().withMessage('Please enter a valid email address'),
  body('password').notEmpty().withMessage('Password is required'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

  const { email, password } = req.body;

  try {
    // Use anon key for login
    const anonClient = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY);
    const { data, error } = await anonClient.auth.signInWithPassword({ email, password });
    if (error) return res.status(401).json({ error: 'Invalid email or password' });

    // Get profile
    const { data: profile } = await req.supabase
      .from('users')
      .select('*')
      .eq('id', data.user.id)
      .single();

    if (!profile) return res.status(401).json({ error: 'Profile not found' });
    if (profile.status === 'pending') {
      return res.status(403).json({ error: 'Account is pending approval. Contact your department coordinator.' });
    }
    if (profile.status === 'deactivated') {
      return res.status(403).json({ error: 'Account deactivated. Contact your department coordinator.' });
    }

    // Update last_login
    await req.supabase.from('users').update({ last_login: new Date() }).eq('id', data.user.id);

    res.json({
      token: data.session.access_token,
      refreshToken: data.session.refresh_token,
      user: { ...profile, id: profile.id, name: profile.name, email: profile.email, role: profile.role, status: profile.status }
    });
  } catch (err) {
    req.logger.error('Login error', { err: err.message });
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get current user
router.get('/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// Refresh token
router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });
  try {
    const anonClient = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY);
    const { data, error } = await anonClient.auth.refreshSession({ refresh_token: refreshToken });
    if (error) return res.status(401).json({ error: 'Session expired' });

    const { data: profile } = await req.supabase
      .from('users')
      .select('status')
      .eq('id', data.user.id)
      .maybeSingle();

    if (!profile) return res.status(401).json({ error: 'Profile not found' });
    if (profile.status === 'pending') return res.status(403).json({ error: 'Account is pending approval. Contact your department coordinator.' });
    if (profile.status === 'deactivated') return res.status(403).json({ error: 'Account deactivated. Contact your department coordinator.' });

    res.json({ token: data.session.access_token, refreshToken: data.session.refresh_token });
  } catch (err) {
    req.logger.error('Refresh error', { err: err.message });
    res.status(500).json({ error: 'Refresh failed' });
  }
});

// Request password reset link
router.post('/forgot-password', [
  body('email').isEmail().withMessage('Please enter a valid email address'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });

  const email = String(req.body.email || '').trim().toLowerCase();
  const frontendUrl = String(process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');

  try {
    const anonClient = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY);
    const { error } = await anonClient.auth.resetPasswordForEmail(email, {
      redirectTo: `${frontendUrl}/reset-password`,
    });
    if (error) req.logger.error('Password reset request error', { err: error.message });

    // Always return the same response so account existence is not revealed.
    res.json({ message: 'If an account exists for that email, a password reset link has been sent.' });
  } catch (err) {
    req.logger.error('Forgot password error', { err: err.message });
    res.json({ message: 'If an account exists for that email, a password reset link has been sent.' });
  }
});

module.exports = router;
