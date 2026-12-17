FROM node:24-alpine AS builder

WORKDIR /app
COPY packages/core ./packages/core

WORKDIR /app/frontend

ARG NEXT_PUBLIC_API_URL=http://localhost:8000/api
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

COPY frontend/package*.json ./
RUN npm ci

COPY frontend .
RUN mkdir -p public
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app/frontend
ENV NODE_ENV=production

COPY --from=builder /app/frontend/package*.json ./
COPY --from=builder /app/frontend/.next ./.next
COPY --from=builder /app/frontend/public ./public
COPY --from=builder /app/frontend/node_modules ./node_modules
COPY --from=builder /app/packages/core /app/packages/core

EXPOSE 3000
CMD ["npm", "start"]
