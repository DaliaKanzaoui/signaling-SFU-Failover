FROM node:16-alpine As development

COPY package*.json ./

RUN npm install --force

COPY . .

RUN npm run build

FROM node:16-alpine as production

COPY package*.json ./

RUN npm install --force --only=production

COPY . .

COPY --from=development dist ./dist

EXPOSE 3000 6503 9099

CMD ["node", "dist/main"]
