import nodemailer from "nodemailer";

let transporter;
let smtpConfigurationWarningLogged = false;

export function isEmailConfigured() {
  return Boolean(
    process.env.SMTP_HOST
      && process.env.SMTP_FROM
      && process.env.SMTP_USER
      && process.env.SMTP_PASSWORD,
  );
}

function getTransporter() {
  if (!isEmailConfigured()) {
    throw new Error("Email delivery is not configured. Set SMTP_HOST, SMTP_FROM, SMTP_USER, and SMTP_PASSWORD.");
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    });
  }
  return transporter;
}

export async function sendEmail({ to, subject, text }) {
  if (!to) throw new Error("An email recipient is required.");
  await getTransporter().sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject,
    text,
  });
}

export async function sendNotificationEmails(database, recipientQuery, queryValues, notification) {
  if (!isEmailConfigured()) {
    if (!smtpConfigurationWarningLogged) {
      console.warn("Email notifications are disabled until SMTP is configured.");
      smtpConfigurationWarningLogged = true;
    }
    return;
  }
  try {
    const { rows } = await database.query(recipientQuery, queryValues);
    const recipients = [...new Set(rows.map(({ email }) => email).filter(Boolean))];
    if (!recipients.length) return;
    await Promise.all(recipients.map((to) => sendEmail({
      to,
      subject: `Fitness Zone: ${notification.title}`,
      text: `${notification.body}\n\nSign in to the Fitness Zone app for details.`,
    })));
  } catch (error) {
    console.error("Could not send notification email:", error.message);
  }
}
