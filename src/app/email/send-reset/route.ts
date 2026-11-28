import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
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

    if (parsedUrl.protocol !== "https:" || parsedUrl.hostname !== "logisticasbillmobile.vercel.app") {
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

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to,
      subject: "Logísticas Bill — redefinição de senha",
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#111">
          <h2 style="margin:0 0 12px">Redefinição de senha</h2>
          <p>Olá, <strong>${safeName}</strong>.</p>
          <p>Recebemos uma solicitação para redefinir a senha do usuário <strong>${safeUsername}</strong> no sistema Logísticas Bill.</p>
          <p>O link abaixo é válido por <strong>30 minutos</strong>:</p>
          <p style="margin:24px 0">
            <a href="${safeUrl}" style="background:#0f172a;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">
              Redefinir senha
            </a>
          </p>
          <p style="font-size:13px;color:#555">Se você não solicitou esta alteração, ignore este e-mail. Nenhuma alteração será feita.</p>
          <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0" />
          <p style="font-size:12px;color:#888">Logísticas Bill · naoresposta.logisticasbill@gmail.com</p>
        </div>
      `,
      text: `Olá ${name},

Use este link para redefinir a senha do usuário ${username} (válido por 30 minutos):
${resetUrl}

Se não foi você, ignore este e-mail.`,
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
