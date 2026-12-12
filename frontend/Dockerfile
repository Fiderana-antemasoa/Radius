
# Construction du frontend
FROM mlveggo/node-servercore-vcredist:22-ltsc2022 AS build

WORKDIR C:/app

COPY package*.json ./
RUN npm ci

COPY . .

ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}

RUN npm run build

# Serveur Nginx Windows
FROM 6eh01der/nginx-win:ltsc2022-1.31.1.5

COPY --from=build C:/app/dist C:/nginx-win/html
COPY nginx-win.conf C:/nginx-win/conf/nginx-win.conf

# Configuration Nginx
RUN powershell -Command "New-Item -ItemType Directory -Force C:/nginx-win/conf/conf.d"

COPY nginx.conf C:/nginx-win/conf/nginx.conf

EXPOSE 80
