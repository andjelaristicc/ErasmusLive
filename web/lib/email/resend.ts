import "server-only";
import { Resend } from "resend";

export async function sendInviteEmail(params: {
  to: string;
  orgName: string;
  inviteToken: string;
}) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const url = `${process.env.NEXT_PUBLIC_APP_URL}/join?token=${params.inviteToken}`;

  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL!,
    to: params.to,
    subject: `You've been invited to join ${params.orgName} on ErasmusLive`,
    html: `
      <p>You've been invited to join <strong>${params.orgName}</strong> on ErasmusLive.</p>
      <p><a href="${url}">Accept the invite</a></p>
      <p>If you don't have an account yet, you'll be asked to sign up with this same email address first.</p>
    `,
  });
}

export async function sendApplicationReceivedEmail(params: { to: string; statusToken: string }) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const url = `${process.env.NEXT_PUBLIC_APP_URL}/apply/status/${params.statusToken}`;

  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL!,
    to: params.to,
    subject: "Your application has been received",
    html: `
      <p>Thanks for applying — your application has been received and is under review.</p>
      <p>You can check its status any time here: <a href="${url}">${url}</a></p>
      <p>Keep this link private — anyone with it can see your application status.</p>
    `,
  });
}

export async function sendGuardianConsentEmail(params: {
  to: string;
  applicantName: string;
  confirmToken: string;
}) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const url = `${process.env.NEXT_PUBLIC_APP_URL}/apply/guardian-confirm/${params.confirmToken}`;

  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL!,
    to: params.to,
    subject: `Confirm consent for ${params.applicantName}'s application`,
    html: `
      <p><strong>${params.applicantName}</strong> has submitted an application for an Erasmus+ exchange and listed you as their parent/guardian.</p>
      <p>Because the applicant is under the programme's age threshold, their application needs your confirmation before it can be reviewed.</p>
      <p><a href="${url}">Review and confirm consent</a></p>
      <p>If you didn't expect this email, you can ignore it — the application will simply stay unconfirmed.</p>
    `,
  });
}

export async function sendApplicationDecisionEmail(params: {
  to: string;
  applicantName: string;
  decision: "accepted" | "rejected";
}) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const subject =
    params.decision === "accepted" ? "Your application has been accepted" : "Update on your application";
  const body =
    params.decision === "accepted"
      ? `<p>Good news, ${params.applicantName} — your application has been accepted. The organizing team will follow up with next steps.</p>`
      : `<p>Hi ${params.applicantName}, thank you for applying. Unfortunately your application was not accepted this time.</p>`;

  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL!,
    to: params.to,
    subject,
    html: body,
  });
}
