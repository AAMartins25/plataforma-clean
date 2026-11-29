import copy
import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app import models as m
from app.importacao_bateria import importar_bateria

@pytest.fixture
def contexto():
    engine = create_engine('sqlite://')
    tabelas = [m.Curso, m.CursoDisciplinaPropria, m.CursoAssuntoProprio, m.Pasta, m.Aula, m.Bateria, m.Questao, m.Alternativa, m.TentativaBateria, m.RespostaAlunoQuestao, m.Material, m.ImagemTeoria, m.ImagemTeoriaMaterial, m.ImagemQuestao]
    m.Base.metadata.create_all(engine, tables=[x.__table__ for x in tabelas])
    db = sessionmaker(bind=engine, autoflush=False)()
    db.add(m.Aula(id=1, pasta_id=1, titulo='Aula', ordem=1, ativo=True))
    db.add(m.Bateria(id=1, aula_id=1, titulo='Questões I', ordem=1, status='CONCLUIDA', ativo=True))
    db.add(m.Questao(id=1, bateria_id=1, enunciado='Preservar', tipo='MULTIPLA', ordem=1, ativo=True))
    db.add(m.TentativaBateria(id=1, usuario_id=1, bateria_id=1, status='CONCLUIDA', percentual_acerto=80))
    db.add(m.RespostaAlunoQuestao(id=1, usuario_id=1, questao_id=1, bateria_id=1, tentativa_id=1, resposta_marcada='A', acertou=True))
    db.commit()
    yield db
    db.close(); engine.dispose()

@pytest.fixture
def documento():
    q = {'referencia_markdown':'Banca 2026', 'tipo':'MULTIPLA_4', 'enunciado_markdown':'Enunciado', 'alternativas':dict.fromkeys('ABCD','Alternativa'), 'gabarito':'A', 'comentario_markdown':'Comentário'}
    return {'versao':1, 'tipo':'MULTIPLA', 'questoes':[copy.deepcopy(q) for _ in range(10)]}

def test_importacao_e_preservacao(contexto, documento):
    convertido = copy.deepcopy(documento)
    convertido['questoes'][0]['enunciado_markdown'] = '<p><strong>Texto</strong> <u>sublinhado</u></p>'
    resultado = importar_bateria(contexto, 1, 1, documento, convertido)
    assert resultado['titulo'] == 'Questões II' and resultado['ordem'] == 2
    assert contexto.get(m.Questao, 1).enunciado == 'Preservar'
    assert contexto.get(m.TentativaBateria, 1).percentual_acerto == 80
    assert contexto.get(m.RespostaAlunoQuestao, 1).resposta_marcada == 'A'
    qs = contexto.query(m.Questao).filter_by(bateria_id=resultado['id']).all()
    assert len(qs) == 10 and 'Banca 2026' in qs[0].enunciado and '<strong>Texto</strong>' in qs[0].enunciado
    assert contexto.get(m.Bateria, resultado['id']).status == 'CONCLUIDA'

def test_rollback_falha(contexto, documento):
    def falhar(): raise RuntimeError('falha simulada')
    with pytest.raises(RuntimeError): importar_bateria(contexto, 1, 1, documento, documento, antes_commit=falhar)
    assert contexto.query(m.Bateria).count() == 1
    assert contexto.query(m.Questao).count() == 1

@pytest.mark.parametrize('alteracao', ['quantidade','mistura','gabarito','referencia','extra'])
def test_rejeita_invalidos(contexto, documento, alteracao):
    if alteracao == 'quantidade': documento['questoes'].pop()
    if alteracao == 'mistura': documento['questoes'][0].update(tipo='CERTO_ERRADO', alternativas={}, gabarito='C')
    if alteracao == 'gabarito': documento['questoes'][0]['gabarito'] = 'E'
    if alteracao == 'referencia': documento['questoes'][0]['referencia_markdown'] = ' '
    if alteracao == 'extra': documento['id'] = 1
    with pytest.raises(HTTPException): importar_bateria(contexto, 1, 1, documento, documento)
    assert contexto.query(m.Bateria).count() == 1

def test_certo_errado(contexto, documento):
    documento['tipo'] = 'CERTO_ERRADO'
    for q in documento['questoes']: q.update(tipo='CERTO_ERRADO', alternativas={}, gabarito='C')
    resultado = importar_bateria(contexto, 1, 1, documento, documento)
    assert contexto.query(m.Questao).filter_by(bateria_id=resultado['id'], tipo_questao='CERTO_ERRADO').count() == 10


def test_zip_com_imagem_e_limpeza_na_falha(contexto, documento):
    import json
    from io import BytesIO
    from zipfile import ZipFile, ZIP_DEFLATED
    from PIL import Image
    from app.pacote_curso import ler_pacote, mapa_pacote
    from app.importacao_bateria import BateriaIndividual
    imagem = BytesIO(); Image.new('RGB', (10, 10), 'red').save(imagem, 'PNG')
    documento['questoes'][0]['enunciado_markdown'] = 'Veja ![figura](imagens/a.png)'
    arquivo = BytesIO()
    with ZipFile(arquivo, 'w', ZIP_DEFLATED) as z:
        z.writestr('bateria.json', json.dumps(documento)); z.writestr('imagens/a.png', imagem.getvalue())
    bruto = arquivo.getvalue()
    pacote = ler_pacote(bruto, nome_json='bateria.json', esquema=BateriaIndividual)
    mapa = mapa_pacote(pacote, bruto)
    convertido = copy.deepcopy(documento)
    convertido['questoes'][0]['enunciado_markdown'] = f'<p>Veja <img src="/midias/imagens/{mapa["imagens/a.png"]}" alt="figura"></p>'
    class Storage:
        def __init__(self): self.objetos = set()
        def enviar(self, chave, dados, mime): self.objetos.add(chave)
        def excluir(self, chave): self.objetos.remove(chave)
    storage = Storage()
    def falhar(): raise RuntimeError('falha simulada')
    with pytest.raises(RuntimeError): importar_bateria(contexto, 1, 1, documento, convertido, mapa, pacote, storage, antes_commit=falhar)
    assert not storage.objetos and contexto.query(m.ImagemTeoria).count() == 0
    resultado = importar_bateria(contexto, 1, 1, documento, convertido, mapa, pacote, storage)
    assert len(storage.objetos) == 1 and contexto.query(m.ImagemQuestao).count() == 1
    assert '/midias/imagens/' in contexto.query(m.Questao).filter_by(bateria_id=resultado['id'], ordem=1).one().enunciado

def test_exemplo_para_work_e_valido(contexto):
    import json
    from pathlib import Path
    raiz = Path(__file__).resolve().parent.parent / 'docs' / 'importacao-baterias'
    documento = json.loads((raiz / 'exemplo.json').read_text(encoding='utf8'))
    assert (raiz / 'exemplo.json').read_text(encoding='utf8') in (raiz / 'PARA-WORK.md').read_text(encoding='utf8')
    resultado = importar_bateria(contexto, 1, 1, documento, documento)
    assert contexto.query(m.Questao).filter_by(bateria_id=resultado['id']).count() == 10
