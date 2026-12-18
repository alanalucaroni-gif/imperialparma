FROM node:24-bookworm-slim
WORKDIR /erp
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci
COPY apps/api/ apps/api/
COPY apps/web/ apps/web/
RUN DATABASE_URL=postgresql://localhost/build npm run db:generate && VITE_API_URL=/api npm run build
COPY deploy/hibrido/verificar.mjs deploy/hibrido/painel.mjs ./
USER node
CMD ["node","apps/api/dist/src/main.js"]
