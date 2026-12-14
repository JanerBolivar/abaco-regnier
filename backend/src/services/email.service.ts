import fs from 'fs';
import path from 'path';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';

export function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export interface SendInvitationEmailInput {
  to: string;
  expertName: string;
  roundTitle: string;
  roundObjective?: string | null;
  endDate: Date;
  evaluationUrl: string;
}

export async function sendInvitationEmail(
  input: SendInvitationEmailInput,
): Promise<{ simulated: boolean }> {
  const formattedEndDate = input.endDate.toLocaleDateString('es-CO', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  if (!isSmtpConfigured()) {
    console.log('------------------------------------------------------------');
    console.log('[MODO DESARROLLO - CORREO SIMULADO] Prisma by GEMA');
    console.log(`Para: ${input.expertName} <${input.to}>`);
    console.log(`Ronda: ${input.roundTitle} (cierre: ${formattedEndDate})`);
    console.log(`Enlace único: ${input.evaluationUrl}`);
    console.log('------------------------------------------------------------');
    return { simulated: true };
  }

  const logoPath = path.resolve(process.cwd(), 'assets', 'prisma-logo-horizontal.png');
  const hasLogo = fs.existsSync(logoPath);

  const mailTransporter = getTransporter();
  await mailTransporter.sendMail({
    from: env.SMTP_FROM,
    to: input.to,
    subject: `Invitación a evaluación prospectiva: ${input.roundTitle} — Prisma by GEMA`,
    text: `Estimado/a ${input.expertName},\n\nHa sido invitado/a a participar como experto/a en la ronda de evaluación prospectiva "${input.roundTitle}" en Prisma by GEMA.\nFecha límite de participación: ${formattedEndDate}.\n\nIngrese al instrumento en el siguiente enlace personal:\n${input.evaluationUrl}\n`,
    attachments: hasLogo
      ? [
          {
            filename: 'prisma-logo-horizontal.png',
            path: logoPath,
            cid: 'prisma-logo-horizontal',
          },
        ]
      : [],
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
        ${
          hasLogo
            ? `<div style="margin-bottom: 20px;"><img src="cid:prisma-logo-horizontal" alt="Prisma by GEMA" style="max-height: 54px; width: auto;" /></div>`
            : `<h2 style="color: #059669;">Prisma by GEMA — Ábaco de Régnier</h2>`
        }
        <p>Estimado/a <strong>${input.expertName}</strong>,</p>
        <p>Ha sido invitado/a a participar como experto/a en la ronda de evaluación prospectiva <strong>${input.roundTitle}</strong>.</p>
        ${input.roundObjective ? `<p><strong>Objetivo:</strong> ${input.roundObjective}</p>` : ''}
        <p>Fecha límite de participación: <strong>${formattedEndDate}</strong>.</p>
        <p style="margin: 24px 0;">
          <a href="${input.evaluationUrl}" style="background-color: #059669; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">
            Ingresar al instrumento de evaluación
          </a>
        </p>
        <p style="font-size: 12px; color: #64748b;">
          Este enlace es personal e intransferible. Si el botón no funciona, copie y pegue la siguiente URL en su navegador:<br />
          ${input.evaluationUrl}
        </p>
      </div>
    `,
  });

  return { simulated: false };
}
