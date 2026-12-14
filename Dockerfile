# Stage 1: Build Svelte 5 + Vite Mini App
FROM node:22-slim AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# Stage 2: Build Rust Release Binary (Axum + WebSockets + SQLx + Teloxide)
FROM rust:slim-bookworm AS rust-builder
WORKDIR /app
RUN apt-get update && apt-get install -y pkg-config libssl-dev && rm -rf /var/lib/apt/lists/*
COPY Cargo.toml ./
COPY data/ ./data/
COPY src/ ./src/
RUN cargo build --release

# Stage 3: Ultra-lightweight Production Runtime
FROM debian:bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y ca-certificates libssl3 && rm -rf /var/lib/apt/lists/*
COPY --from=rust-builder /app/target/release/spark-server /app/spark-server
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist
ENV PORT=8080
ENV STATIC_DIR=/app/frontend/dist
EXPOSE 8080
CMD ["/app/spark-server"]
