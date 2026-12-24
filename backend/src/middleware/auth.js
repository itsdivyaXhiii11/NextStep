const { createClient } = require('@supabase/supabase-js');

const READ_ONLY_BLOCKED_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

function statusError(status) {
  if (status === 'pending') return 'Account is pending admin approval.';
  if (status === 'deactivated') return 'Account deactivated. Contact admin.';
  return null;
}

async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }
  const token = authHeader.split(' ')[1];

  // Use anon key client to verify the user token
  const supabaseUser = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  );

  const { data: { user }, error } = await supabaseUser.auth.getUser(token);
  if (error || !user) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  // Fetch profile from users table
  const { data: profile } = await req.supabase
    .from('users')
    .select('*')
    .eq('id', user.id)
    .single();

  if (!profile) {
    return res.status(401).json({ error: 'User profile not found' });
  }

  const blocked = statusError(profile.status);
  if (blocked) {
    return res.status(403).json({ error: blocked });
  }

  if (profile.status === 'readonly' && READ_ONLY_BLOCKED_METHODS.includes(req.method)) {
    return res.status(403).json({ error: 'Account is read-only. Contact admin to make changes.' });
  }

  req.user = { ...user, ...profile };
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

module.exports = { authMiddleware, requireRole, statusError };
