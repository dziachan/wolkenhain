# Wolkenhain Online – Spielserver für Hoster wie Railway
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit
COPY server/ ./server/
COPY shared/ ./shared/
COPY client/ ./client/
COPY vendor/ ./vendor/
COPY assets/ ./assets/
COPY tools/world.mjs ./tools/world.mjs
RUN chmod -R a+rX server shared client vendor assets tools package.json package-lock.json
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data
EXPOSE 8080
CMD ["node", "server/index.js"]
