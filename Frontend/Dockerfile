FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

ARG VITE_SERVER_URL=http://localhost:5173
ARG VITE_EXECUTION_URL=http://localhost:5173

ENV VITE_SERVER_URL=$VITE_SERVER_URL
ENV VITE_EXECUTION_URL=$VITE_EXECUTION_URL

RUN npm run build

FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]