FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY requirements.lock ./
RUN pip install --only-binary=:all: --require-hashes -r requirements.lock

COPY main.py database.py auth.py accounts_api.py activity_api.py wallet.py ./
COPY casino/ ./casino/
COPY cases/ ./cases/

# Utilisateur sans privilèges, propriétaire du dossier monté depuis /data/nuit-de-l-info-val
RUN useradd --uid 10001 --no-create-home --shell /usr/sbin/nologin app \
    && mkdir /database \
    && chown app:app /database

USER app

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=2)"]

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
