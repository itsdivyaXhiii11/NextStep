const cron = require('node-cron');
const https = require('https');
const { notify } = require('./notificationService');
const emailService = require('./emailService');

module.exports = function startCron(supabase, logger) {
  // Keep-alive ping every 10 minutes (prevents Render free-tier sleep)
  cron.schedule('*/10 * * * *', () => {
    const url = process.env.RENDER_EXTERNAL_URL || `http://localhost:${process.env.PORT || 5000}`;
    try {
      if (url.startsWith('https')) {
        https.get(`${url}/health`, () => logger.info('Keep-alive ping OK'));
      }
    } catch (e) { /* ignore */ }
  });

  // Daily reminder for pending LORs older than 3 days.
  // Runs at 9:00 AM India time, once per request every 48 hours.
  cron.schedule('0 9 * * *', async () => {
    try {
      const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
      const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();

      const { data: pending, error } = await supabase
        .from('lor_requests')
        .select(`
          id, purpose, institution_name, program_name, deadline, created_at, last_reminder_at, faculty_id,
          student:users!lor_requests_student_id_fkey(name, usn, branch),
          faculty:users!lor_requests_faculty_id_fkey(id, name, email)
        `)
        .eq('status', 'pending')
        .not('purpose', 'in', '(Placement,Internship)')
        .lt('created_at', threeDaysAgo)
        .or(`last_reminder_at.is.null,last_reminder_at.lt.${fortyEightHoursAgo}`);

      if (error) {
        logger.error('Cron reminder query error', { err: error.message });
        return;
      }

      if (!pending?.length) return;
      logger.info(`Sending reminders for ${pending.length} pending LOR(s)`);

      for (const lor of pending) {
        const faculty = lor.faculty;
        if (!faculty?.id) continue;

        // In-app notification (never throws)
        await notify(supabase, {
          userId: faculty.id,
          title: 'Reminder: pending LOR request',
          message: `You have a pending LOR request from ${lor.student?.name || 'a student'} for ${lor.institution_name || lor.purpose}. Please review it.`,
          type: 'reminder',
          lorId: lor.id,
        });

        // Email reminder
        if (faculty.email) {
          const sent = await emailService.sendLORReminder(faculty.email, faculty.name, lor, lor.student);
          if (!sent) logger.error('Reminder email failed', { id: lor.id });
        }

        // Mark this request as reminded so we wait another 48h before the next reminder
        const { error: updateError } = await supabase
          .from('lor_requests')
          .update({ last_reminder_at: new Date().toISOString() })
          .eq('id', lor.id);

        if (updateError) {
          logger.error('Reminder timestamp update failed', { id: lor.id, err: updateError.message });
        }
      }
    } catch (err) {
      logger.error('Cron reminder error', { err: err.message });
    }
  }, { timezone: 'Asia/Kolkata' });
};
