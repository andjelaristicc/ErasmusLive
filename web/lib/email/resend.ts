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
