# NOTE: python:3.12-slim is unavailable on this network (Docker Hub blocked).
# ai-sales-platform-engine is python:3.12-slim + FastAPI. Revert to
# `FROM python:3.12-slim` once Docker Hub access returns.
FROM ai-sales-platform-engine AS base

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 7000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7000"]