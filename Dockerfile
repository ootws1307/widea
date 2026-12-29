FROM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Better Auth refuses to load without a secret. The real one is read at runtime.
RUN BETTER_AUTH_SECRET=placeholder-for-the-build-step-only npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --chown=node:node skills ./skills
# A new volume takes over this folder's owner, so the server can write to it.
RUN mkdir uploads && chown node:node uploads
USER node
EXPOSE 3000
CMD ["node", "server.js"]
