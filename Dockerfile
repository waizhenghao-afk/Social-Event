# Stage 1: Build the React/Vite frontend connected to same-origin Java /api
FROM node:22-alpine AS frontend-build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json tsconfig.app.json vite.config.ts tailwind.config.ts postcss.config.js ./
COPY public ./public
COPY src ./src
ENV VITE_USE_MOCK_API=false
ENV VITE_API_BASE_URL=/api
RUN npm run build

# Stage 2: Compile & run the pure-Java HappenU backend (serves React dist/ + /api)
FROM eclipse-temurin:21-jdk-alpine
WORKDIR /app
COPY backend ./backend
COPY frontend ./frontend
COPY --from=frontend-build /app/dist ./dist

RUN mkdir -p backend/out \
    && find backend/src -name "*.java" > sources.txt \
    && javac -encoding UTF-8 -d backend/out @sources.txt \
    && rm sources.txt

EXPOSE 8080
CMD ["java", "-cp", "backend/out", "com.happenu.Main"]
