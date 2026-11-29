"""Importação aditiva de uma bateria para uma aula existente."""
import copy
import logging
import re
from uuid import uuid4
from fastapi import HTTPException
from pydantic import Field, ValidationError, model_validator
from app import models as m
from app.importacao_esquemas import Estrito, QuestaoImportada
from app.importacao_cursos import preparar, _validar_par
from app.teoria_html import preparar_conteudo
from app.registros_html import texto_visivel
from app.aulas import validar_conclusao

class QuestaoBateria(QuestaoImportada):
    referencia_markdown: str = Field(min_length=1, max_length=250000)

class BateriaIndividual(Estrito):
    versao: int
    tipo: str
    questoes: list[QuestaoBateria] = Field(min_length=10, max_length=10)

    @model_validator(mode='after')
    def validar_bateria(self):
        if self.versao != 1 or self.tipo not in ('MULTIPLA', 'CERTO_ERRADO'):
            raise ValueError('Versão ou tipo de bateria inválido')
        if any((q.tipo == 'CERTO_ERRADO') != (self.tipo == 'CERTO_ERRADO') for q in self.questoes):
            raise ValueError('Não misture múltipla escolha e certo/errado')
        return self

def preparar_bateria(original, convertido, mapa=None):
    try:
        BateriaIndividual.model_validate(original)
    except ValidationError as exc:
        raise HTTPException(422, [{'local': '.'.join(map(str, e['loc'])), 'mensagem': e['msg']} for e in exc.errors(include_url=False, include_context=False, include_input=False)]) from exc
    _validar_par(original, convertido, mapa=mapa, usadas=set())
    for q in convertido.get('questoes', []):
        for campo in ('referencia_markdown', 'enunciado_markdown'):
            valor = preparar_conteudo(q.get(campo, ''), 'html_v1')
            if not texto_visivel(valor, 'html_v1').strip() and not (campo == 'enunciado_markdown' and mapa is not None and '<img' in valor.lower()):
                raise HTTPException(422, f'{campo} vazio após sanitização.')
    # O mesmo pipeline de validação e sanitização da importação de cursos.
    def embrulhar(doc):
        doc = copy.deepcopy(doc)
        for q in doc['questoes']:
            q['enunciado_markdown'] = q.pop('referencia_markdown') + '\n\n' + q['enunciado_markdown']
        return {'versao':1, 'curso':{'nome':'Temporário','banca':'Banca','cargo':'Cargo','orgao':'Órgão','ano':2026,'uf':'SP','descricao_publica_markdown':'Descrição'}, 'disciplinas':[{'nome':'Disciplina','assuntos':[{'nome':'Assunto','aula_titulo':'Aula','resumos':[], 'baterias':[{'titulo':'Bateria','tipo':doc['tipo'],'questoes':doc['questoes']}]}]}]}
    try:
        return preparar(embrulhar(original), embrulhar(convertido), mapa)['disciplinas'][0]['assuntos'][0]['baterias'][0]
    except (KeyError, TypeError, AttributeError) as exc:
        raise HTTPException(422, 'Estrutura convertida inválida.') from exc

def romano(n):
    resultado = ''
    for valor, simbolo in ((1000,'M'),(900,'CM'),(500,'D'),(400,'CD'),(100,'C'),(90,'XC'),(50,'L'),(40,'XL'),(10,'X'),(9,'IX'),(5,'V'),(4,'IV'),(1,'I')):
        q, n = divmod(n, valor); resultado += simbolo * q
    return resultado

def importar_bateria(db, usuario_id, aula_id, original, convertido, mapa=None, pacote=None, storage=None, antes_commit=None):
    dados = preparar_bateria(original, convertido, mapa)
    enviados = []
    iniciou_commit = False
    conexao = db.connection()
    try:
        aula = db.query(m.Aula).filter_by(id=aula_id).with_for_update().first()
        if not aula:
            raise HTTPException(404, 'Aula não encontrada.')
        existentes = db.query(m.Bateria).filter_by(aula_id=aula_id).all()
        if len(existentes) >= 20:
            raise HTTPException(409, 'Limite de 20 baterias por aula atingido.')
        ordem = max((b.ordem or 0 for b in existentes), default=0) + 1
        titulos = {b.titulo.strip().casefold() for b in existentes}
        numero = ordem
        while ('questões ' + romano(numero)).casefold() in titulos:
            numero += 1
        titulo = 'Questões ' + romano(numero)
        if pacote:
            from app.imagens_manutencao import travar_objeto
            ids = {}
            for nome, imagem in pacote.imagens.items():
                marcador = mapa[nome]
                if marcador in ids: continue
                ident = str(uuid4()); chave = ident + '.' + imagem.extensao
                travar_objeto(db, chave); enviados.append(chave)
                storage.enviar(chave, imagem.dados, imagem.mime)
                db.add(m.ImagemTeoria(id=ident, chave=chave, autor_id=usuario_id, mime=imagem.mime, tamanho=len(imagem.dados), largura=imagem.largura, altura=imagem.altura, sha256=imagem.sha256))
                ids[marcador] = ident
            db.flush()
            def substituir(x):
                if isinstance(x, dict): return {k: substituir(v) for k,v in x.items()}
                if isinstance(x, list): return [substituir(v) for v in x]
                if isinstance(x, str): return re.sub(r'(?<=src=")/midias/imagens/([0-9a-f-]{36})(?=")', lambda z: '/midias/imagens/' + ids.get(z.group(1), z.group(1)), x)
                return x
            dados = substituir(dados)
        bat = m.Bateria(aula_id=aula_id, titulo=titulo, ordem=ordem, status='EM_ANDAMENTO', ativo=True)
        db.add(bat); db.flush()
        for ordem_q, q in enumerate(dados['questoes'], 1):
            questao = m.Questao(bateria_id=bat.id, enunciado=q['enunciado_markdown'], enunciado_formato='html_v1', comentario=q['comentario_markdown'], comentario_formato='html_v1', tipo=dados['tipo'], tipo_questao=q['tipo'], quantidade_alternativas={'MULTIPLA_4':4,'MULTIPLA_5':5,'CERTO_ERRADO':2}[q['tipo']], gabarito=q['gabarito'], ordem=ordem_q, ativo=True)
            db.add(questao); db.flush()
            for letra, valor in q['alternativas'].items():
                db.add(m.Alternativa(questao_id=questao.id, letra=letra, texto=valor, texto_formato='html_v1'))
            if mapa is not None:
                db.flush(); db.expire(questao, ['alternativas'])
                from app.imagens import sincronizar_referencias_questao
                sincronizar_referencias_questao(db, questao, usuario_id)
        db.flush(); validar_conclusao(db, bat); bat.status = 'CONCLUIDA'
        if antes_commit: antes_commit()
        iniciou_commit = True
        db.commit()
        return {'id': bat.id, 'titulo': titulo, 'ordem': ordem}
    except Exception:
        confirmavel = not iniciou_commit and not conexao.closed and not conexao.invalidated and conexao.in_transaction()
        try: db.rollback()
        except Exception: confirmavel = False
        if confirmavel:
            for chave in enviados:
                try: storage.excluir(chave)
                except Exception:
                    logging.getLogger(__name__).warning('Objeto de importação aguarda reconciliação: %s', chave)
        raise
