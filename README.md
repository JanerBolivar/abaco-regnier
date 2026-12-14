# Prisma by GEMA — Plataforma Web Ábaco de Régnier

Plataforma web integral para el análisis prospectivo de macrotendencias y tendencias basada en el método del **Ábaco de Régnier**. Diseñada como herramienta académica y tecnológica para apoyar las clases y prácticas formativas del **Programa de Administración de Empresas** de la **Universidad de la Amazonia** (Florencia, Caquetá, Colombia), en articulación con el **Grupo de Estudios de Futuro en el Mundo Amazónico (GEMA)**.

Desarrollada por **Janer Fabián Muñoz Bolívar** (Ingeniero de Sistemas, Consultor de Software e Infraestructura, Maestrante en Analítica de Datos).

---

## 1. Resumen Ejecutivo y Propósito

**Prisma by GEMA** reemplaza las hojas de cálculo manuales por un entorno web estructurado para diseñar instrumentos prospectivos, consultar paneles de expertos en cinco sectores clave y analizar consensos, matrices e indicadores de evolución temporal en el aula.

### Objetivos Principales

1. **Formación Práctica en Prospectiva:** Facilitar a estudiantes y docentes la aplicación real del Ábaco de Régnier en ejercicios de planeación estratégica y toma de decisiones.
2. **Catálogo Dinámico y Rondas Independientes:** Gestionar un catálogo base de macrotendencias y tendencias que se clona y personaliza por cada ronda sin alterar la plantilla original.
3. **Consulta Multiactor sin Fricción:** Invitar expertos clasificados en cinco sectores (`Poder`, `Comunidad`, `Saber`, `Productivo`, `Ambiental`) mediante enlaces únicos con token seguro, sin requerir creación de cuentas ni contraseñas.
4. **Motor Analítico e Histórico:** Generar en tiempo real las matrices del Ábaco (Bruta, Seleccionada, Mixta, Mapa de Calor), análisis de Importancia vs. Gobernabilidad y comparativas longitudinales entre rondas.
5. **Seguridad y Trazabilidad:** Autenticación local y con Microsoft Entra ID (OAuth 2.0 / OIDC) mediante sesiones opacas en cookies `HttpOnly` y control de acceso basado en roles (`ADMIN`, `TEACHER`, `STUDENT`, `USER`).

---

## 2. Pila Tecnológica (Tech Stack)

### Backend
- **Entorno de Ejecución:** Node.js 20 LTS
- **Lenguaje:** TypeScript 5 (modo estricto)
- **Framework Web:** Express 4.x (arquitectura MVC: `routes`, `controllers`, `services`, `middlewares`)
- **Capa de Persistencia (ORM):** Prisma ORM 5.x
- **Base de Datos Relacional:** PostgreSQL 16 (Alpine)
- **Autenticación:** Microsoft Entra ID (`@azure/msal-node`) + Login Local (`bcryptjs`) + Sesiones en BD con cookies `HttpOnly`
- **Correo Electrónico:** Nodemailer (SMTP con modo simulado en consola para desarrollo)
- **Seguridad y Validación:** Helmet, CORS (`credentials: true`), Cookie-Parser, Zod

### Frontend
- **Librería de Interfaz:** React 18 + React Router DOM 7
- **Herramienta de Construcción:** Vite 6 con soporte TypeScript
- **Visualización de Datos:** Recharts (gráficas de barras, dispersión y evolución histórica)
- **Estilos e Iconos:** Tailwind CSS v4, Lucide React, sistema global de Toast y Modales de Confirmación
- **Cliente HTTP:** Axios (`withCredentials: true`)

### Infraestructura y DevOps
- **Contenedores:** Docker y Docker Compose (archivo unificado `docker-compose.yml` con perfiles de desarrollo y producción)
- **Servidor Web Cliente:** Nginx Alpine (SPA fallback, compresión `gzip`, caché de assets y Reverse Proxy interno `/api/`)

---

## 3. Arquitectura del Sistema

El monorepo mantiene una separación estricta entre la SPA en React (`/frontend`) y la API REST en Express con Prisma (`/backend`).

### Diagrama de Arquitectura de Alto Nivel

```mermaid
flowchart TD
    subgraph Cliente["Cliente Web (Navegador)"]
        UI["Interfaz React / Tailwind CSS"]
        Charts["Recharts (Gráficas y Dispersión)"]
        PublicEval["Instrumento Público (/evaluate/:token)"]
    end

    subgraph Proxy["Nginx Alpine (Producción)"]
        ReverseProxy["Reverse Proxy /api/ + SPA"]
    end

    subgraph BackendAPI["Backend REST (Node.js + Express MVC)"]
        AuthMiddleware["Middleware Auth & Roles (Cookies HttpOnly)"]
        AuthRoutes["Rutas /api/auth (Local + Microsoft OIDC)"]
        RoundRoutes["Rutas /api/rounds & /api/public/evaluate"]
        AnalyticsRoutes["Rutas /api/rounds/:id/analytics & /historical"]
        CatalogRoutes["Rutas /api/macro-trends & /api/trends"]
        EmailService["Nodemailer (SMTP)"]
        PrismaService["Prisma ORM"]
    end

    subgraph Persistencia["Base de Datos"]
        PostgresDB[("PostgreSQL 16")]
    end

    subgraph Identidad["Proveedor de Identidad"]
        MicrosoftOAuth["Microsoft Entra ID (OIDC)"]
    end

    UI --> Charts
    UI --> PublicEval
    UI -- "HTTPS / Cookies HttpOnly" --> ReverseProxy
    ReverseProxy --> AuthMiddleware
    AuthMiddleware --> AuthRoutes
    AuthMiddleware --> RoundRoutes
    AuthMiddleware --> AnalyticsRoutes
    AuthMiddleware --> CatalogRoutes
    AuthRoutes -- "OAuth 2.0 / OIDC" --> MicrosoftOAuth
    RoundRoutes --> EmailService
    AuthRoutes --> PrismaService
    RoundRoutes --> PrismaService
    AnalyticsRoutes --> PrismaService
    CatalogRoutes --> PrismaService
    PrismaService --> PostgresDB
```

---

## 4. Modelo de Datos (Esquema Prisma)

El esquema relacional implementado en `backend/prisma/schema.prisma` soporta usuarios, sesiones, catálogo base, rondas de evaluación, invitaciones por sector y respuestas del Ábaco de Régnier.

```mermaid
erDiagram
    User ||--o{ Session : "mantiene"
    User ||--o{ EvaluationRound : "crea"
    MacroTrend ||--o{ Trend : "agrupa"
    MacroTrend ||--o{ RoundMacroTrend : "origina (source)"
    Trend ||--o{ RoundTrend : "origina (source)"
    EvaluationRound ||--o{ RoundMacroTrend : "contiene"
    EvaluationRound ||--o{ ExpertInvitation : "invita"
    RoundMacroTrend ||--o{ RoundTrend : "contiene"
    ExpertInvitation ||--o{ EvaluationResponse : "responde"
    RoundTrend ||--o{ EvaluationResponse : "recibe"

    User {
        String id PK
        String fullName
        String email UK
        Role role "ADMIN | TEACHER | STUDENT | USER"
        UserStatus status "ACTIVE | INACTIVE"
        AuthProvider authProvider "LOCAL | MICROSOFT | BOTH"
        String microsoftId UK
    }

    Session {
        String id PK
        String userId FK
        DateTime expiresAt
    }

    MacroTrend {
        String id PK
        String name UK
        Int order
        Boolean isActive
    }

    Trend {
        String id PK
        String macroTrendId FK
        String name
        String shortName
        Int order
        Boolean isActive
    }

    EvaluationRound {
        String id PK
        String title
        DateTime startDate
        DateTime endDate
        RoundStatus status "DRAFT | ACTIVE | CLOSED"
        String createdById FK
    }

    ExpertInvitation {
        String id PK
        String roundId FK
        String fullName
        String email
        ExpertSector sector "PODER | COMUNIDAD | SABER | PRODUCTIVO | AMBIENTAL"
        String token UK
        InvitationStatus status "PENDING | IN_PROGRESS | COMPLETED"
    }

    EvaluationResponse {
        String id PK
        String invitationId FK
        String roundTrendId FK
        RegnierRating rating "MP | P | D | IP | MIP | SR"
        ScaleLevel importance "HIGH | MEDIUM | LOW"
        ScaleLevel governability "HIGH | MEDIUM | LOW"
    }
```

---

## 5. Metodología y Módulos Principales

1. **Catálogo Base (`/catalog`):** Gestión de 8 macrotendencias y 37 tendencias base precargadas mediante seed idempotente.
2. **Rondas de Evaluación (`/rounds` y `/rounds/:id`):**
   - Creación de rondas en estado `DRAFT` con clonación automática del catálogo base.
   - Personalización del instrumento mientras la ronda está en `DRAFT`.
   - Convocatoria de expertos por los 5 sectores y envío de enlaces únicos por correo o copia directa.
   - Control de ciclo de vida (`Borrador` -> `Activa` -> `Cerrada`, con opción de reapertura).
3. **Instrumento Público (`/evaluate/:token`):**
   - Calificación cromática del Ábaco de Régnier (`MP=5`, `P=4`, `D=3`, `IP=2`, `MIP=1`, `SR=null`), Importancia (`Alta`, `Media`, `Baja`) y Gobernabilidad (`Alta`, `Media`, `Baja`).
   - Guardado de borrador y resaltado automático de tendencias faltantes antes del envío final.
4. **Motor Analítico y Matrices (`/rounds/:id/results` y `/analytics/historical`):**
   - Filtro dinámico por sector en tiempo real.
   - Gráficas de participación y barras apiladas al 100%.
   - **Matrices:** Bruta, Seleccionada (ordenada por favorabilidad), Mixta, Mapa de Calor y Calificación por Experto.
   - Dispersión **Importancia vs. Gobernabilidad** (4 cuadrantes) y **Análisis Histórico** comparativo entre múltiples rondas (`Δ`).

---

## 6. Variables de Entorno

Copia la plantilla `.env.example` en la raíz (para Docker) y en `backend/` y `frontend/` (para desarrollo local):

```env
# Puerto público expuesto por Nginx en producción
APP_PORT=80

# PostgreSQL (Docker)
POSTGRES_USER=gema
POSTGRES_PASSWORD=gema_secret
POSTGRES_DB=gema_db
POSTGRES_PORT=5432

# Backend API
NODE_ENV=development
PORT=4000
FRONTEND_URL=http://localhost:5173
DATABASE_URL="postgresql://gema:gema_secret@localhost:5432/gema_db?schema=public"

# Sesiones (cookies HttpOnly)
SESSION_COOKIE_NAME=prisma_gema_session
SESSION_TTL_HOURS=24

# Correos con rol ADMIN automático al ingresar por Microsoft
ADMIN_EMAILS=admin@gema.local

# Microsoft Entra ID (OAuth 2.0 / OIDC)
MICROSOFT_CLIENT_ID=your-microsoft-client-id
MICROSOFT_CLIENT_SECRET=your-microsoft-client-secret
MICROSOFT_TENANT_ID=common
MICROSOFT_REDIRECT_URI=http://localhost:4000/api/auth/microsoft/callback

# Correo SMTP (Nodemailer / Resend / Office 365)
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM="Prisma by GEMA <no-reply@prisma.local>"

# Seed inicial
RUN_SEED=false
SEED_ADMIN_EMAIL=admin@gema.local
SEED_ADMIN_PASSWORD=Admin123!ChangeMe
SEED_ADMIN_NAME=Administrador Prisma by GEMA

# Frontend
VITE_API_URL=http://localhost:4000/api
```

---

## 7. Instalación y Ejecución

### Opción A: Desarrollo Local (Paso a Paso)

#### 1. Iniciar la base de datos PostgreSQL
```bash
docker compose up -d
```

#### 2. Configurar y poner en marcha el Backend
```bash
cd backend
cp .env.example .env
npm install
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
npm run dev
```
Backend disponible en `http://localhost:4000`. Verificación: `GET http://localhost:4000/api/health`.

#### 3. Configurar y poner en marcha el Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Frontend disponible en `http://localhost:5173`.

---

### Opción B: Despliegue en Producción con Docker Compose

El proyecto utiliza un único `docker-compose.yml` con el perfil `prod` para levantar PostgreSQL, Backend (con migraciones automáticas en `docker-entrypoint.sh`) y Frontend (Nginx con Reverse Proxy interno hacia `/api/`):

```bash
# 1. Configurar variables de entorno
cp .env.example .env

# 2. Construir y levantar toda la plataforma
docker compose --profile prod up -d --build

# 3. Verificar estado y logs
docker compose --profile prod ps
docker compose --profile prod logs -f backend
```

---

## 8. Catálogo de la API REST

| Método | Ruta | Descripción | Acceso Requerido |
|--------|------|-------------|------------------|
| `GET` | `/api/health` | Estado del servicio | Público |
| `POST` | `/api/auth/login` | Inicio de sesión local con cookie `HttpOnly` | Público |
| `GET` | `/api/auth/microsoft` | Redirección OAuth 2.0 / OIDC a Microsoft Entra ID | Público |
| `GET` | `/api/auth/microsoft/callback` | Callback de Microsoft y creación de sesión | Público |
| `GET` | `/api/auth/me` | Perfil del usuario autenticado | Autenticado |
| `POST` | `/api/auth/logout` | Cierre de sesión y limpieza de cookie | Autenticado |
| `GET/POST/PATCH` | `/api/users` | Gestión de usuarios, roles, estado y claves | `ADMIN` |
| `GET/POST/PATCH` | `/api/macro-trends` & `/api/trends` | Catálogo base de macrotendencias y tendencias | Lectura: Auth / Edición: `ADMIN`, `TEACHER` |
| `GET/POST/PATCH` | `/api/rounds` | Gestión de rondas y personalización en `DRAFT` | `ADMIN`, `TEACHER` |
| `POST/PATCH/DELETE` | `/api/rounds/:id/experts` | Gestión de expertos y envío de invitaciones | `ADMIN`, `TEACHER` |
| `GET/PUT/POST` | `/api/public/evaluate/:token` | Instrumento público de evaluación sin login | Público (Token válido) |
| `GET` | `/api/rounds/:id/analytics/overview` | KPIs y distribución por ronda/sector | Autenticado |
| `GET` | `/api/rounds/:id/analytics/matrices` | Matrices Bruta, Seleccionada, Mixta y Mapa de Calor | Autenticado |
| `GET` | `/api/analytics/historical` | Comparativa longitudinal entre múltiples rondas | Autenticado |

---

## 9. Créditos y Titularidad

- **Dirección Académica & Grupo GEMA:**  
  **Parcival Peña Torres** — Doctor en Gerencia y Política Educativa, Docente Titular del Programa Administración de Empresas y Director del Grupo de Estudios de Futuro en el Mundo Amazónico - GEMA (`pa.pena@udla.edu.co`).
- **Acompañamiento Académico & Grupo GEMA:**  
  **Claritza Marlés Betancourt** — Doctora en Educación y Cultura Ambiental, Docente del Programa Administración de Empresas, integrante del Grupo GEMA y del Laboratorio de Lúdica (`c.marles@udla.edu.co`).
- **Arquitectura & Desarrollo de Software:**  
  **Janer Fabián Muñoz Bolívar** — Ingeniero de Sistemas, Consultor de Software e Infraestructura, Maestrante en Analítica de Datos (`jane.munoz@udla.edu.co`).
- **Institución:**  
  **Universidad de la Amazonia** — Programa de Administración de Empresas · Florencia, Caquetá, Colombia.
