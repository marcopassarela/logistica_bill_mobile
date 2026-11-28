import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import nodemailer from "nodemailer";

export const runtime = "nodejs";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[char];
  });
}

function isAuthorized(request: NextRequest) {
  const expected = process.env.INTERNAL_EMAIL_SECRET;
  const received = request.headers.get("x-internal-email-secret") || "";

  if (!expected || !received) return false;

  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);

  return (
    expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json();

    const to = typeof body.to === "string" ? body.to.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const username =
      typeof body.username === "string" ? body.username.trim() : "";
    const resetUrl =
      typeof body.resetUrl === "string" ? body.resetUrl.trim() : "";

    if (
      !to ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) ||
      to.length > 254 ||
      !name ||
      name.length > 150 ||
      !username ||
      username.length > 100 ||
      !resetUrl ||
      resetUrl.length > 2048
    ) {
      return NextResponse.json(
        { error: "Dados inválidos." },
        { status: 400 },
      );
    }

    const parsedUrl = new URL(resetUrl);

    if (
      parsedUrl.protocol !== "https:" ||
      parsedUrl.hostname !== "logisticasbillmobile.vercel.app"
    ) {
      return NextResponse.json(
        { error: "Endereço de redefinição inválido." },
        { status: 400 },
      );
    }

    const host = process.env.SMTP_HOST || "smtp.gmail.com";
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER || "";
    const pass = process.env.SMTP_PASSWORD || "";
    const from =
      process.env.SMTP_FROM || `"Logísticas Bill" <${user}>`;

    if (!user || !pass || !Number.isInteger(port) || port <= 0) {
      console.error("Configuração SMTP incompleta na Vercel.");
      return NextResponse.json(
        { error: "Serviço de e-mail indisponível." },
        { status: 500 },
      );
    }

    const safeName = escapeHtml(name);
    const safeUsername = escapeHtml(username);
    const safeUrl = escapeHtml(resetUrl);

    // Logo incorporada ao e-mail, sem depender de imagens externas.
    const logo = await readFile(join(process.cwd(), "public", "logo.png"));

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to,
      subject: "Logísticas Bill | Redefinição de senha",
      attachments: [
        {
          filename: "logo.png",
          content: logo,
          cid: "logisticas-bill-logo",
          contentDisposition: "inline",
        },
      ],
      html: `
        <!DOCTYPE html>
        <html lang="pt-BR">
          <head>
            <meta charset="UTF-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            <title>Redefinição de senha - Logísticas Bill</title>
          </head>
          <body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
            <div style="display:none;font-size:1px;color:#f1f5f9;max-height:0;overflow:hidden;">
              Recebemos uma solicitação para redefinir sua senha no Logísticas Bill.
            </div>

            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f1f5f9;padding:36px 12px;">
              <tr>
                <td align="center">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;">
                    <tr>
                      <td align="center" style="background:#0f172a;padding:30px 24px;">
                        <img
                          src="cid:logisticas-bill-logo"
                          alt="Logísticas Bill"
                          width="170"
                          style="display:block;width:170px;max-width:100%;height:auto;border:0;"
                        />
                      </td>
                    </tr>

                    <tr>
                      <td style="padding:36px 32px 20px;">
                        <p style="margin:0 0 10px;color:#64748b;font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">
                          Segurança da conta
                        </p>

                        <h1 style="margin:0 0 20px;color:#0f172a;font-size:25px;line-height:1.3;">
                          Redefinição de senha
                        </h1>

                        <p style="margin:0 0 16px;font-size:15px;line-height:1.7;">
                          Olá, <strong>${safeName}</strong>.
                        </p>

                        <p style="margin:0 0 16px;color:#475569;font-size:15px;line-height:1.7;">
                          Recebemos uma solicitação para redefinir a senha da sua conta no Logísticas Bill.
                        </p>

                        <p style="margin:0 0 8px;color:#475569;font-size:14px;">
                          Usuário: <strong style="color:#0f172a;">${safeUsername}</strong>
                        </p>

                        <p style="margin:0 0 26px;color:#475569;font-size:14px;line-height:1.6;">
                          Para continuar, clique no botão abaixo:
                        </p>

                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto 26px;">
                          <tr>
                            <td align="center" bgcolor="#2563eb" style="border-radius:8px;">
                              <a
                                href="${safeUrl}"
                                target="_blank"
                                style="display:inline-block;padding:15px 30px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;border-radius:8px;"
                              >
                                Redefinir minha senha
                              </a>
                            </td>
                          </tr>
                        </table>

                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#eff6ff;border-left:4px solid #2563eb;border-radius:6px;">
                          <tr>
                            <td style="padding:15px 17px;">
                              <p style="margin:0 0 5px;color:#1e40af;font-size:14px;font-weight:bold;">
                                Atenção: link temporário
                              </p>
                              <p style="margin:0;color:#334155;font-size:13px;line-height:1.6;">
                                Este link é válido por <strong>30 minutos</strong>. Após esse período, será necessário solicitar uma nova redefinição.
                              </p>
                            </td>
                          </tr>
                        </table>

                        <p style="margin:26px 0 0;color:#64748b;font-size:13px;line-height:1.7;">
                          Se você não solicitou a redefinição de senha, ignore esta mensagem. Sua senha permanecerá inalterada.
                        </p>
                      </td>
                    </tr>

                    <tr>
                      <td style="padding:22px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
                        <p style="margin:0 0 6px;color:#334155;font-size:13px;font-weight:bold;">
                          Logísticas Bill
                        </p>
                        <p style="margin:0;color:#94a3b8;font-size:11px;line-height:1.6;">
                          Mensagem automática. Este endereço não recebe respostas.
                        </p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </body>
        </html>
      `,
      text: `Olá ${name},

Recebemos uma solicitação para redefinir a senha da sua conta no Logísticas Bill.

Usuário: ${username}

Acesse o link abaixo para redefinir sua senha:
${resetUrl}

Este link é válido por 30 minutos.

Se você não solicitou esta alteração, ignore esta mensagem. Sua senha permanecerá inalterada.

Logísticas Bill
Mensagem automática. Este endereço não recebe respostas.`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(
      "Falha na função de envio de e-mail:",
      error instanceof Error ? error.message : "Erro desconhecido",
    );

    return NextResponse.json(
      { error: "Não foi possível enviar o e-mail." },
      { status: 502 },
    );
  }
}