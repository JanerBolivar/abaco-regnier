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
    description:
      'Factores relacionados con la sostenibilidad ecológica, normatividad ambiental y adaptación al cambio climático.',
    trends: [
      { name: 'Adaptaciones ambientales', shortName: 'AdapAmb' },
      { name: 'Parámetros de evaluación', shortName: 'ParaEva' },
      { name: 'Política pública', shortName: 'Polpu' },
      { name: 'Retos en la sostenibilidad', shortName: 'RetSos' },
    ],
  },
  {
    name: 'Bienestar Animal',
    description:
      'Condiciones de salud, nutrición, reproducción y cuidado preventivo que garantizan el bienestar del hato.',
    trends: [
      { name: 'Eficiencia reproductiva', shortName: 'EfiRep' },
      { name: 'Cuidados preventivos', shortName: 'CuiPre' },
      { name: 'Plan de Nutrición animal', shortName: 'PlaNut' },
      { name: 'Plan de sanidad animal', shortName: 'PlaSan' },
    ],
  },
  {
    name: 'Cadena de Valor',
    description:
      'Articulación productiva, desempeño comercial, eficiencia operativa e instrumentos de control en la cadena.',
    trends: [
      { name: 'Desempeño en el mercado', shortName: 'DesMer' },
      { name: 'Rendimiento operativo', shortName: 'RenOpe' },
      { name: 'Encadenamiento productivo', shortName: 'EncPro' },
      { name: 'Instrumentos de control', shortName: 'InsCon' },
    ],
  },
  {
    name: 'Estrategia',
    description:
      'Capacidad de planeación, formulación estratégica, estabilidad del talento humano y asesoría especializada.',
    trends: [
      { name: 'Estabilidad laboral', shortName: 'EstLab' },
      { name: 'Formulación de estrategias', shortName: 'ForEst' },
      { name: 'Control de la producción', shortName: 'ConPro' },
      { name: 'Asesoramiento profesional', shortName: 'AsePro' },
    ],
  },
  {
    name: 'Modelos competitivos',
    description:
      'Sistemas de producción pecuaria, innovación tecnológica y orientación hacia mercados nacionales y de exportación.',
    trends: [
      { name: 'Lechería', shortName: 'Leche' },
      { name: 'Doble propósito', shortName: 'DobPro' },
      { name: 'Ceba', shortName: 'Ceba' },
      { name: 'Cría', shortName: 'Cria' },
      { name: 'Ganadería inteligente', shortName: 'GanInt' },
      { name: 'Exportaciones', shortName: 'Export' },
    ],
  },
  {
    name: 'Empresarización',
    description:
      'Formalización, registro sistemático de información, acceso a financiación y visión de mediano y largo plazo.',
    trends: [
      { name: 'Sistematización de la información (Registro)', shortName: 'SisInf' },
      { name: 'Formalización empresarial', shortName: 'ForEmp' },
      { name: 'Fuentes de financiación', shortName: 'FueFin' },
      { name: 'Direccionamiento mediano y largo plazo', shortName: 'DirMLP' },
    ],
  },
  {
    name: 'Competitividad',
    description:
      'Infraestructura, certificaciones sanitarias, calidad de subproductos, gestión tributaria y mejoramiento genético.',
    trends: [
      { name: 'Perfil técnico', shortName: 'PerTec' },
      { name: 'Vías acceso', shortName: 'ViaAcc' },
      { name: 'Certificaciones buenas prácticas de ordeño y ICA', shortName: 'CertICA' },
      { name: 'Calidad de subproductos Carne y leche', shortName: 'CalSub' },
      { name: 'Diagnostico empresarial', shortName: 'DiaEmp' },
      { name: 'Impuestos', shortName: 'Impues' },
      { name: 'Medidores de desempeño', shortName: 'MedDes' },
      { name: 'Mejoramiento genético', shortName: 'MejGen' },
    ],
  },
  {
    name: 'Territorial-contexto',
    description:
      'Dinámicas socioeconómicas regionales, orden público y programas gubernamentales que inciden en el territorio.',
    trends: [
      { name: 'Conflicto armado', shortName: 'ConArm' },
      { name: 'Economía regional', shortName: 'EcoReg' },
      { name: 'Programas gubernamentales del sector', shortName: 'ProGob' },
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
        description: macroData.description ?? null,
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
