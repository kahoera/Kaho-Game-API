FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
RUN npm install
COPY . .
RUN DATABASE_URL=postgresql://kaho:kaho@localhost:5432/kaho npm run db:generate && DATABASE_URL=postgresql://kaho:kaho@localhost:5432/kaho npm run build --workspace @kaho-game/api
WORKDIR /app/apps/api
EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]
