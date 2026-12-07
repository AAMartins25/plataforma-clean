"""Regressões em schema PostgreSQL descartável; requer o fixture de vendas."""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
import copy
import pytest
from fastapi import HTTPException
from sqlalchemy import text
from app import models as m, schemas
from app.importacao_cursos import importar
from test_cursos_comerciais_concorrencia_pg import pg, ADMIN
from test_importacao_cursos import documento


@pytest.fixture
def ambiente(pg):
    main, factory, engine, _ = pg
    with engine.begin() as conn:
        conn.execute(text('CREATE UNIQUE INDEX ux_cursos_nome_ativo_normalizado ON cursos (lower(btrim(nome))) WHERE ativo IS TRUE'))
        conn.execute(text("SELECT setval(pg_get_serial_sequence('cursos', 'id'), 1)"))
        conn.execute(text("SELECT setval(pg_get_serial_sequence('tempo_acesso_curso', 'id'), 1)"))
    return main, factory


def novo(nome):
    return schemas.CursoCreate(nome=nome, banca='Banca', cargo='Cargo', orgao='Órgão', escolaridade='Nível Médio', ano=2026, uf='PR')


def test_reimportacao_preserva_conteudo_e_chave(ambiente, documento):
    main, factory = ambiente
    doc = copy.deepcopy(documento); doc['curso']['escolaridade'] = 'Nível Médio'
    with factory() as db:
        antigo = importar(db, 2, 'chave-original-12345', doc, doc)['curso_id']
        main.excluir_curso(antigo, db, ADMIN)
        assert importar(db, 2, 'chave-original-12345', doc, doc) == {'curso_id': antigo, 'repetida': True, 'curso_inativo': True}
        novo_id = importar(db, 2, 'nova-operacao-123456', doc, doc)['curso_id']
        assert antigo != novo_id and not db.get(m.Curso, antigo).ativo
        assert db.query(m.ImportacaoCurso).count() == 2
        assert db.query(m.CursoDisciplinaPropria).filter_by(curso_id=antigo).count() == 1
        assert db.query(m.TempoAcessoCurso).filter_by(curso_id=antigo).count() == 3
        with pytest.raises(HTTPException) as exc:
            importar(db, 2, 'terceira-chave-12345', doc, doc)
        assert exc.value.status_code == 409


def test_criacao_duplicacao_edicao_reativacao(ambiente):
    main, factory = ambiente
    with factory() as db:
        db.add(m.Curso(nome='  Arquivado  ', ativo=False)); db.commit()
        velho = db.query(m.Curso).filter_by(ativo=False).one().id
        novo_id = main.criar_curso(novo('ARQUIVADO'), db, ADMIN).id
        with pytest.raises(HTTPException): main.editar_curso(velho, schemas.CursoUpdate(nome=' Arquivado ', ativo=True), db, ADMIN)
        db.rollback()
        with pytest.raises(HTTPException): main.editar_curso(1, schemas.CursoUpdate(nome=' arquivado '), db, ADMIN)
        db.rollback()
        with pytest.raises(HTTPException): main.duplicar_curso_inteiro(1, schemas.DuplicarCursoRequest(novo_nome='arquivado'), db, ADMIN)
        db.rollback()
        main.excluir_curso(novo_id, db, ADMIN)
        resultado = main.duplicar_curso_inteiro(1, schemas.DuplicarCursoRequest(novo_nome='arquivado'), db, ADMIN)
        assert resultado['novo_curso_id'] != velho
        assert db.get(m.Curso, velho).nome == '  Arquivado  '


def test_concorrencia_criacao_e_reativacao(ambiente):
    main, factory = ambiente
    with factory() as db:
        db.add(m.Curso(nome='Corrida', ativo=False)); db.commit()
        velho = db.query(m.Curso).filter_by(nome='Corrida').one().id
    barreira = Barrier(2)
    def run(reativar):
        with factory() as db:
            barreira.wait(timeout=10)
            try:
                if reativar: return main.editar_curso(velho, schemas.CursoUpdate(nome=' corrida ', ativo=True), db, ADMIN)
                return main.criar_curso(novo('CORRIDA'), db, ADMIN)
            except HTTPException as exc:
                db.rollback(); return exc.status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        resultados = list(pool.map(run, (True, False)))
    assert sum(x == 400 for x in resultados if isinstance(x, int)) == 1
    with factory() as db:
        assert db.execute(text("SELECT count(*) FROM cursos WHERE ativo IS TRUE AND lower(btrim(nome))='corrida'")).scalar_one() == 1


@pytest.mark.parametrize('outro', ['manual', 'duplicacao', 'reativacao'])
def test_importacao_concorrente_com_outros_fluxos(ambiente, documento, outro):
    main, factory = ambiente
    doc = copy.deepcopy(documento); doc['curso']['escolaridade'] = 'Nível Médio'
    if outro == 'reativacao':
        with factory() as db:
            antigo = m.Curso(nome=' IMPORTADO ', ativo=False); db.add(antigo); db.commit(); antigo_id = antigo.id
    barreira = Barrier(2)
    def executar(operacao):
        with factory() as db:
            barreira.wait(timeout=10)
            try:
                if operacao == 'importacao': return importar(db, 2, 'concorrencia-chave-0123', doc, doc)
                if outro == 'manual': return main.criar_curso(novo('importado'), db, ADMIN)
                if outro == 'duplicacao': return main.duplicar_curso_inteiro(1, schemas.DuplicarCursoRequest(novo_nome=' IMPORTADO '), db, ADMIN)
                return main.editar_curso(antigo_id, schemas.CursoUpdate(nome=' IMPORTADO ', ativo=True), db, ADMIN)
            except HTTPException as exc:
                db.rollback(); return exc.status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        resultados = list(pool.map(executar, ('importacao', outro)))
    assert sum(x in (400, 409) for x in resultados if isinstance(x, int)) == 1, resultados
    with factory() as db:
        assert db.execute(text("SELECT count(*) FROM cursos WHERE ativo IS TRUE AND lower(btrim(nome))='importado'")).scalar_one() == 1
        if db.query(m.ImportacaoCurso).count():
            cid = db.query(m.ImportacaoCurso).one().curso_id
            assert db.query(m.CursoDisciplinaPropria).filter_by(curso_id=cid).count() == 1


def test_chave_idempotente_concorrente(ambiente, documento):
    _, factory = ambiente
    doc = copy.deepcopy(documento); doc['curso']['escolaridade'] = 'Nível Médio'
    barreira = Barrier(2)
    def executar(_):
        with factory() as db:
            barreira.wait(timeout=10)
            return importar(db, 2, 'mesma-chave-concorrente', doc, doc)
    with ThreadPoolExecutor(max_workers=2) as pool:
        resultados = list(pool.map(executar, range(2)))
    assert resultados[0]['curso_id'] == resultados[1]['curso_id']
    assert sorted(x['repetida'] for x in resultados) == [False, True]
    with factory() as db:
        assert db.query(m.ImportacaoCurso).count() == 1


def test_indice_resolve_corrida_apos_duas_consultas_vazias(ambiente, documento, monkeypatch):
    import app.importacao_cursos as modulo_importacao
    from app.nomes_cursos import conflito_nome as consulta_real
    main, factory = ambiente
    doc = copy.deepcopy(documento); doc['curso']['escolaridade'] = 'Nível Médio'
    barreira = Barrier(2)
    def consultar(db, nome, excluir_id=None):
        resultado = consulta_real(db, nome, excluir_id)
        assert not resultado
        barreira.wait(timeout=10)
        return resultado
    monkeypatch.setattr(main, 'conflito_nome', consultar)
    monkeypatch.setattr(modulo_importacao, 'conflito_nome', consultar)
    def executar(tipo):
        with factory() as db:
            try:
                if tipo == 'importar': return importar(db, 2, 'chave-corrida-indice', doc, doc)
                return main.criar_curso(novo(' IMPORTADO '), db, ADMIN)
            except HTTPException as exc:
                db.rollback(); return exc.status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        resultados = list(pool.map(executar, ('importar', 'manual')))
    assert sum(x in (400, 409) for x in resultados if isinstance(x, int)) == 1, resultados
    with factory() as db:
        assert db.execute(text("SELECT count(*) FROM cursos WHERE ativo IS TRUE AND lower(btrim(nome))='importado'")).scalar_one() == 1
