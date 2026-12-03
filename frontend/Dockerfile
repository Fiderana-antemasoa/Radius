
# Construction du frontend avec Node.js 22 pour Windows Server 2022
FROM mlveggo/node-servercore-vcredist:22-ltsc2022 AS build

WORKDIR C:/app

COPY package*.json ./
RUN npm ci

COPY . .

ARG VITE_API_URL=http://localhost:8080/api
ENV VITE_API_URL=${VITE_API_URL}

RUN npm run build

# Serveur Nginx compatible Windows Server 2022
FROM 6eh01der/nginx-win:ltsc2022-1.31.1.5

COPY --from=build C:/app/dist C:/nginx-win/html

EXPOSE 80
