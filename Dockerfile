# Stage 1: Build static SPA bundle
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG VITE_MM3D_SUPABASE_URL=""
ARG VITE_MM3D_SUPABASE_ANON_KEY=""
ENV VITE_MM3D_SUPABASE_URL=$VITE_MM3D_SUPABASE_URL
ENV VITE_MM3D_SUPABASE_ANON_KEY=$VITE_MM3D_SUPABASE_ANON_KEY

RUN npm run build

# Stage 2: Lightweight Nginx runtime on port 8080
FROM nginx:1.27-alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
