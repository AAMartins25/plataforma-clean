"""Testes somente em PostgreSQL descartável explicitamente informado."""
import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from app import models as m
from app.importacao_bateria import importar_bateria
from test_importacao_bateria_individual import documento

@pytest.fixture
def fabrica():
    socket = os.environ.get('BATERIA_TEST_SOCKET')
    if not socket:
        pytest.skip('Informe o socket de PostgreSQL descartável')
    base = create_engine('postgresql+psycopg://postgres@/bateria_teste', connect_args={'host': socket})
    esquema = 'bateria_' + uuid.uuid4().hex
    with base.begin() as c: c.execute(text('CREATE SCHEMA ' + esquema))
    engine = create_engine('postgresql+psycopg://postgres@/bateria_teste', connect_args={'host': socket, 'options': '-csearch_path=' + esquema + ' -clock_timeout=10000'})
    try:
        m.Base.metadata.create_all(engine)
        factory = sessionmaker(bind=engine, autoflush=False)
        with factory() as db:
            db.add(m.Usuario(id=1, nome='Teste', email='teste@local', senha_hash='x', cpf='1', telefone='0'))
            db.flush()
            db.add(m.Curso(id=1, nome='Curso'))
            db.flush()
            db.add(m.CursoDisciplinaPropria(id=1, curso_id=1, nome='D', ordem=1, ativo=True))
            db.flush()
            db.add(m.CursoAssuntoProprio(id=1, curso_disciplina_propria_id=1, nome='A', ordem=1, ativo=True))
            db.flush()
            db.add(m.Pasta(id=1, curso_assunto_proprio_id=1, nome='Pasta', tipo='TEORIA'))
            db.flush()
            db.add(m.Aula(id=1, pasta_id=1, titulo='Aula', ordem=1, ativo=True))
            db.flush()
            db.add(m.Bateria(id=1, aula_id=1, titulo='Questões I', ordem=1, status='CONCLUIDA', ativo=True))
            db.flush()
            db.add(m.Questao(id=1, bateria_id=1, enunciado='Original', tipo='MULTIPLA', ordem=1, ativo=True))
            db.flush()
            db.add(m.TentativaBateria(id=1, usuario_id=1, bateria_id=1, status='CONCLUIDA', percentual_acerto=80))
            db.flush()
            db.add(m.RespostaAlunoQuestao(id=1, usuario_id=1, questao_id=1, bateria_id=1, tentativa_id=1, resposta_marcada='A', acertou=True))
            db.flush()
            db.commit()
            # IDs explícitos no cenário preexistente não avançam sequences no PostgreSQL.
            for tabela in ('baterias','questoes'):
                db.execute(text(f"SELECT setval(pg_get_serial_sequence('{tabela}', 'id'), 1)"))
            db.commit()
        yield factory
    finally:
        engine.dispose()
        with base.begin() as c: c.execute(text('DROP SCHEMA ' + esquema + ' CASCADE'))
        base.dispose()

def verificar_existentes(db):
    assert db.get(m.Bateria, 1).titulo == 'Questões I'
    assert db.get(m.Questao, 1).enunciado == 'Original'
    assert db.get(m.TentativaBateria, 1).percentual_acerto == 80
    assert db.get(m.RespostaAlunoQuestao, 1).resposta_marcada == 'A'

def test_falha_e_numero_automatico(fabrica, documento):
    with fabrica() as db:
        def falhar(): raise RuntimeError('falha simulada')
        with pytest.raises(RuntimeError): importar_bateria(db, 1, 1, documento, documento, antes_commit=falhar)
        assert db.query(m.Bateria).count() == 1 and db.query(m.Questao).count() == 1
        verificar_existentes(db)
        a = importar_bateria(db, 1, 1, documento, documento)
        b = importar_bateria(db, 1, 1, documento, documento)
        assert [(a['titulo'], a['ordem']), (b['titulo'], b['ordem'])] == [('Questões II', 2), ('Questões III', 3)]
        assert db.query(m.Questao).count() == 21
        verificar_existentes(db)

def test_importacoes_concorrentes(fabrica, documento):
    barreira = Barrier(2)
    def executar(_):
        with fabrica() as db:
            barreira.wait(timeout=10)
            return importar_bateria(db, 1, 1, documento, documento)
    with ThreadPoolExecutor(max_workers=2) as executor:
        resultados = list(executor.map(executar, range(2)))
    assert sorted((r['ordem'], r['titulo']) for r in resultados) == [(2, 'Questões II'), (3, 'Questões III')]
    with fabrica() as db:
        assert db.query(m.Bateria).count() == 3 and db.query(m.Questao).count() == 21
        verificar_existentes(db)

def test_http_json_zip_e_permissoes(fabrica, documento, monkeypatch):
    import asyncio
    import copy
    import json
    from io import BytesIO
    from zipfile import ZipFile, ZIP_DEFLATED
    from types import SimpleNamespace
    import httpx2 as httpx
    from PIL import Image
    from test_questoes_pratica_patch import carregar_main_isolado
    import app.imagens_storage
    from app.pausa_financeira import metadata, controle, agora
    class Storage:
        def __init__(self): self.objetos = {}
        def enviar(self, chave, dados, mime): self.objetos[chave] = dados
        def excluir(self, chave): self.objetos.pop(chave, None)
    storage = Storage()
    monkeypatch.setattr(app.imagens_storage, 'obter_storage_imagens', lambda: storage)
    engine = fabrica.kw['bind']
    metadata.create_all(engine)
    with engine.begin() as c:
        c.execute(controle.insert().values(id=1, modo='NORMAL', geracao=0, alterado_em=agora(), motivo='teste'))
    with carregar_main_isolado(fabrica, engine) as main:
        main.app.dependency_overrides[main.get_usuario_atual] = lambda: SimpleNamespace(id=1, is_admin=True, tipo_admin='admin_geral')
        async def executar():
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app), base_url='http://isolado') as client:
                original = json.dumps(documento, ensure_ascii=False)
                arquivos = {'arquivo':('bateria.json', original, 'application/json'), 'convertido':('convertido.json', original, 'application/json')}
                r = await client.post('/admin/importacoes/baterias/1', files=arquivos)
                assert r.status_code == 200, r.text
                assert r.json()['titulo'] == 'Questões II'
                invalido = copy.deepcopy(documento); invalido['questoes'].pop()
                r = await client.post('/admin/importacoes/baterias/1', files={'arquivo':('bateria.json',json.dumps(invalido),'application/json'), 'convertido':('convertido.json',json.dumps(invalido),'application/json')})
                assert r.status_code == 422
                img = BytesIO(); Image.new('RGB',(10,10),'red').save(img,'PNG')
                zipdoc = copy.deepcopy(documento); zipdoc['questoes'][0]['enunciado_markdown'] = 'Veja ![figura](imagens/a.png)'
                pacote = BytesIO()
                with ZipFile(pacote,'w',ZIP_DEFLATED) as z:
                    z.writestr('bateria.json',json.dumps(zipdoc)); z.writestr('imagens/a.png',img.getvalue())
                bruto = pacote.getvalue()
                r = await client.post('/admin/importacoes/baterias/pacote/preparar',files={'arquivo':('bateria.zip',bruto,'application/zip')})
                assert r.status_code == 200, r.text
                mapa = r.json()['imagens']; convertido = copy.deepcopy(zipdoc)
                convertido['questoes'][0]['enunciado_markdown'] = f'<p>Veja <img src="/midias/imagens/{mapa["imagens/a.png"]}" alt="figura"></p>'
                r = await client.post('/admin/importacoes/baterias/1', files={'arquivo':('bateria.zip',bruto,'application/zip'), 'convertido':('convertido.json',json.dumps(convertido),'application/json')})
                assert r.status_code == 200, r.text
                assert r.json()['titulo'] == 'Questões III' and len(storage.objetos) == 1
                main.app.dependency_overrides[main.get_usuario_atual] = lambda: SimpleNamespace(id=1,is_admin=False,tipo_admin=None)
                r = await client.post('/admin/importacoes/baterias/1',files=arquivos)
                assert r.status_code == 403
        asyncio.run(executar())
        with fabrica() as db:
            assert db.query(m.Bateria).count() == 3 and db.query(m.Questao).count() == 21
            assert db.query(m.ImagemQuestao).count() == 1
            verificar_existentes(db)
