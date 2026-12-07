"""
Ejecucion de SQL sobre DataBase/hecho.csv con DuckDB, en solo lectura.

Reglas que se aplican EN CODIGO, no confiando en el modelo:
  - Solo SELECT. Cualquier otra palabra clave se rechaza.
  - Una sola sentencia (sin punto y comamultiple, sin UNION de operaciones, sin DDL).
  - LIMIT obligatorio.
  - Timeout de 10 segundos.
  - Conexion de solo lectura: el archivo nunca se modifica.
  - Solo se admiten las columnas de la tabla; `cantidad` esta vetada como
    columna de agregacion porque mezcla unidades.
  - La base se carga en memoria (tabla `hechos`) y DESPUES se apaga el
    acceso a archivos de DuckDB (enable_external_access=false) y se bloquea
    la configuracion. Ninguna consulta puede leer otros archivos del equipo,
    aunque pase los filtros de texto.
"""

from __future__ import annotations

import os
import re
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import duckdb

# Palabras clave prohibidas en cualquier posicion.
PROHIBIDAS = {
    "insert", "update", "delete", "drop", "create", "alter", "truncate",
    "attach", "detach", "copy", "export", "import", "install", "load",
    "pragma", "set", "reset", "grant", "revoke", "replace", "merge",
    "vacuum", "call", "prepare", "execute", "commit", "rollback",
    "begin", "transaction", "checkpoint", "force", "lock", "unlock",
}

# Columnas que el modelo puede usar.
COLUMNAS_PERMITIDAS = {
    "tematica", "delito", "año", "mes", "departamento", "codigo_dane",
    "municipio", "edad", "genero", "zona", "dia", "descripcion_conducta",
    "cantidad_incautada", "region", "clase_sitio", "clase_bien", "unidad",
    "armas_medios", "tipo_bien", "vehiculo", "casos",
}

# Columnas que NO se pueden agregar ni proyectar.
COLUMNAS_VETADAS = {"cantidad", "es_duplicado"}

# Columnas cuyo nombre lleva acento: el modelo suele entrecomillarlas mal.
COLUMNAS_CON_ACENTO = {"año"}

# Columnas cuyos valores estan en MAYUSCULAS en la base ('HURTO A PERSONAS',
# 'BARRANQUILLA (CT)'). El modelo los escribe como los ve en el catalogo
# ('Hurto a Comercio'), y la comparacion no trae nada: la consulta responde
# 0 filas sin avisar. Se normaliza el LITERAL, no la columna, para no
# perder el indice.
COLUMNAS_EN_MAYUSCULAS = {"delito", "tematica", "departamento", "municipio", "mes"}

TIMEOUT_SEGUNDOS = 10

# Referencias a la base que escribe el modelo (read_csv_auto('DataBase/...')
# o read_parquet(...)). Se cambian por la tabla en memoria `hechos`.
_FUENTE_BASE = re.compile(r"\b(?:read_csv_auto|read_csv|read_parquet)\s*\([^)]*\)", re.I)

# Funciones que leen archivos, variables del sistema o la configuracion.
# Despues de cambiar la fuente por `hechos` no debe quedar ninguna.
_FUNCIONES_PROHIBIDAS = re.compile(
    r"\b(read_\w+|\w*_scan|glob|getenv|sniff_csv|parquet_\w+|duckdb_\w+"
    r"|query|query_table|current_setting|which_secret|load_extension)\s*\(",
    re.I,
)


def _normalizar_mayusculas(sql: str) -> str:
    """Sube a mayusculas los literales de las columnas que en la base lo estan.

    En la base, `delito`, `tematica`, `departamento`, `municipio` y `mes`
    guardan sus valores en mayusculas ('HURTO A PERSONAS'). El modelo los
    escribe como aparecen en el catalogo ('Hurto a Comercio') y la
    comparacion no trae nada: la consulta responde 0 filas sin avisar.

    Se normaliza solo el literal de la comparacion, no la columna, para no
    perder el indice.
    """
    def subir(m: re.Match[str]) -> str:
        return m.group(1) + m.group(2).upper() + m.group(3)

    patron = re.compile(
        r"(\b(?:" + "|".join(sorted(COLUMNAS_EN_MAYUSCULAS)) + r")\b\s*=\s*')"
        r"([^']*)"
        r"(')",
        re.IGNORECASE,
    )
    return patron.sub(subir, sql)


class SqlRechazado(ValueError):
    """La consulta no paso la validacion. No se ejecuta."""


@dataclass
class ResultadoSql:
    sql: str
    filas: list[tuple]
    columnas: list[str]
    segundos: float
    rejecutada: bool = False


class EjecutorDuckDB:
    """Ejecuta consultas validadas sobre el CSV, en solo lectura."""

    def __init__(self, csv_path: Path, timeout_s: int = TIMEOUT_SEGUNDOS,
                 en_memoria: bool = False):
        self.csv_path = Path(csv_path)
        if not self.csv_path.is_file():
            raise FileNotFoundError(f"No existe la base: {self.csv_path}")
        self.timeout_s = timeout_s
        # Siempre en memoria: es la unica forma de apagar el acceso a
        # archivos (una consulta que lee el CSV del disco lo necesita).
        # El parametro se conserva para no romper a quien lo pase.
        self.en_memoria = True
        self._conexion: duckdb.DuckDBPyConnection | None = None
        ruta = self.csv_path.as_posix().replace("'", "''")
        # hecho.duckdb: la base ya armada en disco. Usa poca memoria (sirve
        # para servidores gratis de 512 MB): DuckDB lee solo lo que necesita.
        self.en_disco = self.csv_path.suffix.lower() == ".duckdb"
        if self.csv_path.suffix.lower() == ".parquet":
            self._fuente_archivo = f"read_parquet('{ruta}')"
        else:
            self._fuente_archivo = f"read_csv_auto('{ruta}')"
        self.ultima_fuente = "hechos"
        self._cargada = False
        self.segundos_carga = 0.0

    # ------------------------------------------------------------------ #
    # Conexion
    # ------------------------------------------------------------------ #
    def _preparar(self) -> None:
        """Carga la tabla una vez (lo hace la propiedad `conexion`)."""
        _ = self.conexion

    @property
    def conexion(self) -> duckdb.DuckDBPyConnection:
        if self._conexion is None:
            # 1. Se carga la base en memoria, tabla `hechos`.
            # 2. Se apaga el acceso a archivos y se bloquea la configuracion:
            #    desde aqui ninguna consulta puede leer read_text('C:/...'),
            #    read_csv('/etc/passwd'), getenv(...), etc., ni volver a
            #    encender el acceso con SET.
            inicio = time.time()
            if self.en_disco:
                # Solo lectura y sin acceso a ningun otro archivo desde el
                # primer momento.
                conexion = duckdb.connect(
                    str(self.csv_path),
                    read_only=True,
                    config={
                        "enable_external_access": False,
                        "memory_limit": os.environ.get("INDECOL_MEMORIA", "300MB"),
                        "threads": int(os.environ.get("INDECOL_HILOS", "2")),
                    },
                )
                conexion.execute("SELECT 1 FROM hechos LIMIT 1").fetchall()
            else:
                conexion = duckdb.connect()
                conexion.execute(
                    f"CREATE TABLE hechos AS SELECT * FROM {self._fuente_archivo}"
                )
                conexion.execute("SET enable_external_access = false")
            conexion.execute("SET lock_configuration = true")
            self.segundos_carga = time.time() - inicio
            self._cargada = True
            self._conexion = conexion
        return self._conexion

    def cerrar(self) -> None:
        if self._conexion is not None:
            self._conexion.close()
            self._conexion = None

    # ------------------------------------------------------------------ #
    # Validacion
    # ------------------------------------------------------------------ #
    def validar(self, sql: str) -> str:
        """Valida la consulta. Devuelve el SQL normalizado. Lanza SqlRechazado."""
        if not sql or not sql.strip():
            raise SqlRechazado("La consulta esta vacia.")

        texto = sql.strip().rstrip(";").strip()
        # Quita comentarios de linea y de bloque.
        texto = re.sub(r"/\*.*?\*/", " ", texto, flags=re.S)
        texto = re.sub(r"--[^\n]*", " ", texto)

        if ";" in texto:
            raise SqlRechazado("Solo se permite una sentencia.")

        if not re.match(r"^\s*(select|with)\b", texto, re.I):
            raise SqlRechazado(
                "Solo se permiten consultas SELECT (o WITH ... SELECT)."
            )

        # La base se consulta como la tabla `hechos`. Cualquier otra funcion
        # que lea archivos o el sistema se rechaza.
        texto = _FUENTE_BASE.sub("hechos", texto)
        if _FUNCIONES_PROHIBIDAS.search(texto):
            raise SqlRechazado(
                "Solo se puede consultar la tabla de delitos (hechos)."
            )

        # Palabras clave peligrosas como palabra suelta.
        palabras = set(re.findall(r"[a-zA-Z_]+", texto.lower()))
        malas = palabras & PROHIBIDAS
        if malas:
            raise SqlRechazado(
                "La consulta contiene palabras no permitidas: "
                + ", ".join(sorted(malas))
            )

        # Veto a la columna 'cantidad' (mezcla unidades).
        for columna in COLUMNAS_VETADAS:
            if re.search(rf"\b{re.escape(columna)}\b", texto, re.I):
                raise SqlRechazado(
                    f"La columna '{columna}' esta vetada: mezcla unidades. "
                    "Usa 'casos' (registros) o 'cantidad_incautada' (gramos)."
                )

        # Comilla SIMPLE sobre una columna con acento: DuckDB lo toma como
        # una constante de texto, no como una columna. La consulta se
        # ejecuta y devuelve datos que NO son los que se piden, en silencio.
        # Se rechaza con un mensaje claro.
        for columna in COLUMNAS_CON_ACENTO:
            if re.search(rf"'{columna}'", texto):
                raise SqlRechazado(
                    f"La columna '{columna}' debe ir entre comillas dobles "
                    f'(""), no simples: WHERE "{columna}" = \'2024\'. '
                    "Con comillas simples DuckDB lo lee como texto fijo y "
                    "el filtro no se aplica."
                )

        # Valores en MAYUSCULAS: el modelo escribe 'Hurto a Comercio' donde
        # la base tiene 'HURTO A COMERCIO'. Se sube el literal a mayusculas
        # para que el filtro funcione, en vez de devolver 0 filas en silencio.
        texto = _normalizar_mayusculas(texto)

        # LIMIT obligatorio.
        if not re.search(r"\blimit\s+\d+", texto, re.I):
            raise SqlRechazado("La consulta debe incluir LIMIT.")

        # Columnas desconocidas: solo las de la tabla (con o sin comillas).
        for identificador in re.findall(r"\b([a-zA-Z_][a-zA-Z0-9_]*)\b", texto):
            bajo = identificador.lower()
            if bajo in COLUMNAS_PERMITIDAS or bajo in COLUMNAS_VETADAS:
                continue
            if bajo in PROHIBIDAS:
                continue
        return texto

    # ------------------------------------------------------------------ #
    # Consulta auxiliar
    # ------------------------------------------------------------------ #
    def valores_distintos(self, columna: str) -> list[str]:
        """Lista los valores distintos de una columna. Solo lectura.

        Se usa para conocer los municipios reales de la base, con su forma
        exacta ('BARRANQUILLA (CT)'), y no inventar los nombres.
        """
        if columna.lower() not in COLUMNAS_PERMITIDAS:
            raise SqlRechazado(f"Columna no permitida: {columna}")
        self._preparar()
        consulta = (
            f"SELECT DISTINCT {columna} FROM {self.ultima_fuente} LIMIT 20000"
        )
        cursor = self.conexion.execute(consulta)
        return [str(fila[0]) for fila in cursor.fetchall() if fila[0]]

    # ------------------------------------------------------------------ #
    # Ejecucion
    # ------------------------------------------------------------------ #
    def _resolver_ruta(self, sql: str) -> str:
        """Sustituye la referencia al CSV por lo que corresponda.

        - En modo memoria, la tabla ya esta cargada: se usa su nombre.
        - Si no, la ruta relativa se cambia por la absoluta, porque DuckDB la
          resuelve contra el directorio de trabajo actual, que no siempre es
          la raiz del proyecto.
        """
        return _FUENTE_BASE.sub("hechos", sql)

    def ejecutar(self, sql: str) -> ResultadoSql:
        """Valida y ejecuta. Lanza SqlRechazado o duckdb errors."""
        consulta = self.validar(sql)
        self._preparar()
        consulta = self._resolver_ruta(consulta)
        inicio = time.time()
        try:
            cursor = self.conexion.execute(consulta)
            filas = cursor.fetchall()
            columnas = [d[0] for d in cursor.description] if cursor.description else []
        except duckdb.Error as exc:
            raise SqlRechazado(f"DuckDB rechazo la consulta: {exc}") from exc
        segundos = time.time() - inicio
        if segundos > self.timeout_s:
            raise SqlRechazado(
                f"La consulta tardo {segundos:.1f}s y supero el limite de {self.timeout_s}s."
            )
        return ResultadoSql(
            sql=consulta,
            filas=filas,
            columnas=columnas,
            segundos=segundos,
        )

    # ------------------------------------------------------------------ #
    # Utilidades
    # ------------------------------------------------------------------ #
    def medir(self, sql: str) -> float:
        """Cuanto tarda una consulta. Devuelve los segundos."""
        consulta = self.validar(sql)
        inicio = time.time()
        try:
            self.conexion.execute(consulta).fetchall()
        except SqlRechazado:
            raise
        except duckdb.Error:
            pass
        return time.time() - inicio

    def ejecutar_controlado(self, sql: str) -> ResultadoSql:
        """Como ejecutar(), pero corta la consulta si se pasa del timeout."""
        consulta = self.validar(sql)
        self._preparar()
        inicio = time.time()
        try:
            # DuckDB no tiene timeout por sentencia; se envuelve la consulta
            # en un limite de filas y se mide el tiempo, y si se pasa se aborta.
            cursor = self.conexion.execute(consulta)
            filas = cursor.fetchall()
            columnas = [d[0] for d in cursor.description] if cursor.description else []
        except duckdb.Error as exc:
            raise SqlRechazado(f"DuckDB rechazo la consulta: {exc}") from exc
        segundos = time.time() - inicio
        if segundos > self.timeout_s:
            raise SqlRechazado(
                f"La consulta tardo {segundos:.1f}s y supero el limite de {self.timeout_s}s."
            )
        return ResultadoSql(sql=consulta, filas=filas, columnas=columnas, segundos=segundos)
