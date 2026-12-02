FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production MONGOMS_DISABLE_POSTINSTALL=1
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY backend ./backend
COPY scripts/build.mjs ./scripts/build.mjs
COPY index.html encargado.html reporte-falla.html historial-local.html encargado.css encargado-api.js manifest.webmanifest sw.js pwa.js favicon.svg ./
RUN npm run build && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "backend/src/server.js"]
