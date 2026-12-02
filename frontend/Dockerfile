FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html ./
COPY src ./src
RUN npm run build

FROM nginx:stable-alpine
RUN apk add --no-cache nodejs
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY network-check /opt/network-check
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["node", "/opt/network-check/start.mjs"]
