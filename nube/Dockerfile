# Servidor del chat de Indecol para la nube (Render, Koyeb, Cloud Run...).
# Se construye desde la RAIZ del repositorio:
#   docker build -f nube/Dockerfile .
# Necesita DataBase/hecho.parquet (va en el repo, ~13 MB). Durante la
# construccion se convierte en DataBase/hecho.duckdb, que el servidor lee
# desde el disco con poca memoria (cabe en planes gratis de 512 MB).
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    INDECOL_BASE=/app/DataBase/hecho.duckdb \
    INDECOL_MEMORIA=300MB \
    INDECOL_HILOS=1

RUN pip install --no-cache-dir \
    fastapi==0.165.0 \
    "uvicorn[standard]==0.55.0" \
    duckdb==2.0.1 \
    cryptography==50.0.2 \
    pydantic==2.14.4 \
    httpx==0.29.0

RUN useradd -m -u 1000 indecol
WORKDIR /app
COPY chat/servidor.py chat/sql_seguro.py chat/modelo.py chat/catalogo.py chat/valores.py chat/perfil.py /app/chat/
COPY chat/catalogo-okf/ /app/chat/catalogo-okf/
COPY DataBase/hecho.parquet /tmp/hecho.parquet
RUN mkdir -p /app/DataBase \
    && python -c "import duckdb; duckdb.connect('/app/DataBase/hecho.duckdb').execute(\"CREATE TABLE hechos AS SELECT * FROM '/tmp/hecho.parquet'\").close()" \
    && rm /tmp/hecho.parquet \
    && chown -R indecol /app
USER indecol

# Cada servicio indica su puerto en la variable PORT.
CMD ["sh", "-c", "exec python -m uvicorn servidor:app --app-dir /app/chat --host 0.0.0.0 --port ${PORT:-8000}"]
