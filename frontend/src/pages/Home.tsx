import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Code2,
  Cpu,
  Database,
  Globe,
  Layers,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface FlowStep {
  number: string;
  tag: string;
  title: string;
  description: string;
}

const PLATFORM_FLOW_STEPS: FlowStep[] = [
  {
    number: '01',
    tag: 'Paso 1 · Catálogo',
    title: 'Definición de Macrotendencias y Tendencias',
    description:
      'Configuración del catálogo base editable de factores y microtemas del sector a estudiar.',
  },
  {
    number: '02',
    tag: 'Paso 2 · Ronda',
    title: 'Creación de la Ronda de Evaluación',
    description:
      'Apertura de un corte temporal (fechas de inicio y cierre) con posibilidad de personalizar el instrumento sin alterar la plantilla base.',
  },
  {
    number: '03',
    tag: 'Paso 3 · Expertos',
    title: 'Convocatoria por Sectores y Enlaces Únicos',
    description:
      'Registro de expertos en los 5 sectores y envío de enlaces personalizados sin requerir registro ni contraseñas.',
  },
  {
    number: '04',
    tag: 'Paso 4 · Instrumento',
    title: 'Diligenciamiento en Tiempo Real',
    description:
      'Cada experto califica probabilidad (Ábaco), importancia y gobernabilidad con guardado de progreso y validación completa antes del envío.',
  },
  {
    number: '05',
    tag: 'Paso 5 · Analítica',
    title: 'Matrices, Mapas de Calor e Histórico',
    description:
      'Visualización inmediata de matrices (Bruta, Seleccionada, Mixta), dispersión Importancia vs. Gobernabilidad y evolución longitudinal entre rondas.',
  },
];

const ABACO_SCALE = [
  { code: 'MP', label: 'Muy Probable', bg: '#15803d', text: '#ffffff' },
  { code: 'P', label: 'Probable', bg: '#4ade80', text: '#0f172a' },
  { code: 'D', label: 'Duda', bg: '#facc15', text: '#0f172a' },
  { code: 'IP', label: 'Improbable', bg: '#fb7185', text: '#0f172a' },
  { code: 'MIP', label: 'Muy Improbable', bg: '#dc2626', text: '#ffffff' },
  { code: 'SR', label: 'Sin Respuesta', bg: '#e5e7eb', text: '#334155' },
];

const SECTORS = [
  { name: 'Poder', desc: 'Instituciones públicas, gremios y tomadores de decisión.' },
  { name: 'Comunidad', desc: 'Organizaciones sociales, líderes y ciudadanía.' },
  { name: 'Saber', desc: 'Academia, investigadores y centros de conocimiento.' },
  { name: 'Productivo', desc: 'Empresas, productores y cadenas de valor.' },
  { name: 'Ambiental', desc: 'Entidades y actores de sostenibilidad territorial.' },
];

export function Home() {
  const { user } = useAuth();
  const [activeStep, setActiveStep] = useState(0);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [uniamazoniaLogoError, setUniamazoniaLogoError] = useState(false);
  const [gemaLogoError, setGemaLogoError] = useState(false);

  useEffect(() => {
    let rafId: number | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const idx = Number(entry.target.getAttribute('data-step-index'));
              if (!Number.isNaN(idx)) {
                setActiveStep(idx);
              }
            }
          }
        });
      },
      { rootMargin: '-35% 0px -45% 0px', threshold: 0.1 },
    );

    for (const el of stepRefs.current) {
      if (el) observer.observe(el);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  const scrollToStep = (index: number) => {
    setActiveStep(index);
    stepRefs.current[index]?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900">
      {/* 1. Navbar Superior */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt="Prisma by GEMA"
              className="h-9 w-9 rounded-lg object-contain"
            />
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900 sm:text-base">
                Prisma by GEMA
              </span>
              <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 sm:inline-block">
                UNIAMAZONIA • GEMA
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-slate-600 lg:flex">
            <a href="#proposito" className="hover:text-emerald-700 transition-colors">
              Propósito
            </a>
            <a href="#alianza" className="hover:text-emerald-700 transition-colors">
              Respaldo
            </a>
            <a href="#metodologia" className="hover:text-emerald-700 transition-colors">
              Metodología
            </a>
            <a href="#flujo" className="hover:text-emerald-700 transition-colors">
              Cómo Funciona
            </a>
            <a href="#tecnologia" className="hover:text-emerald-700 transition-colors">
              Tecnología
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Link
                  to="/catalog"
                  className="hidden rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
                >
                  Catálogo
                </Link>
                <Link
                  to="/rounds"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                >
                  Ir a Rondas
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                Iniciar Sesión
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* 2. Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Prisma by GEMA:
            <span className="mt-2 block text-xl font-semibold text-emerald-700 sm:text-2xl">
              Prospectiva estratégica y análisis de macrotendencias en el aula
            </span>
          </h1>

          <p className="mt-5 text-base leading-relaxed text-slate-600">
            Plataforma web moderna basada en el método del{' '}
            <strong>Ábaco de Régnier</strong> para diseñar instrumentos de
            macrotendencias, consultar paneles de expertos en cinco sectores clave y
            analizar consensos e indicadores de evolución temporal en clase.
          </p>

          <div className="mt-6 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-5 py-3.5 text-xs leading-relaxed text-emerald-900 sm:text-sm">
            Herramienta académica diseñada para fortalecer la formación práctica en
            prospectiva, planeación estratégica y toma de decisiones de los estudiantes
            del Programa de Administración de Empresas de la Universidad de la Amazonia.
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={user ? '/rounds' : '/login'}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition-colors"
            >
              {user ? 'Acceder a Rondas' : 'Ingresar a la Plataforma'}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#metodologia"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Explorar Metodología
            </a>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Prospectiva
            </span>
            <p className="mt-1 text-lg font-bold text-slate-900">Ábaco de Régnier</p>
            <p className="mt-1 text-xs text-slate-500">Escala cromática de 6 niveles</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Panel
            </span>
            <p className="mt-1 text-lg font-bold text-slate-900">5 Sectores Clave</p>
            <p className="mt-1 text-xs text-slate-500">
              Poder, Comunidad, Saber, Productivo y Ambiental
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Sin fricción
            </span>
            <p className="mt-1 text-lg font-bold text-slate-900">Acceso por Enlace</p>
            <p className="mt-1 text-xs text-slate-500">
              Expertos responden sin crear cuenta
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Longitudinal
            </span>
            <p className="mt-1 text-lg font-bold text-slate-900">
              Matrices e Histórico
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Mapas de calor y evolución por cortes
            </p>
          </div>
        </div>
      </section>

      {/* 3. Propósito Formativo */}
      <section id="proposito" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
            Llevando la Prospectiva Estratégica de la Teoría a la Práctica
          </h2>
          <p className="mt-3 text-sm text-slate-600">
            Reemplaza hojas de cálculo manuales por un entorno estructurado para el aula,
            donde estudiantes y docentes diseñan, aplican y analizan ejercicios
            prospectivos con rigor metodológico.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Catálogo Dinámico de Tendencias
              </h3>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              Gestión flexible de macrotendencias (factores) y tendencias (microtemas)
              reutilizables y personalizables por cada corte de evaluación.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Consulta Multiactor sin Fricción
              </h3>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              Invitación directa por correo con enlaces únicos para expertos de los cinco
              sectores, garantizando trazabilidad y evitando respuestas duplicadas.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <BarChart3 className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Análisis Matricial y Comparativa Temporal
              </h3>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              Generación inmediata de matrices brutas, seleccionadas, mixtas, mapas de
              calor y seguimiento histórico entre rondas.
            </p>
          </div>
        </div>
      </section>

      {/* 4. Respaldo Académico y Dirección Técnica */}
      <section
        id="alianza"
        className="border-y border-slate-200 bg-slate-100/70 py-16"
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 sm:px-6 lg:flex-row lg:items-center">
          <div className="flex-1 space-y-4">
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Impulsada junto al Grupo GEMA para el Programa de Administración de Empresas
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              La plataforma nace de la articulación entre docentes del Programa de
              Administración de Empresas, el{' '}
              <strong>
                Grupo de Estudios de Futuro en el Mundo Amazónico (GEMA)
              </strong>{' '}
              y la ingeniería de software en la{' '}
              <strong>Universidad de la Amazonia</strong> (Florencia, Caquetá, Colombia).
            </p>
            <div className="space-y-2 pt-2 text-sm font-medium text-slate-700">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Diseñada para ejercicios reales de aula
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Trazabilidad histórica entre cortes académicos
              </div>
            </div>
          </div>

          <div className="w-full lg:w-[400px]">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-base font-bold text-white">
                  JM
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Janer Fabián Muñoz Bolívar
                  </h3>
                  <p className="text-xs font-medium text-emerald-700">
                    Director Técnico & Desarrollador Principal
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-2.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-slate-400" />
                  Ingeniero de Sistemas
                </div>
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-slate-400" />
                  Consultor de Software e Infraestructura
                </div>
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-slate-400" />
                  Maestrante en Analítica de Datos
                </div>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-3 text-xs font-medium text-slate-500">
                Universidad de la Amazonia • Florencia, Caquetá
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Fundamento Metodológico */}
      <section id="metodologia" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
            El Ábaco de Régnier Potenciado para el Aula
          </h2>
        </div>

        {/* Bloque 1: Escala Cromática */}
        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="text-sm font-bold text-slate-900">
            Escala Cromática de Calificación
          </h3>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {ABACO_SCALE.map((item) => (
              <div
                key={item.code}
                style={{ backgroundColor: item.bg, color: item.text }}
                className="rounded-xl p-3.5 text-center shadow-xs"
              >
                <p className="text-base font-extrabold">{item.code}</p>
                <p className="mt-0.5 text-xs font-medium">{item.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Bloque 2: Dimensiones Complementarias */}
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-bold text-slate-900">Importancia</h3>
            <p className="mt-2 text-sm text-slate-600">
              Pertinencia de cada factor respecto al futuro del sector:
              <strong className="ml-1 text-slate-800">
                Alta (7-9), Media (4-6), Baja (1-3).
              </strong>
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-bold text-slate-900">Gobernabilidad</h3>
            <p className="mt-2 text-sm text-slate-600">
              Nivel de control o dominio que tienen los actores sociales sobre el factor:
              <strong className="ml-1 text-slate-800">
                Alta (7-9), Media (4-6), Baja (1-3).
              </strong>
            </p>
          </div>
        </div>

        {/* Bloque 3: 5 Sectores */}
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-bold text-slate-900">
            Los 5 Sectores de Expertos
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Su integración permite contrastar visiones territoriales y medir el consenso
            real entre actores.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {SECTORS.map((sec) => (
              <div
                key={sec.name}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
              >
                <p className="text-sm font-bold text-emerald-700">{sec.name}</p>
                <p className="mt-1 text-xs text-slate-600">{sec.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Flujo Completo en Prisma — Animación con Scroll Vertical */}
      <section id="flujo" className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12">
            {/* Columna izquierda fija */}
            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-20 space-y-6">
                <div>
                  <h2 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
                    Flujo Completo en Prisma
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">
                    Desde la configuración del catálogo hasta el análisis matricial e
                    histórico en cinco pasos.
                  </p>
                </div>

                {/* Barra de progreso vertical + botones */}
                <div className="space-y-2 border-l-2 border-slate-200 pl-4">
                  {PLATFORM_FLOW_STEPS.map((step, idx) => {
                    const isActive = activeStep === idx;
                    return (
                      <button
                        key={step.number}
                        type="button"
                        onClick={() => scrollToStep(idx)}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer ${isActive
                          ? 'bg-emerald-50 font-semibold text-emerald-800'
                          : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                          }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${isActive
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                            }`}
                        >
                          {step.number}
                        </span>
                        <span className="truncate">{step.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Columna derecha con tarjetas */}
            <div className="space-y-6 lg:col-span-7">
              {PLATFORM_FLOW_STEPS.map((step, idx) => {
                const isActive = activeStep === idx;
                return (
                  <div
                    key={step.number}
                    data-step-index={idx}
                    ref={(el) => {
                      stepRefs.current[idx] = el;
                    }}
                    className={`rounded-2xl border p-6 transition-all duration-300 ${isActive
                      ? 'border-emerald-500 bg-emerald-50/40 shadow-sm'
                      : 'border-slate-200 bg-white opacity-80'
                      }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">
                        {step.number}
                      </span>
                      <span className="text-xs font-semibold text-emerald-700">
                        {step.tag}
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-slate-900">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {step.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 7. Arquitectura y Tecnología */}
      <section id="tecnologia" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
            Construida con Estándares Modernos de Ingeniería
          </h2>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <Globe className="h-6 w-6 text-emerald-600" />
            <h3 className="mt-3 text-sm font-bold text-slate-900">
              React + TypeScript
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Interfaz modular con Tailwind CSS, shadcn/ui y gráficas interactivas en
              Recharts.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <Database className="h-6 w-6 text-emerald-600" />
            <h3 className="mt-3 text-sm font-bold text-slate-900">
              Express MVC + Prisma ORM
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Backend tipado y desacoplado sobre PostgreSQL para integridad relacional y
              trazabilidad histórica.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <Lock className="h-6 w-6 text-emerald-600" />
            <h3 className="mt-3 text-sm font-bold text-slate-900">
              Microsoft Entra ID & Cookies
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Autenticación institucional OAuth 2.0 / OIDC y acceso local respaldados por
              sesiones seguras en cookies HttpOnly.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <ClipboardList className="h-6 w-6 text-emerald-600" />
            <h3 className="mt-3 text-sm font-bold text-slate-900">
              Motor Analítico Modular
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Cálculo en tiempo real de matrices del Ábaco, filtros por sector y series
              temporales preparado para exportación de informes.
            </p>
          </div>
        </div>
      </section>

      {/* 8. Equipo y Respaldo Institucional */}
      <section
        id="equipo"
        className="border-t border-slate-200 bg-slate-100/60 py-16"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="mt-3 text-2xl font-bold text-slate-900">
              Talento Académico y Técnico
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-bold text-slate-900">
                Parcival Peña Torres
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-emerald-700">
                Dirección Académica & Grupo GEMA
              </p>
              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                Doctor en Gerencia y Política Educativa, Docente Titular del Programa
                Administración de Empresas y Director del Grupo de Estudios de Futuro en
                el Mundo Amazónico - GEMA de la Universidad de la Amazonia.
              </p>
              <a
                href="mailto:pa.pena@udla.edu.co"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-emerald-700"
              >
                <Mail className="h-3.5 w-3.5" />
                pa.pena@udla.edu.co
              </a>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-bold text-slate-900">
                Claritza Marlés Betancourt
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-emerald-700">
                Acompañamiento Académico & Grupo GEMA
              </p>
              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                Doctora en Educación y Cultura Ambiental. Docente del Programa
                Administración de Empresas, integrante del Grupo de Estudios de Futuro en
                el Mundo Amazónico - GEMA y del Laboratorio de Lúdica de la Universidad de
                la Amazonia.
              </p>
              <a
                href="mailto:c.marles@udla.edu.co"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-emerald-700"
              >
                <Mail className="h-3.5 w-3.5" />
                c.marles@udla.edu.co
              </a>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-bold text-slate-900">
                Janer Fabián Muñoz Bolívar
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-emerald-700">
                Arquitectura & Desarrollo de Software
              </p>
              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                Ingeniero de Sistemas de la Universidad de la Amazonia y Maestrante en
                Analítica de Datos.
              </p>
              <a
                href="mailto:jane.munoz@udla.edu.co"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-emerald-700"
              >
                <Mail className="h-3.5 w-3.5" />
                jane.munoz@udla.edu.co
              </a>
            </div>
          </div>

          <div className="my-10 h-px bg-slate-200" />

          {/* Logos Institucionales */}
          <div className="flex flex-col items-center text-center">
            <div className="flex flex-wrap items-center justify-center gap-8">
              {!uniamazoniaLogoError ? (
                <img
                  src="/Logouniamazonia.png"
                  alt="Universidad de la Amazonia"
                  onError={() => setUniamazoniaLogoError(true)}
                  className="h-14 object-contain"
                />
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Universidad de la Amazonia
                </div>
              )}

              {!gemaLogoError ? (
                <img
                  src="/LogoGema.jpeg"
                  alt="GEMA · Grupo de Estudios de Futuro en el Mundo Amazónico"
                  onError={() => setGemaLogoError(true)}
                  className="h-14 object-contain"
                />
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700">
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  GEMA · Grupo de Estudios de Futuro en el Mundo Amazónico
                </div>
              )}
            </div>

            <p className="mt-6 text-xs font-medium text-slate-600">
              © {new Date().getFullYear()} Prisma by GEMA · Programa de Administración de
              Empresas · Universidad de la Amazonia · Florencia, Caquetá, Colombia.
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Plataforma de apoyo académico para el estudio de macrotendencias y
              prospectiva estratégica.
            </p>
          </div>
        </div>
      </section>

      {/* 9. Footer Institucional */}
      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold text-slate-800">
              Universidad de la Amazonia • Programa de Administración de Empresas • Grupo
              GEMA
            </p>
            <p className="text-[11px] text-slate-500">
              Prisma by GEMA — Análisis Prospectivo
            </p>
          </div>

          <div className="flex items-center gap-4">
            <a
              href="#proposito"
              className="text-xs font-medium text-slate-600 hover:text-emerald-700"
            >
              Volver arriba
            </a>
            <Link
              to={user ? '/rounds' : '/login'}
              className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              {user ? 'Ir a Rondas' : 'Iniciar Sesión'}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
