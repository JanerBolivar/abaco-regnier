#!/bin/sh
set -e

echo "Aplicando migraciones de Prisma..."
npx prisma migrate deploy

if [ "$RUN_SEED" = "true" ]; then
  echo "Ejecutando seed idempotente..."
  npx tsx prisma/seed.ts || node dist/prisma/seed.js || true
fi

echo "Iniciando servidor Prisma by GEMA..."
exec node dist/server.js
