import { env } from '../config/env.js';
import { logger } from './logger.js';

export type Email = { to: string; subject: string; text: string; html: string };

// without a brevo key (locally and in tests) emails are logged and kept here instead of sent,
// so links can still be clicked and tests can read them
const outbox: (Email & { sentAt: Date })[] = [];
const OUTBOX_SIZE = 50;

export function recentEmails(to?: string) {
  return outbox.filter((email) => !to || email.to === to.toLowerCase()).reverse();
}

export async function sendEmail(email: Email) {
  if (!env.BREVO_API_KEY || !env.EMAIL_FROM) {
    outbox.push({ ...email, to: email.to.toLowerCase(), sentAt: new Date() });
    if (outbox.length > OUTBOX_SIZE) outbox.shift();
    logger.info({ to: email.to, subject: email.subject, text: email.text }, 'email (not sent)');
    return;
  }

  // https://developers.brevo.com/reference/sendtransacemail
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': env.BREVO_API_KEY,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { email: env.EMAIL_FROM, name: env.EMAIL_FROM_NAME },
      to: [{ email: email.to }],
      subject: email.subject,
      textContent: email.text,
      htmlContent: email.html,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(`Brevo responded ${res.status}: ${await res.text()}`);
  }
}

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

// a plain, single-button email that reads fine in every mail app
export function linkEmail(to: string, subject: string, intro: string, button: string, url: string) {
  return {
    to,
    subject,
    text: `${intro}\n\n${button}: ${url}\n\nIf you didn't ask for this, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1c2420;max-width:480px">
<p>${escape(intro)}</p>
<p><a href="${escape(url)}" style="display:inline-block;background:#2f6b3a;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none">${escape(button)}</a></p>
<p style="color:#5d6a62;font-size:13px">Or open this link: ${escape(url)}<br>If you didn't ask for this, you can ignore this email.</p>
</div>`,
  };
}
