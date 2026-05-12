import { onSchedule } from "firebase-functions/v2/scheduler";
import { onDocumentCreated, onDocumentUpdated, onDocumentWritten } from "firebase-functions/v2/firestore";
import { defineSecret } from "firebase-functions/params";
import * as admin from "firebase-admin";
import * as nodemailer from "nodemailer";

admin.initializeApp();

const db = admin.firestore();
const gmailAppPassword = defineSecret("GMAIL_APP_PASSWORD");

const GMAIL_USER = 'myreportap@gmail.com';

function createTransporter(appPassword: string) {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: GMAIL_USER,
      pass: appPassword,
    },
  });
}

async function sendEmail(appPassword: string, to: string, subject: string, html: string) {
  const transporter = createTransporter(appPassword);
  await transporter.sendMail({
    from: `"MyReport" <${GMAIL_USER}>`,
    to,
    subject,
    html,
  });
}

async function getEmailForUser(userId: string, firestoreEmail?: string): Promise<string> {
  if (firestoreEmail) return firestoreEmail;
  try {
    const authUser = await admin.auth().getUser(userId);
    return authUser.email || '';
  } catch {
    return '';
  }
}

function wrapEmailHtml(title: string, bodyHtml: string) {
  return `
    <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f9fafb; padding: 40px 20px; color: #1f2937;">
      <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
        <div style="background: linear-gradient(135deg, #7c3aed 0%, #c084fc 100%); padding: 30px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 700; letter-spacing: -0.5px;">MyReport</h1>
          <p style="color: rgba(255, 255, 255, 0.9); margin: 5px 0 0; font-size: 14px;">${title}</p>
        </div>
        <div style="padding: 40px 30px;">
          ${bodyHtml}
        </div>
        <div style="background-color: #f3f4f6; padding: 20px; text-align: center; border-top: 1px solid #e5e7eb;">
          <p style="color: #6b7280; font-size: 12px; margin: 0;">Automated message from MyReport.</p>
          <p style="color: #6b7280; font-size: 12px; margin: 5px 0 0;">Streamlining your ministry records.</p>
        </div>
      </div>
    </div>
  `;
}

/**
 * Sends emails in chunks of `chunkSize` with a delay between chunks.
 * Prevents Gmail SMTP rate limiting when sending to many users.
 */
async function sendEmailsInChunks(
  appPassword: string,
  emails: Array<{ to: string; subject: string; html: string }>,
  chunkSize = 50,
  delayMs = 2000
): Promise<void> {
  for (let i = 0; i < emails.length; i += chunkSize) {
    const chunk = emails.slice(i, i + chunkSize);
    await Promise.all(
      chunk.map(({ to, subject, html }) =>
        sendEmail(appPassword, to, subject, html).catch(err =>
          console.error(`Failed email to ${to}:`, err.message)
        )
      )
    );
    if (i + chunkSize < emails.length) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
}

/**
 * Core job processing logic — used by both processFinalizationJob and retryFailedJobs.
 * Writes to sent_reports (which triggers onMonthFinalized → emails).
 */
async function runFinalizationJob(
  job: admin.firestore.DocumentData,
  jobRef: admin.firestore.DocumentReference
): Promise<void> {
  await jobRef.update({ status: 'processing' });
  try {
    await db.collection('sent_reports').doc(`${job.userId}_${job.month}`).set({
      userId: job.userId,
      month: job.month,
      totals: job.totals,
      overseerEmail: job.overseerEmail,
      userEmail: job.userEmail,
      status: 'sent',
      sentAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    await jobRef.update({ status: 'done', processedAt: admin.firestore.FieldValue.serverTimestamp() });
    console.log(`✅ Job ${jobRef.id} done.`);
  } catch (err: any) {
    console.error(`❌ Job ${jobRef.id} failed:`, err.message);
    await jobRef.update({
      status: 'failed',
      errorMessage: err.message,
      processedAt: admin.firestore.FieldValue.serverTimestamp(),
      retryCount: (job.retryCount || 0) + 1,
    });
  }
}

/**
 * Scheduled: Send service reminders 1 hour before start time. Runs every hour.
 * Interprets time in the user's primary timezone (Africa/Lagos) to match local service start times.
 */
export const serviceReminders = onSchedule(
  { schedule: '0 * * * *', timeZone: 'Africa/Lagos', secrets: [gmailAppPassword] },
  async () => {
    const now = new Date();
    // Derive weekday and hour directly in West Africa Time (Lagos)
    const currentDay = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Lagos', weekday: 'long' }).format(now);
    const currentHourStr = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Lagos', hour: 'numeric', hourCycle: 'h23' }).format(now);
    const currentHour = parseInt(currentHourStr, 10);
    
    // Target hour is 1 hour from now
    const targetHour = (currentHour + 1) % 24;
    const targetHourStr = targetHour.toString().padStart(2, '0');

    console.log(`Checking serviceReminders for day=${currentDay}, targetHour=${targetHourStr} (current local hour=${currentHour})`);

    const usersSnap = await db.collection('users').get();
    const tasks: Promise<any>[] = [];
    const pass = gmailAppPassword.value();

    for (const docSnap of usersSnap.docs) {
      const user = docSnap.data();
      const userId = docSnap.id;
      if (!user.notificationsEnabled && !user.emailRemindersEnabled) continue;

      const schedule: { day: string; startTime: string }[] = user.congregationSchedule || [];
      const todayService = schedule.find(s =>
        s.day === currentDay && s.startTime.startsWith(targetHourStr)
      );
      if (!todayService) continue;

      // Fallback email resolution if not in doc
      let userEmail = user.email || '';
      if (!userEmail) {
        try {
          const authUser = await admin.auth().getUser(userId);
          userEmail = authUser.email || '';
        } catch { /* ignore */ }
      }

      if (user.emailRemindersEnabled && userEmail) {
        console.log(`Sending email reminder to ${userEmail} for service at ${todayService.startTime}`);
        tasks.push(sendEmail(pass, userEmail,
          '⏰ Service Reminder: 1 Hour to Go!',
          wrapEmailHtml('Service Reminder', `<p style="font-size: 16px; line-height: 1.6;">Hi <strong>${user.name || 'Publisher'}</strong>,</p><p style="font-size: 16px; line-height: 1.6;">Your field service starts at <strong style="color: #7c3aed;">${todayService.startTime}</strong> today. Have a great day in the ministry!</p>`)
        ).catch(e => console.error(`Email reminder error for ${userEmail}:`, e)));
      }

      if (user.notificationsEnabled && user.fcmToken) {
        tasks.push(admin.messaging().send({
          notification: { title: '⏰ Service Reminder', body: `Field service starts in 1 hour at ${todayService.startTime}.` },
          token: user.fcmToken
        }).catch(e => console.error('FCM error:', e)));
      }
    }

    await Promise.all(tasks);
    console.log('serviceReminders execution completed.');
  }
);

/**
 * Triggered: When a month is finalized, email the overseer a full report.
 */
/**
 * Cloud Function to send emails when a report is finalized (sent to overseer)
 */
export const onMonthFinalized = onDocumentWritten(
  { document: 'sent_reports/{monthId}', secrets: [gmailAppPassword] },
  async (event) => {
    const data = event.data?.after.data();
    if (!data) return;

    // Skip if document was deleted
    if (!event.data?.after.exists) return;

    // Only trigger on create or when totals actually change
    // Only trigger if it's a new document or significant fields changed
    const beforeData = event.data?.before.data();
    if (beforeData) {
      const totalsChanged = JSON.stringify(beforeData.totals) !== JSON.stringify(data.totals);
      const emailsChanged = beforeData.overseerEmail !== data.overseerEmail || beforeData.userEmail !== data.userEmail;
      
      if (!totalsChanged && !emailsChanged) {
        console.log('No significant changes — skipping email dispatch.');
        return;
      }
    }

    const { month, totals, overseerEmail, userId, userEmail: storedUserEmail } = data;
    console.log(`Dispatching emails for month=${month}, userId=${userId}`);

    // ── Resolve user details ────────────────────────────────────────────────
    const userDoc = await db.collection('users').doc(userId).get();
    const userData = userDoc.data() || {};
    const userName = userData.name || 'A Publisher';
    const overseerName = userData.overseerName || 'Brother/Sister';
    const userRole = userData.role || 'baptised';

    const resolvedOverseerEmail = overseerEmail || userData.overseerEmail || '';

    // Priority: stored in doc (set from fbUser.email) → Firestore → Firebase Auth
    let userEmail: string = storedUserEmail || userData.email || '';
    if (!userEmail) {
      try {
        const authUser = await admin.auth().getUser(userId);
        userEmail = authUser.email || '';
        console.log(`Resolved user email from Auth: ${userEmail}`);
      } catch (e) {
        console.error('Could not fetch user email from Auth:', e);
      }
    }

    if (!userEmail) {
      console.warn(`No email found for userId=${userId}. Skipping user confirmation.`);
    }

    const pass = gmailAppPassword.value();
    const monthLabel = new Date(month + '-02').toLocaleString('en-US', { month: 'long', year: 'numeric' });

    // ── Build report table ──────────────────────────────────────────────────
    const rowStyle = 'padding: 12px 16px; border: 1px solid #e5e7eb;';
    const labelStyle = `${rowStyle} color: #6b7280; font-size: 15px;`;
    const valueStyle = `${rowStyle} color: #111827; font-size: 15px; font-weight: 700;`;

    let tableRows = `
      <tr>
        <td style="${labelStyle}">Days in Ministry</td>
        <td style="${valueStyle}">${totals.attendanceCount || (totals.attendance ? 1 : 0)}</td>
      </tr>`;

    if (userRole !== 'baptised') {
      tableRows += `
      <tr>
        <td style="${labelStyle}">Hours</td>
        <td style="${valueStyle}">${totals.hours}</td>
      </tr>`;
    }

    tableRows += `
      <tr>
        <td style="${labelStyle}">Return Visits</td>
        <td style="${valueStyle}">${totals.returnVisits}</td>
      </tr>
      <tr>
        <td style="${labelStyle}">Bible Studies</td>
        <td style="${valueStyle}">${totals.bibleStudies}</td>
      </tr>`;

    if (userRole !== 'baptised') {
      tableRows += `
      <tr>
        <td style="${labelStyle}">Publications</td>
        <td style="${valueStyle}">${totals.publications}</td>
      </tr>`;
    }

    const reportTable = `
      <table cellpadding="0" cellspacing="0" style="border-collapse: collapse; width: 100%; margin-top: 24px; border-radius: 8px; overflow: hidden;">
        <thead>
          <tr style="background: #f3f4f6;">
            <th style="${rowStyle} color: #374151; text-align: left; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em;">Activity</th>
            <th style="${rowStyle} color: #374151; text-align: left; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em;">Total</th>
          </tr>
        </thead>
        <tbody>${tableRows}</tbody>
      </table>`;

    const tasks: Promise<any>[] = [];

    // ── 1. Email the overseer ───────────────────────────────────────────────
    if (resolvedOverseerEmail) {
      const overseerHtml = wrapEmailHtml('Monthly Field Service Report', `
        <h2 style="color: #4f46e5; margin-top: 0;">Field Service Report — ${monthLabel}</h2>
        <p style="font-size: 16px; line-height: 1.6;">Dear <strong>${overseerName}</strong>,</p>
        <p style="font-size: 16px; line-height: 1.6;">
          Please find below the field service report submitted by <strong>${userName}</strong> for <strong>${monthLabel}</strong>.
        </p>
        ${reportTable}
        <div style="margin-top: 30px; padding: 16px; background: #f0fdf4; border-radius: 8px; border: 1px solid #bbf7d0;">
          <p style="font-size: 13px; color: #166534; margin: 0;">
            This report was submitted via <strong>MyReport</strong>.
          </p>
        </div>
      `);

      console.log(`Sending report to overseer: ${resolvedOverseerEmail}`);
      tasks.push(
        sendEmail(pass, resolvedOverseerEmail, `📋 Field Service Report — ${userName} — ${monthLabel}`, overseerHtml)
          .then(() => console.log(`✅ Overseer email sent to ${resolvedOverseerEmail}`))
          .catch(e => console.error(`❌ Failed to send overseer email:`, e))
      );
    } else {
      console.warn('No overseer email found — skipping overseer notification.');
    }

    // ── 2. Confirmation email to the publisher (user) ───────────────────────
    if (userEmail) {
      const sentToLine = resolvedOverseerEmail
        ? `Your report has been <strong>sent to your overseer</strong> at <a href="mailto:${resolvedOverseerEmail}" style="color: #7c3aed;">${resolvedOverseerEmail}</a>.`
        : `<span style="color: #dc2626;">⚠️ No overseer email was found — your report was saved but could not be sent to your overseer. Please add their email in Settings.</span>`;

      const userConfirmHtml = wrapEmailHtml('Report Confirmation', `
        <h2 style="color: #059669; margin-top: 0;">✅ Report Sent Successfully</h2>
        <p style="font-size: 16px; line-height: 1.6;">Hi <strong>${userName}</strong>,</p>
        <p style="font-size: 16px; line-height: 1.6;">${sentToLine}</p>
        <p style="font-size: 15px; line-height: 1.6; color: #374151;">Here is a copy of what was submitted:</p>
        ${reportTable}
        <div style="margin-top: 28px; padding: 16px; background: #fff7ed; border-radius: 8px; border: 1px solid #ffedd5;">
          <p style="font-size: 13px; color: #9a3412; margin: 0;">
            🔒 <strong>This report is now locked.</strong> You cannot edit or add to this month's report. If corrections are needed, please speak with your overseer personally.
          </p>
        </div>
      `);

      console.log(`Sending confirmation to user: ${userEmail}`);
      tasks.push(
        sendEmail(pass, userEmail, `✅ Your ${monthLabel} Report Has Been Submitted`, userConfirmHtml)
          .then(() => console.log(`✅ User confirmation email sent to ${userEmail}`))
          .catch(e => console.error(`❌ Failed to send user confirmation email:`, e))
      );
    }

    await Promise.all(tasks);
    console.log(`Email dispatch complete for month=${month}`);
  }
);

/**
 * Triggered: Send welcome email when a new user signs up.
 */
export const onUserCreate = onDocumentCreated(
  { document: 'users/{userId}', secrets: [gmailAppPassword] },
  async (event) => {
    const user = event.data?.data();
    if (!user) return;
    const userId = event.params.userId;
    const email = await getEmailForUser(userId, user.email);
    if (!email) return;
    await sendEmail(
      gmailAppPassword.value(),
      email,
      'Welcome to MyReport!',
      wrapEmailHtml('Welcome Aboard', `<h2 style="color: #1f2937; margin-top: 0;">Welcome, ${user.name || 'Publisher'}!</h2><p style="font-size: 16px; line-height: 1.6;">Your account is ready. Track your ministry activity and manage your Bible students with ease.</p>`)
    );
  }
);

/**
 * Triggered: Send confirmation when user enables notifications or updates their schedule.
 */
export const onUserUpdate = onDocumentUpdated(
  { document: 'users/{userId}', secrets: [gmailAppPassword] },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;

    const pass = gmailAppPassword.value();
    const userId = event.params.userId;
    const email = await getEmailForUser(userId, after.email);
    const tasks: Promise<any>[] = [];

    // Push Notifications
    if (!before.notificationsEnabled && after.notificationsEnabled) {
      if (after.fcmToken) {
        tasks.push(admin.messaging().send({
          notification: { title: '✅ Push Alerts Activated!', body: 'You will now get push reminders 1 hour before service starts.' },
          token: after.fcmToken
        }).catch(e => console.error('FCM error:', e)));
      }
    }

    // Email Reminders setup or schedule update
    const remindersJustEnabled = !before.emailRemindersEnabled && after.emailRemindersEnabled;
    const scheduleChanged = JSON.stringify(before.congregationSchedule || []) !== JSON.stringify(after.congregationSchedule || []);

    if (after.emailRemindersEnabled && (remindersJustEnabled || scheduleChanged)) {
      if (email) {
        const scheduleList = (after.congregationSchedule || []).map((s: any) => 
          `<li style="margin-bottom: 4px;"><strong>${s.day}:</strong> ${s.startTime}</li>`
        ).join('');

        const scheduleHtml = scheduleList 
          ? `<p style="font-size: 16px; line-height: 1.6; margin-top: 20px;"><strong>Your active service schedule:</strong></p><ul style="font-size: 16px; line-height: 1.6; color: #374151; background: #f3f4f6; padding: 16px 16px 16px 36px; border-radius: 8px;">${scheduleList}</ul>`
          : `<p style="font-size: 16px; line-height: 1.6; color: #d97706; background: #fef3c7; padding: 12px; border-radius: 8px;">⚠️ You have enabled reminders, but haven't configured any service days/times yet. Please set your schedule in Settings.</p>`;

        tasks.push(sendEmail(pass, email,
          '✅ Field Service Reminders Confirmed',
          wrapEmailHtml('Reminders Active', `
            <h2 style="color: #7c3aed; margin-top: 0;">Reminders Configured Successfully!</h2>
            <p style="font-size: 16px; line-height: 1.6;">Hi <strong>${after.name || 'Publisher'}</strong>,</p>
            <p style="font-size: 16px; line-height: 1.6;">Your automated email reminders for field service are active. You will receive an alert exactly 1 hour before your scheduled start time.</p>
            ${scheduleHtml}
            <div style="margin-top: 28px; padding: 12px; border-top: 1px solid #e5e7eb; text-align: center;">
              <p style="font-size: 12px; color: #6b7280; margin: 0;">You can update your times or disable these alerts anytime in your MyReport settings.</p>
            </div>
          `)
        ).then(() => console.log(`✅ Setup confirmation email sent to ${email}`)).catch(e => console.error(`❌ Setup email error:`, e)));
      } else {
        console.warn(`Cannot send reminder setup email to userId=${userId} because email resolved to empty.`);
      }
    }

    if (tasks.length > 0) {
      await Promise.all(tasks);
    }
  }
);
/**
 * Scheduled: DISPATCHER — writes one job doc per eligible user into finalization_queue.
 * Uses 3 global queries instead of 3N per-user queries. Commits in Firestore batches.
 * Runs at midnight (Lagos) on the 1st of each month.
 */
export const autoFinalizeMonthlyReports = onSchedule(
  { schedule: '0 0 1 * *', timeZone: 'Africa/Lagos', timeoutSeconds: 540, memory: '512MiB' },
  async () => {
    const now = new Date();
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthStr = prevMonthDate.toISOString().slice(0, 7);
    const nextMonthDate = new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth() + 1, 1);
    const endDate = nextMonthDate.toISOString().slice(0, 10);
    const startDate = `${prevMonthStr}-01`;

    console.log(`[autoFinalize] Dispatching jobs for: ${prevMonthStr}`);

    // 3 global queries — no per-user loops with awaits
    const [usersSnap, sentSnap, queuedSnap, allReportsSnap] = await Promise.all([
      db.collection('users').get(),
      db.collection('sent_reports').where('month', '==', prevMonthStr).get(),
      db.collection('finalization_queue').where('month', '==', prevMonthStr).get(),
      db.collection('reports').where('date', '>=', startDate).where('date', '<', endDate).get(),
    ]);

    const alreadySent = new Set(sentSnap.docs.map(d => d.data().userId as string));
    const alreadyQueued = new Set(queuedSnap.docs.map(d => d.data().userId as string));

    // Group all reports by userId in memory
    const reportsByUser = new Map<string, admin.firestore.DocumentData[]>();
    for (const doc of allReportsSnap.docs) {
      const d = doc.data();
      if (!reportsByUser.has(d.userId)) reportsByUser.set(d.userId, []);
      reportsByUser.get(d.userId)!.push(d);
    }

    // Resolve emails for users missing them (parallelized, not sequential)
    const emailResolutions = await Promise.all(
      usersSnap.docs.map(async (userDoc) => {
        const u = userDoc.data();
        let email = u.email || '';
        if (!email) {
          try { email = (await admin.auth().getUser(userDoc.id)).email || ''; } catch { /* ignore */ }
        }
        return { id: userDoc.id, data: u, email };
      })
    );

    // Write queue docs in Firestore batches of 500
    let batch = db.batch();
    let batchCount = 0;
    let jobCount = 0;

    for (const { id: userId, data: userData, email: resolvedEmail } of emailResolutions) {
      if (!userData.overseerEmail) continue;
      if (alreadySent.has(userId) || alreadyQueued.has(userId)) continue;
      const userReports = reportsByUser.get(userId) || [];
      if (userReports.length === 0) continue;

      const totals = userReports.reduce((acc: any, curr: any) => ({
        hours: acc.hours + (curr.hours || 0),
        returnVisits: acc.returnVisits + (curr.returnVisits || 0),
        bibleStudies: Math.max(acc.bibleStudies, curr.bibleStudies || 0),
        publications: acc.publications + (curr.publications || 0),
        attendance: acc.attendance || curr.attendance || false,
        attendanceCount: acc.attendanceCount + (curr.attendanceCount || (curr.attendance ? 1 : 0)),
      }), { hours: 0, returnVisits: 0, bibleStudies: 0, publications: 0, attendance: false, attendanceCount: 0 });

      const jobRef = db.collection('finalization_queue').doc(`${userId}_${prevMonthStr}`);
      batch.set(jobRef, {
        userId,
        month: prevMonthStr,
        totals,
        overseerEmail: userData.overseerEmail,
        userEmail: resolvedEmail,
        status: 'pending',
        retryCount: 0,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      batchCount++;
      jobCount++;
      if (batchCount === 500) {
        await batch.commit();
        batch = db.batch();
        batchCount = 0;
        console.log(`[autoFinalize] Committed batch — total queued: ${jobCount}`);
      }
    }

    if (batchCount > 0) await batch.commit();
    console.log(`[autoFinalize] Done. Total jobs dispatched: ${jobCount}`);
  }
);

/**
 * Event-driven WORKER — fires once per finalization_queue document creation.
 * Each user's job runs in its own isolated function invocation.
 * Writes to sent_reports which triggers onMonthFinalized (emails to overseer + user).
 */
export const processFinalizationJob = onDocumentWritten(
  { document: 'finalization_queue/{jobId}', secrets: [gmailAppPassword] },
  async (event) => {
    const after = event.data?.after.data();
    if (!after || after.status !== 'pending') return;
    await runFinalizationJob(after, event.data!.after.ref);
  }
);

/**
 * Scheduled RETRY WATCHER — runs at 6am (Lagos) on the 2nd of each month.
 * Finds all failed jobs from the previous month's finalization and resets them to 'pending'
 * which re-triggers processFinalizationJob automatically (up to 3 retries max).
 */
export const retryFailedJobs = onSchedule(
  { schedule: '0 6 2 * *', timeZone: 'Africa/Lagos' },
  async () => {
    const now = new Date();
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthStr = prevMonthDate.toISOString().slice(0, 7);

    const failedSnap = await db.collection('finalization_queue')
      .where('month', '==', prevMonthStr)
      .where('status', '==', 'failed')
      .get();

    if (failedSnap.empty) {
      console.log(`[retryFailedJobs] No failed jobs for ${prevMonthStr}.`);
      return;
    }

    // Only retry jobs that haven't exceeded 3 attempts
    const retryable = failedSnap.docs.filter(d => (d.data().retryCount || 0) < 3);
    console.log(`[retryFailedJobs] Retrying ${retryable.length} jobs for ${prevMonthStr}.`);

    const batch = db.batch();
    for (const doc of retryable) {
      // Reset to pending — onDocumentWritten trigger fires again
      batch.update(doc.ref, { status: 'pending', errorMessage: null });
    }
    await batch.commit();
  }
);

/**
 * Scheduled: Inform users about the 10-day grace window (around the 20th).
 * Uses chunked email dispatch to avoid Gmail SMTP rate limits at scale.
 */
export const graceWindowReminders = onSchedule(
  { schedule: '0 0 20 * *', timeZone: 'Africa/Lagos', secrets: [gmailAppPassword], timeoutSeconds: 540 },
  async () => {
    const usersSnap = await db.collection('users').get();
    const pass = gmailAppPassword.value();

    const emails: { to: string; subject: string; html: string }[] = [];

    for (const docSnap of usersSnap.docs) {
      const user = docSnap.data();
      if (!user.email) continue;
      emails.push({
        to: user.email,
        subject: '📅 Month Ending Soon: 10-Day Grace Window Info',
        html: wrapEmailHtml('Ministry Reminder', `
          <h2 style="color: #4f46e5; margin-top: 0;">Month Finishing Soon!</h2>
          <p style="font-size: 16px; line-height: 1.6;">Hi <strong>${user.name || 'Publisher'}</strong>,</p>
          <p style="font-size: 16px; line-height: 1.6;">The current month is coming to an end in about 10 days. Here is how reporting works:</p>
          <ul style="font-size: 16px; line-height: 1.6; color: #374151;">
            <li><strong>10 Days Left:</strong> You have 10 days remaining to log your daily activity.</li>
            <li><strong>Automated Send:</strong> On the 1st of next month your report is finalized and sent to your overseer.</li>
            <li><strong>No Edits After Sending:</strong> Once sent, the month is locked.</li>
          </ul>
          <div style="margin-top: 30px; text-align: center;">
            <a href="https://my-report-ap.web.app/new-report" style="background-color: #4f46e5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600;">Log Activity Now</a>
          </div>
        `),
      });
    }

    await sendEmailsInChunks(pass, emails);
    console.log(`[graceWindowReminders] Sent ${emails.length} reminders in chunks.`);
  }
);
