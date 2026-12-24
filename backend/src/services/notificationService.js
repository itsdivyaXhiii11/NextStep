// Shared in-app notification helpers (Member 4).
// Both helpers NEVER throw: a failed notification must never break the
// request that triggered it.

async function notify(supabase, { userId, title, message, type = 'info', lorId = null }) {
  try {
    if (!supabase || !userId || !title) return null;

    const { data, error } = await supabase
      .from('notifications')
      .insert({
        user_id: userId,
        title,
        message: message || '',
        type,
        lor_id: lorId || null,
        read: false,
      })
      .select()
      .single();

    if (error) {
      console.error('notify failed:', error.message);
      return null;
    }
    return data;
  } catch (err) {
    console.error('notify error:', err.message);
    return null;
  }
}

async function notifyMany(supabase, userIds, { title, message, type = 'info', lorId = null }) {
  try {
    if (!supabase || !title) return [];
    const uniqueIds = [...new Set((userIds || []).filter(Boolean))];
    if (!uniqueIds.length) return [];

    const rows = uniqueIds.map(userId => ({
      user_id: userId,
      title,
      message: message || '',
      type,
      lor_id: lorId || null,
      read: false,
    }));

    const { data, error } = await supabase
      .from('notifications')
      .insert(rows)
      .select();

    if (error) {
      console.error('notifyMany failed:', error.message);
      return [];
    }
    return data || [];
  } catch (err) {
    console.error('notifyMany error:', err.message);
    return [];
  }
}

module.exports = { notify, notifyMany };
