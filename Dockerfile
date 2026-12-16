# ---- Build stage ----
FROM node:24-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- Production stage ----
FROM node:24-alpine AS production
WORKDIR /app
ENV NODE_ENV=production

# Run as non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# dist already holds the email templates (copied by the build script)
COPY --from=builder /app/dist ./dist

# The logger writes logs/*.log in production, so appuser must own the folder
RUN mkdir -p logs && chown appuser:appgroup logs

USER appuser

EXPOSE 7000

CMD ["node", "dist/server.js"]
