import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const list = await prisma.caminhao.findMany({
      orderBy: { placa: "asc" },
      select: {
        id: true,
        placa: true,
        marca: true,
        modelo: true,
        ano: true,
        capacidadeKg: true,
        tipo: true,
        status: true,
        quilometragem: true,
      },
    });

    return NextResponse.json(list);
  } catch (error) {
    console.error("Erro ao listar caminhões para agendamentos:", error);
    return NextResponse.json(
      { error: "Não foi possível listar os caminhões." },
      { status: 500 }
    );
  }
}