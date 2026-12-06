"""Confere os arquivos de dados antes de publicar: python validar.py"""
import json, re, sys
from datetime import date
from pathlib import Path

raiz = Path(__file__).parent
tags = json.loads((raiz / "data/tags.json").read_text(encoding="utf-8"))
fichas = json.loads((raiz / "data/fichas.json").read_text(encoding="utf-8"))
erros = []

ids_tags = [t["id"] for t in tags]
ids_fichas = [f["id"] for f in fichas]
for nome, ids in (("tag", ids_tags), ("ficha", ids_fichas)):
    erros += [f"{nome} com id repetido: {i}" for i in sorted(set(ids)) if ids.count(i) > 1]
for t in tags:
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", t["cor"]):
        erros.append(f"tag {t['id']}: cor deve ter o formato #rrggbb")
for f in fichas:
    try:
        date.fromisoformat(f["data"])
    except ValueError:
        erros.append(f"ficha {f['id']}: data deve ser AAAA-MM-DD")
    paginas = f.get("paginas")
    if paginas is not None:
        if len(paginas) < 2:
            erros.append(f"ficha {f['id']}: um bloco precisa de pelo menos 2 páginas")
        if "verso" in f:
            erros.append(f"ficha {f['id']}: bloco não pode ter verso")
    for imagem in paginas if paginas is not None else [f.get("imagem", "")]:
        if not (imagem and (raiz / imagem).is_file()):
            erros.append(f"ficha {f['id']}: imagem não encontrada: {imagem}")
    if "verso" in f and not (raiz / f["verso"]).is_file():
        erros.append(f"ficha {f['id']}: verso não encontrado: {f['verso']}")
    for r in f.get("relacionadas", []):
        if r not in ids_fichas or r == f["id"]:
            erros.append(f"ficha {f['id']}: relação inválida: {r}")
    erros += [f"ficha {f['id']}: tag inexistente: {t}" for t in f["tags"] if t not in ids_tags]

print("\n".join(erros) or f"OK: {len(fichas)} fichas, {len(tags)} tags.")
sys.exit(1 if erros else 0)
