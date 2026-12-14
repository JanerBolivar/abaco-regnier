import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { AuthProvider, PrismaClient, Role, UserStatus } from '@prisma/client';

dotenv.config();

const prisma = new PrismaClient();

interface SeedTrend {
  name: string;
  shortName?: string;
}

interface SeedMacroTrend {
  name: string;
  description?: string;
  trends: SeedTrend[];
}

const MACRO_TRENDS_SEED: SeedMacroTrend[] = [
  {
    name: 'Fundamentos Ambientales',
    trends: [
      { name: 'Adaptaciones ambientales', shortName: 'AdapAmb' },
      { name: 'Parámetros de evaluación', shortName: 'ParaEva' },
      { name: 'Política pública', shortName: 'Polpu' },
      { name: 'Retos en la sostenibilidad' },
    ],
  },
  {
    name: 'Bienestar Animal',
    trends: [
      { name: 'Eficiencia reproductiva' },
      { name: 'Cuidados preventivos' },
      { name: 'Plan de Nutrición animal' },
      { name: 'Plan de sanidad animal' },
    ],
  },
  {
    name: 'Cadena de Valor',
    trends: [
      { name: 'Desempeño en el mercado' },
      { name: 'Rendimiento operativo' },
      { name: 'Encadenamiento productivo' },
      { name: 'Instrumentos de control' },
    ],
  },
  {
    name: 'Estrategia',
    trends: [
      { name: 'Estabilidad laboral' },
      { name: 'Formulación de estrategias' },
      { name: 'Control de la producción' },
      { name: 'Asesoramiento profesional' },
    ],
  },
  {
    name: 'Modelos competitivos',
    trends: [
      { name: 'Lechería' },
      { name: 'Doble propósito' },
      { name: 'Ceba' },
      { name: 'Cría' },
      { name: 'Ganadería inteligente' },
      { name: 'Exportaciones' },
    ],
  },
  {
    name: 'Empresarización',
    trends: [
      { name: 'Sistematización de la información (Registro)' },
      { name: 'Formalización empresarial' },
      { name: 'Fuentes de financiación' },
      { name: 'Direccionamiento mediano y largo plazo' },
    ],
  },
  {
    name: 'Competitividad',
    trends: [
      { name: 'Perfil técnico' },
      { name: 'Vías acceso' },
      { name: 'Certificaciones buenas prácticas de ordeño y ICA' },
      { name: 'Calidad de subproductos Carne y leche' },
      { name: 'Diagnostico empresarial' },
      { name: 'Impuestos' },
      { name: 'Medidores de desempeño' },
      { name: 'Mejoramiento genético' },
    ],
  },
  {
    name: 'Territorial-contexto',
    trends: [
      { name: 'Conflicto armado' },
      { name: 'Economía regional' },
      { name: 'Programas gubernamentales del sector' },
    ],
  },
];

async function seedAdminUser() {
  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@gema.local').trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || 'Admin123!ChangeMe';
  const fullName = process.env.SEED_ADMIN_NAME || 'Administrador Prisma by GEMA';

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.upsert({
    where: { email },
    update: {
      fullName,
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
    },
    create: {
      fullName,
      email,
      passwordHash,
      authProvider: AuthProvider.LOCAL,
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
    },
  });

  console.log(`Admin seed asegurado: ${email}`);
}

async function seedCatalog() {
  let totalTrends = 0;

  for (let macroIndex = 0; macroIndex < MACRO_TRENDS_SEED.length; macroIndex++) {
    const macroData = MACRO_TRENDS_SEED[macroIndex];

    const macroTrend = await prisma.macroTrend.upsert({
      where: { name: macroData.name },
      update: {
        order: macroIndex + 1,
        isActive: true,
      },
      create: {
        name: macroData.name,
        description: macroData.description ?? null,
        order: macroIndex + 1,
        isActive: true,
      },
    });

    for (let trendIndex = 0; trendIndex < macroData.trends.length; trendIndex++) {
      const trendData = macroData.trends[trendIndex];

      await prisma.trend.upsert({
        where: {
          macroTrendId_name: {
            macroTrendId: macroTrend.id,
            name: trendData.name,
          },
        },
        update: {
          shortName: trendData.shortName ?? null,
          order: trendIndex + 1,
          isActive: true,
        },
        create: {
          macroTrendId: macroTrend.id,
          name: trendData.name,
          shortName: trendData.shortName ?? null,
          order: trendIndex + 1,
          isActive: true,
        },
      });
      totalTrends += 1;
    }
  }

  console.log(
    `Catálogo seed asegurado: ${MACRO_TRENDS_SEED.length} macrotendencias y ${totalTrends} tendencias.`,
  );
}

async function main() {
  await seedAdminUser();
  await seedCatalog();
}

main()
  .catch((error) => {
    console.error('Error ejecutando seed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
