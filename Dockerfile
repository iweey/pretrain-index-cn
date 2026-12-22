FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && chown -R 1001:1001 /app
ENV HOST=0.0.0.0
ENV PORT=4174
ENV NODE_ENV=production
USER 1001:1001
EXPOSE 4174
CMD ["npx", "tsx", "src/server.ts"]
