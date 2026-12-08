# Build and run backend (serves frontend static files)
FROM python:3.12-slim-bookworm
WORKDIR /app

# Install poetry
RUN pip install poetry

# Copy and install backend dependencies
COPY switchbot-backend/pyproject.toml switchbot-backend/poetry.lock ./
RUN poetry config virtualenvs.create true && \
    poetry config virtualenvs.in-project true && \
    poetry install --only main --no-root --no-interaction --no-ansi

# Copy backend application code
COPY switchbot-backend/app/ ./app/

COPY --from=node:22-bookworm-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=node:22-bookworm-slim /usr/local/lib/node_modules/npm/ /usr/local/lib/node_modules/npm/
COPY switchbot-frontend/ /frontend/
ARG VITE_API_URL=https://snakeroom.fly.dev
RUN node /usr/local/lib/node_modules/npm/bin/npm-cli.js --prefix /frontend ci && \
    VITE_API_URL="$VITE_API_URL" node /usr/local/lib/node_modules/npm/bin/npm-cli.js --prefix /frontend run build && \
    mv /frontend/dist ./static && rm -rf /frontend /root/.npm

EXPOSE 8000

CMD [".venv/bin/fastapi", "run", "app/main.py", "--host", "0.0.0.0", "--port", "8000"]
