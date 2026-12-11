"""
Proveedor del modelo: cualquier API compatible con OpenAI (OpenRouter por
defecto, Ollama en local). Todo se configura por .env; nada fijo en el codigo.

Si LLM_API_KEY esta vacia, el servidor arranca en MODO STUB: responde con el
catalogo y el SQL, sin llamar a ningun modelo. Asi el sitio funciona y se
puede probar sin credenciales.

Si el proveedor responde 429 (limite por minuto) o 503 (saturado), se prueban
los modelos de LLM_MODELOS_RESPALDO y, si todos fallan, un mensaje claro.
"""

from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any

# Configuracion desde el entorno.
BASE_URL = os.environ.get("LLM_BASE_URL", "https://openrouter.ai/api/v1").rstrip("/")
API_KEY = os.environ.get("LLM_API_KEY", "").strip()
# El slug ":free" de gpt-oss-120b ya no existe en OpenRouter (responde 404:
# "This model is unavailable for free"). El proveedor indica este slug.
MODELO = os.environ.get("LLM_MODEL", "openai/gpt-oss-120b")
TIMEOUT_S = int(os.environ.get("LLM_TIMEOUT", "20"))
MAX_TOKENS = int(os.environ.get("LLM_MAX_TOKENS", "1200"))
# Esfuerzo de razonamiento (minimal, low, medium, high). Solo se envia si
# esta definido: en Gemini cuenta para los tokens de respuesta y conviene
# bajarlo para que la respuesta quepa en LLM_MAX_TOKENS.
REASONING_EFFORT = os.environ.get("LLM_REASONING_EFFORT", "").strip()


def _leer_respaldo() -> list[str]:
    """Modelos de respaldo (separados por coma). Cada modelo de Gemini tiene
    su propio limite por minuto: si el principal responde 429 (limite) o 503
    (saturado), se prueba el siguiente."""
    texto = os.environ.get("LLM_MODELOS_RESPALDO", "gemini-3.5-flash-lite")
    return [m.strip() for m in texto.split(",") if m.strip()]


MODELOS_RESPALDO = _leer_respaldo()
# Segundos de espera antes de la segunda vuelta por los modelos.
ESPERA_REINTENTO_S = float(os.environ.get("LLM_ESPERA_REINTENTO", "4"))

# Valor de ejemplo del .env.example. Si alguien renombra el ejemplo a .env y
# se olvida de pegar su clave, esto se trata como "sin clave": el servidor
# arranca en modo stub en vez de fallar en cada pregunta con un 400.
CLAVE_DE_EJEMPLO = "pega_aqui_tu_api_key"

EN_STUB = not API_KEY or API_KEY == CLAVE_DE_EJEMPLO

MENSAJE_STUB = (
    "Modo stub: no hay LLM_API_KEY configurada, asi que no se consulto "
    "ningun modelo. La pregunta se entendio con el catalogo OKF como "
    "diccionario y la cifra salio de una consulta directa a la base."
)

MENSAJE_CLAVE_DE_EJEMPLO = (
    "El archivo .env todavia trae la clave de ejemplo "
    "('pega_aqui_tu_api_key'). Pega tu clave de Gemini en LLM_API_KEY "
    "para que el chat use el modelo."
)

MENSAJE_LIMITE = (
    "Ahora mismo hay muchas preguntas al mismo tiempo y llegue al limite "
    "por minuto. Espera un momento y vuelve a preguntar."
)
MENSAJE_SATURADO = (
    "El servicio de inteligencia artificial esta saturado en este momento. "
    "Espera un momento y vuelve a preguntar."
)


class ErrorModelo(RuntimeError):
    """Fallo al llamar al modelo."""


@dataclass
class RespuestaModelo:
    texto: str
    modelo: str
    stub: bool
    error: str | None = None


def _cargar_dotenv(ruta: Path | None = None) -> None:
    """Carga un .env simple (KEY=VALOR) sin depender de python-dotenv."""
    ruta = ruta or Path(__file__).with_name(".env")
    if not ruta.is_file():
        return
    for linea in ruta.read_text(encoding="utf-8").splitlines():
        linea = linea.strip()
        if not linea or linea.startswith("#") or "=" not in linea:
            continue
        clave, _, valor = linea.partition("=")
        clave = clave.strip()
        valor = valor.strip().strip('"').strip("'")
        os.environ.setdefault(clave, valor)


def cargar_config() -> None:
    """Carga el .env y recalcula la configuracion global."""
    global BASE_URL, API_KEY, MODELO, EN_STUB, TIMEOUT_S, MAX_TOKENS
    global REASONING_EFFORT, MODELOS_RESPALDO
    _cargar_dotenv()
    MODELOS_RESPALDO = _leer_respaldo()
    BASE_URL = os.environ.get("LLM_BASE_URL", BASE_URL).rstrip("/")
    API_KEY = os.environ.get("LLM_API_KEY", "").strip()
    MODELO = os.environ.get("LLM_MODEL", MODELO)
    TIMEOUT_S = int(os.environ.get("LLM_TIMEOUT", str(TIMEOUT_S)))
    MAX_TOKENS = int(os.environ.get("LLM_MAX_TOKENS", str(MAX_TOKENS)))
    REASONING_EFFORT = os.environ.get("LLM_REASONING_EFFORT", REASONING_EFFORT).strip()
    EN_STUB = not API_KEY or API_KEY == CLAVE_DE_EJEMPLO


def estado() -> dict[str, Any]:
    """Estado del proveedor, para GET /salud."""
    return {
        "modo": "stub" if EN_STUB else "real",
        "base_url": BASE_URL,
        "modelo": MODELO,
        "tiene_clave": bool(API_KEY),
        "timeout_s": TIMEOUT_S,
    }


class _Ocupado(Exception):
    """El modelo respondio 429 (limite) o 503 (saturado): probar otro."""

    def __init__(self, codigo: int):
        super().__init__(codigo)
        self.codigo = codigo


def llamar_modelo(mensajes: list[dict[str, str]], temperatura: float = 0.0) -> RespuestaModelo:
    """Llama al modelo. Lanza ErrorModelo si falla.

    Si el modelo principal esta en su limite por minuto (429) o saturado
    (503), prueba los de LLM_MODELOS_RESPALDO; si todos lo estan, espera
    unos segundos y da una segunda vuelta.
    """
    if EN_STUB:
        raise ErrorModelo(MENSAJE_STUB)

    modelos = [MODELO] + [m for m in MODELOS_RESPALDO if m != MODELO]
    codigos: list[int] = []
    for vuelta in range(2):
        if vuelta:
            time.sleep(ESPERA_REINTENTO_S)
        for modelo in modelos:
            try:
                return _llamar_una_vez(modelo, mensajes, temperatura)
            except _Ocupado as exc:
                codigos.append(exc.codigo)
    if 429 in codigos:
        raise ErrorModelo(MENSAJE_LIMITE)
    raise ErrorModelo(MENSAJE_SATURADO)


def _llamar_una_vez(
    modelo: str, mensajes: list[dict[str, str]], temperatura: float
) -> RespuestaModelo:
    payload = {
        "model": modelo,
        "messages": mensajes,
        "temperature": temperatura,
        "max_tokens": MAX_TOKENS,
    }
    # Solo se manda si esta definido. En Gemini cuenta para los tokens de
    # salida: bajarlo deja que la respuesta quepa en MAX_TOKENS.
    if REASONING_EFFORT:
        payload["reasoning_effort"] = REASONING_EFFORT
    url = f"{BASE_URL}/chat/completions"
    datos = json.dumps(payload).encode("utf-8")
    peticion = urllib.request.Request(
        url,
        data=datos,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {API_KEY}",
            "HTTP-Referer": "https://indecol.local",
            "X-Title": "Indecol Chat",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(peticion, timeout=TIMEOUT_S) as respuesta:
            cuerpo = json.loads(respuesta.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detalle = ""
        try:
            detalle = exc.read().decode("utf-8")[:300]
        except Exception:  # noqa: BLE001
            pass
        if exc.code in (429, 503):
            raise _Ocupado(exc.code) from exc
        raise ErrorModelo(
            f"El proveedor respondio {exc.code}: {detalle or exc.reason}"
        ) from exc
    except urllib.error.URLError as exc:
        raise ErrorModelo(
            f"No se pudo contactar al proveedor ({BASE_URL}): {exc.reason}"
        ) from exc
    except TimeoutError as exc:
        # Un modelo que no contesta a tiempo cuenta como saturado: se prueba otro.
        raise _Ocupado(503) from exc

    try:
        texto = cuerpo["choices"][0]["message"]["content"]
    except (KeyError, IndexError) as exc:
        raise ErrorModelo(f"Respuesta inesperada del modelo: {str(cuerpo)[:200]}") from exc
    return RespuestaModelo(texto=texto, modelo=modelo, stub=False)


def extraer_json(texto: str) -> dict[str, Any] | None:
    """Saca un objeto JSON de la respuesta del modelo."""
    if not texto:
        return None
    limpio = texto.strip()
    if limpio.startswith("```"):
        limpio = limpio.split("```")[1] if "```" in limpio[3:] else limpio[3:]
        if limpio.startswith("json"):
            limpio = limpio[4:]
        limpio = limpio.strip()
    try:
        return json.loads(limpio)
    except json.JSONDecodeError:
        pass
    # Busca el primer objeto JSON balanceado.
    inicio = limpio.find("{")
    if inicio == -1:
        return None
    profundidad = 0
    en_cadena = False
    escape = False
    for indice in range(inicio, len(limpio)):
        caracter = limpio[indice]
        if escape:
            escape = False
            continue
        if caracter == "\\":
            escape = True
            continue
        if caracter == '"':
            en_cadena = not en_cadena
            continue
        if en_cadena:
            continue
        if caracter == "{":
            profundidad += 1
        elif caracter == "}":
            profundidad -= 1
            if profundidad == 0:
                try:
                    return json.loads(limpio[inicio:indice + 1])
                except json.JSONDecodeError:
                    return None
    return None
