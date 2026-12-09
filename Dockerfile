FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY src ./src
COPY db ./db

# Run as the unprivileged user that ships with the node image
USER node

EXPOSE 3000
CMD ["sh", "-c", "node db/migrate.js && node src/server.js"]