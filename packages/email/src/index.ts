import nodemailer from "nodemailer";
import { loadSharedEnv } from "@phobos/config";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

function getTransporter() {
  if (transporter) return transporter;
  const env = loadSharedEnv();
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth:
      env.SMTP_USER && env.SMTP_PASSWORD
        ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD }
        : undefined,
  });
  return transporter;
}

export async function sendEmail(message: EmailMessage): Promise<void> {
  const env = loadSharedEnv();
  try {
    await getTransporter().sendMail({
      from: env.SMTP_FROM,
      to: message.to,
      subject: message.subject,
      html: message.html,
    });
  } catch (error) {
    // Development fallback: keep the invite link visible even without Mailpit.
    console.warn("[email] SMTP delivery failed; message follows");
    console.warn(`To: ${message.to}\nSubject: ${message.subject}\n${message.html}`);
    console.warn(error instanceof Error ? error.message : error);
  }
}

export function inviteEmail(input: {
  workspaceName: string;
  inviterName: string;
  inviteUrl: string;
  role: string;
  locale?: "fr" | "en";
}) {
  const fr = input.locale !== "en";
  const roleLabels: Record<string, string> = fr
    ? { admin: "administrateur", contributor: "contributeur", viewer: "lecteur" }
    : { admin: "admin", contributor: "contributor", viewer: "viewer" };
  const role = roleLabels[input.role] ?? input.role;
  if (fr) {
    return {
      subject: `${input.inviterName} vous invite dans ${input.workspaceName}`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;color:#14202b">
          <h1 style="font-size:24px;margin:0 0 12px">Rejoignez ${input.workspaceName}</h1>
          <p style="color:#667085;line-height:1.6">${input.inviterName} vous invite à rejoindre la photothèque en tant que <strong>${role}</strong>.</p>
          <p style="margin:28px 0"><a href="${input.inviteUrl}" style="background:#f4512c;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">Accepter l'invitation</a></p>
          <p style="color:#98a2b3;font-size:12px;line-height:1.5">Ce lien expire dans 7 jours. Si vous n'attendiez pas cette invitation, ignorez cet e-mail.</p>
        </div>`,
    };
  }
  return {
    subject: `${input.inviterName} invited you to ${input.workspaceName}`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;color:#14202b">
        <h1 style="font-size:24px;margin:0 0 12px">Join ${input.workspaceName}</h1>
        <p style="color:#667085;line-height:1.6">${input.inviterName} invited you to join the media library as <strong>${role}</strong>.</p>
        <p style="margin:28px 0"><a href="${input.inviteUrl}" style="background:#f4512c;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">Accept invitation</a></p>
        <p style="color:#98a2b3;font-size:12px;line-height:1.5">This link expires in 7 days. If you were not expecting it, ignore this email.</p>
      </div>`,
  };
}
