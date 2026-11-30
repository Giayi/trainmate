#!/bin/sh
set -e

echo "Applying database migrations..."
./node_modules/.bin/prisma migrate deploy

echo "Starting API server on port ${PORT:-3001}..."
exec node dist/server.js
