"""Filtros por sexo, edad, zona y dia de la semana.

Se leen directamente de la pregunta, sin el modelo, y la respuesta la arma el
servidor: asi siempre dice que filtro aplico.
"""

from __future__ import annotations

import re

# columna -> {valor exacto de la base: como se dice en la respuesta}
VALORES_PERFIL = {
    "genero": {"FEMENINO": "mujeres", "MASCULINO": "hombres"},
    "edad": {"ADULTOS": "adultos", "JOVENES": "jóvenes", "MENORES": "menores"},
    "zona": {"URBANA": "zona urbana", "RURAL": "zona rural"},
    "dia": {
        "LUNES": "lunes", "MARTES": "martes", "MIERCOLES": "miércoles",
        "JUEVES": "jueves", "VIERNES": "viernes", "SABADO": "sábado",
        "DOMINGO": "domingo",
    },
}
COLUMNAS = tuple(VALORES_PERFIL)

# Valores que significan "no se anoto". No entran en las comparaciones.
SIN_DATO = {
    "genero": ("NO REPORTADO",),
    "edad": ("NO REPORTADO", "NO IDENTIFICADO"),
}
NOMBRE_COLUMNA = {"genero": "sexo", "edad": "edad", "zona": "zona", "dia": "día"}

# (patron, columna, valores). El texto ya viene en minusculas y sin tildes.
PATRONES = (
    (r"\bfin(?:es)? de semana\b", "dia", ("SABADO", "DOMINGO")),
    (r"\b(?:menor(?:es)? de edad|menores|ninos|ninas)\b", "edad", ("MENORES",)),
    (r"\b(?:jovenes|joven|adolescentes?)\b", "edad", ("JOVENES",)),
    (r"\badult[oa]s?\b", "edad", ("ADULTOS",)),
    (r"\b(?:mujer(?:es)?|femenin[ao]s?|ninas)\b", "genero", ("FEMENINO",)),
    (r"\b(?:hombres?|masculin[ao]s?)\b", "genero", ("MASCULINO",)),
    (r"\b(?:zonas? )?rural(?:es)?\b|\b(?:el|en) campo\b(?! de la cruz)", "zona", ("RURAL",)),
    (r"\b(?:zonas? )?urban[ao]s?\b", "zona", ("URBANA",)),
    (r"\blunes\b", "dia", ("LUNES",)),
    (r"\bmartes\b", "dia", ("MARTES",)),
    (r"\bmiercoles\b", "dia", ("MIERCOLES",)),
    (r"\bjueves\b", "dia", ("JUEVES",)),
    (r"\bviernes\b", "dia", ("VIERNES",)),
    (r"\bsabados?\b", "dia", ("SABADO",)),
    (r"(?<!santo )\bdomingos?\b", "dia", ("DOMINGO",)),
)

# Preguntas que piden comparar todas las opciones de una columna.
PATRONES_DE_CORTE = (
    (r"\b(?:sexos?|generos?)\b", "genero"),
    (r"\b(?:(?:rangos?|grupos?) de )?edad(?:es)?\b", "edad"),
    (r"\bzonas?\b", "zona"),
    (r"\b(?:que|cual(?:es)?(?: es)? el|por) dias?\b|\bdias? de la semana\b", "dia"),
)


def analizar(texto: str) -> tuple[dict[str, list[str]], str | None, str]:
    """(filtros, columna a comparar, pregunta sin las palabras ya leidas).

    `texto` es la pregunta en minusculas y sin tildes. Las palabras leidas se
    cambian por 'casos', para que no se confundan con un lugar o un delito.
    """
    filtros: dict[str, list[str]] = {}
    limpio = texto
    # Se busca en el texto original: 'ninas' es a la vez edad y sexo.
    for patron, columna, valores in PATRONES:
        if re.search(patron, texto):
            lista = filtros.setdefault(columna, [])
            lista.extend(v for v in valores if v not in lista)
    for patron, _, _ in PATRONES:
        limpio = re.sub(patron, " casos ", limpio)

    # Dos opciones de la misma columna ('rural o urbana') es una comparacion.
    corte = None
    for columna, lista in filtros.items():
        if len(lista) < 2:
            continue
        if columna == "dia" and not re.search(r"\b(o|vs|versus|mas|compar\w*)\b", texto):
            continue
        corte = columna
        break
    for patron, columna in PATRONES_DE_CORTE:
        if re.search(patron, limpio):
            corte = corte or columna
            limpio = re.sub(patron, " casos ", limpio)

    if filtros or corte:
        limpio = re.sub(r"\b(victimas?|contra)\b", " casos ", limpio)
    return filtros, corte, " ".join(limpio.split())


def descripcion(filtros: dict) -> str:
    """'Mujeres, zona rural, lunes'. Vacio si no hay filtros de perfil."""
    partes = []
    for columna in COLUMNAS:
        valores = filtros.get(columna)
        if not valores:
            continue
        if valores == ["SABADO", "DOMINGO"]:
            partes.append("fin de semana")
        else:
            partes.append(" y ".join(VALORES_PERFIL[columna][v] for v in valores))
    texto = ", ".join(partes)
    return texto[:1].upper() + texto[1:]
