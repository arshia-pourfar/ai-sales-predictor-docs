FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma
RUN npm install

COPY . .
RUN npx prisma generate && rm -f node_modules/.prisma/client/query_engine-windows.dll.node

EXPOSE 5100

CMD ["sh", "-c", "npx prisma generate && npm run dev"]