"""Regra única para nomes ativos; o índice PostgreSQL garante concorrência."""
from fastapi import HTTPException
from sqlalchemy import func
from app.models import Curso

INDICE_NOME_ATIVO = "ux_cursos_nome_ativo_normalizado"


def conflito_nome(db, nome, excluir_id=None):
    consulta = db.query(Curso.id).filter(
        Curso.ativo.is_(True),
        func.lower(func.trim(Curso.nome)) == func.lower(func.trim(nome)),
    )
    if excluir_id is not None:
        consulta = consulta.filter(Curso.id != excluir_id)
    return consulta.first() is not None


def erro_nome_ativo(exc):
    return getattr(getattr(exc.orig, "diag", None), "constraint_name", None) == INDICE_NOME_ATIVO


def recusar_conflito(status_code=409):
    raise HTTPException(status_code=status_code, detail="Já existe um curso com esse nome.")
