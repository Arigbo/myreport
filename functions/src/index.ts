import { onSchedule } from "firebase-functions/v2/scheduler";
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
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
 * Scheduled: Send service reminders 1 hour before start time. Runs every hour.
 */
export const serviceReminders = onSchedule(
  { schedule: '0 * * * *', secrets: [gmailAppPassword] },
  async () => {
    const now = new Date();
    const currentDay = now.toLocaleString('en-US', { weekday: 'long' });
    const targetHour = (now.getHours() + 1) % 24;
    const targetHourStr = targetHour.toString().padStart(2, '0');

    const usersSnap = await db.collection('users').get();

    const tasks: Promise<any>[] = [];
    const pass = gmailAppPassword.value();

    for (const docSnap of usersSnap.docs) {
      const user = docSnap.data();
      if (!user.notificationsEnabled && !user.emailRemindersEnabled) continue;

      const schedule: { day: string; startTime: string }[] = user.congregationSchedule || [];
      const todayService = schedule.find(s =>
        s.day === currentDay && s.startTime.startsWith(targetHourStr)
      );
      if (!todayService) continue;

      if (user.emailRemindersEnabled && user.email) {
        tasks.push(sendEmail(pass, user.email,
          '⏰ Service Reminder: 1 Hour to Go!',
          wrapEmailHtml('Service Reminder', `<p style="font-size: 16px; line-height: 1.6;">Hi <strong>${user.name}</strong>,</p><p style="font-size: 16px; line-height: 1.6;">Your field service starts at <strong style="color: #7c3aed;">${todayService.startTime}</strong> today. Have a great day in the ministry!</p>`)
        ));
      }
      if (user.notificationsEnabled && user.fcmToken) {
        tasks.push(admin.messaging().send({
          notification: { title: '⏰ Service Reminder', body: `Field service starts in 1 hour at ${todayService.startTime}.` },
          token: user.fcmToken
        }).catch(e => console.error('FCM error:', e)));
      }
    }

    await Promise.all(tasks);
  }
);

/**
 * Triggered: When a month is finalized, email the overseer a full report.
 */
export const onMonthFinalized = onDocumentCreated(
  { document: 'sent_reports/{monthId}', secrets: [gmailAppPassword] },
  async (event) => {
    const data = event.data?.data();
    if (!data || !data.overseerEmail) return;

    const { month, totals, overseerEmail, userId } = data;
    const userDoc = await db.collection('users').doc(userId).get();
    const userData = userDoc.data();
    const userName = userData?.name || 'A Publisher';
    const overseerName = userData?.overseerName || 'Brother/Sister';
    const userEmail = userData?.email || '';
    const userRole = userData?.role || 'baptised';

    const pass = gmailAppPassword.value();
    const monthLabel = new Date(month + '-02').toLocaleString('en-US', { month: 'long', year: 'numeric' });

    const sharedInMinistry = totals.attendance ? 'Yes' : 'No';
    let tableRows = `<tr><td style="color: #374151; border: 1px solid #e5e7eb;">Shared in Ministry</td><td style="color: #111827; border: 1px solid #e5e7eb;"><strong>${sharedInMinistry}</strong></td></tr>`;

    if (userRole !== 'baptised') {
      tableRows += `<tr><td style="color: #374151; border: 1px solid #e5e7eb;">Hours</td><td style="color: #111827; border: 1px solid #e5e7eb;"><strong>${totals.hours}</strong></td></tr>`;
    }

    tableRows += `
      <tr><td style="color: #374151; border: 1px solid #e5e7eb;">Return Visits</td><td style="color: #111827; border: 1px solid #e5e7eb;"><strong>${totals.returnVisits}</strong></td></tr>
      <tr><td style="color: #374151; border: 1px solid #e5e7eb;">Bible Studies</td><td style="color: #111827; border: 1px solid #e5e7eb;"><strong>${totals.bibleStudies}</strong></td></tr>
    `;

    if (userRole !== 'baptised') {
      tableRows += `<tr><td style="color: #374151; border: 1px solid #e5e7eb;">Publications</td><td style="color: #111827; border: 1px solid #e5e7eb;"><strong>${totals.publications}</strong></td></tr>`;
    }

    const reportHtml = wrapEmailHtml('Monthly Report Submitted', `
      <h2 style="color:#4f46e5; margin-top: 0;">Field Service Report — ${monthLabel}</h2>
      <p style="font-size: 16px; line-height: 1.6;">Dear <strong>${overseerName}</strong>,</p>
      <p style="font-size: 16px; line-height: 1.6;">Please find below the field service report for <strong>${userName}</strong> for <strong>${monthLabel}</strong>.</p>
      <table border="1" cellpadding="12" cellspacing="0" style="border-collapse:collapse; width:100%; border: 1px solid #e5e7eb; margin-top: 24px;">
        <tr style="background:#f9fafb; text-align: left;"><th style="color: #4b5563;">Activity</th><th style="color: #4b5563;">Total</th></tr>
        ${tableRows}
      </table>
      <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
        <p style="font-size: 14px; color: #6b7280; margin: 0;">
          <strong>P.S.</strong> Did you know you can also use MyReport to track your own ministry and manage your Bible students? 
          <a href="#" style="color: #7c3aed; text-decoration: underline;">Join MyReport today!</a>
        </p>
      </div>
    `);

    const tasks: Promise<any>[] = [];

    // Email the overseer
    if (overseerEmail) {
      tasks.push(sendEmail(pass, overseerEmail,
        `Field Service Report — ${userName} — ${monthLabel}`,
        reportHtml
      ));
    }

    // Confirm to the publisher
    if (userEmail) {
      tasks.push(sendEmail(pass, userEmail,
        `✅ Your ${monthLabel} Report Has Been Submitted`,
        wrapEmailHtml('Report Finalized', `<p style="font-size: 16px; line-height: 1.6;">Hi <strong>${userName}</strong>,</p><p style="font-size: 16px; line-height: 1.6;">Your field service report for <strong>${monthLabel}</strong> has been successfully sent to your group overseer (<a href="mailto:${overseerEmail}" style="color: #7c3aed; text-decoration: none;">${overseerEmail}</a>).</p>`)
      ));
    }

    await Promise.all(tasks);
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
 * Triggered: Send confirmation when user enables notifications.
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

    // Email Reminders
    if (!before.emailRemindersEnabled && after.emailRemindersEnabled) {
      if (email) {
        tasks.push(sendEmail(pass, email,
          '✅ Email Reminders Activated!',
          wrapEmailHtml('Settings Updated', `<p style="font-size: 16px; line-height: 1.6;">Hi <strong>${after.name || 'Publisher'}</strong>,</p><p style="font-size: 16px; line-height: 1.6;">You have successfully enabled email reminders for field service. You will receive an email 1 hour before your scheduled service time.</p>`)
        ));
      }
    }

    if (tasks.length > 0) {
      await Promise.all(tasks);
    }
  }
);
