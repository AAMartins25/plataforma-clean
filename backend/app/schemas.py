from typing import Literal
from pydantic import BaseModel, Field, field_validator, StrictBool, model_validator
from pydantic.types import UUID4

UFS_CURSO = frozenset("NACIONAL REGIONAL AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split())

EscolaridadeCurso = Literal['Nível Superior', 'Nível Médio', 'Nível Fundamental', 'Nível Fundamental incompleto']

class CursoMetadados(BaseModel):
    banca: str | None = Field(default=None, max_length=255)
    cargo: str | None = Field(default=None, max_length=255)
    orgao: str | None = Field(default=None, max_length=255)
    escolaridade: EscolaridadeCurso | None = None
    ano: int | None = Field(default=None, strict=True, ge=1000, le=9999)
    uf: str | None = None

    @field_validator('banca', 'cargo', 'orgao')
    @classmethod
    def texto_metadado(cls, valor):
        if valor is None:
            return None
        valor = valor.strip()
        if not valor:
            raise ValueError('Informe um texto válido')
        return valor

    @field_validator('uf')
    @classmethod
    def uf_valida(cls, valor):
        if valor is None:
            return None
        if valor not in UFS_CURSO:
            raise ValueError('Selecione uma UF válida')
        return valor

class CursoCreate(CursoMetadados):
    model_config = {'extra': 'forbid'}
    nome: str = Field(min_length=1, max_length=255)
    ativo: bool = True
    banca: str = Field(min_length=1, max_length=255)
    cargo: str = Field(min_length=1, max_length=255)
    orgao: str = Field(min_length=1, max_length=255)
    escolaridade: EscolaridadeCurso
    ano: int = Field(strict=True, ge=1000, le=9999)
    uf: str

    @field_validator('nome')
    @classmethod
    def nome_valido(cls, valor):
        valor = valor.strip()
        if not valor:
            raise ValueError('Informe o nome do curso')
        return valor

class CursoUpdate(CursoMetadados):
    model_config = {'extra': 'forbid'}
    nome: str = Field(min_length=1, max_length=255)
    ativo: StrictBool | None = None

    _nome_valido = field_validator('nome')(classmethod(CursoCreate.nome_valido.__func__))

class CursoResponse(BaseModel):
    id: int
    nome: str
    ativo: bool

    class Config:
        from_attributes = True

class CursoAdminResponse(CursoResponse):
    escolaridade: EscolaridadeCurso | None = None
    banca: str | None = None
    cargo: str | None = None
    orgao: str | None = None
    ano: int | None = None
    uf: str | None = None
    produtor_id: int | None = None
    produtor_nome: str | None = None

class DisciplinaCreate(BaseModel):
    nome: str
    ativo: bool = True

class DisciplinaResponse(BaseModel):
    id: int
    nome: str
    ativo: bool
    disponivel_demonstracao: bool

    class Config:
        from_attributes = True

class AssuntoCreate(BaseModel):
    disciplina_id: int
    nome: str
    descricao: str | None = None
    ativo: bool = True

class AssuntoResponse(BaseModel):
    id: int
    disciplina_id: int
    nome: str
    descricao: str | None
    ativo: bool

class PastaResponse(BaseModel):
    id: int
    assunto_id: int
    tipo: str
    nome: str

class AulaCreate(BaseModel):
    pasta_id: int
    titulo: str
    descricao: str | None = None
    ordem: int = 0
    ativo: bool = True

class AulaResponse(BaseModel):
    id: int
    pasta_id: int
    titulo: str
    descricao: str | None
    ordem: int
    ativo: bool

class VideoCreate(BaseModel):
    aula_id: int
    titulo: str
    url: str = ""
    provedor: str = "YOUTUBE"
    cloudflare_uid: str | None = None
    duracao_segundos: int = 0
    transcricao: str | None = None
    ordem: int = 1
    ativo: bool = True

class VideoResponse(BaseModel):
    id: int
    aula_id: int
    titulo: str
    url: str
    provedor: str
    cloudflare_uid: str | None
    duracao_segundos: int
    transcricao: str | None
    ordem: int
    ativo: bool

class BateriaCreate(BaseModel):
    aula_id: int
    titulo: str
    ordem: int = 1
    status: str = "EM_ANDAMENTO"
    ativo: bool = True

class BateriaResponse(BaseModel):
    id: int
    aula_id: int
    titulo: str
    ordem: int
    ativo: bool

class AlternativaConteudo(BaseModel):
    letra: str
    texto: str
    texto_formato: str | None = None


class QuestaoCreate(BaseModel):
    bateria_id: int
    enunciado: str
    enunciado_formato: str | None = None
    comentario_formato: str | None = None
    tipo: str
    ordem: int = 1
    ativo: bool = True

    tipo_questao: str | None = None
    quantidade_alternativas: int | None = None
    gabarito: str | None = None
    comentario: str | None = None
    alternativas: list[AlternativaConteudo] | None = None


class AlternativaCreate(BaseModel):
    letra: str  # "A"..."E"
    texto: str
    texto_formato: str | None = None
    comentario: str | None = None  # comentário por alternativa (opcional)


class ComentarioGeralCreate(BaseModel):
    texto: str

from typing import Optional

class Sprint10Create(BaseModel):
    bateria_id: Optional[int] = None
    tipo: str  # "MULTIPLA" ou "CERTO_ERRADO"
    enunciados: Optional[list[str]] = None


class MaterialCreate(BaseModel):
    aula_id: int
    tipo: str  # "PDF", "LINK", "TEXTO"
    titulo: str
    url: str | None = None
    conteudo: str | None = None
    conteudo_formato: str | None = None
    ordem: int = 1
    ativo: bool = True


from pydantic import BaseModel, EmailStr, Field, field_validator

class UsuarioCreate(BaseModel):
    nome: str
    email: EmailStr
    cpf: str
    telefone: str
    senha: str = Field(
        min_length=4,
        max_length=23
    )

    @field_validator("senha")
    @classmethod
    def validar_senha(cls, senha: str) -> str:
        if not any(
            caractere.isupper()
            for caractere in senha
        ):
            raise ValueError(
                "A senha deve conter ao menos uma letra maiúscula."
            )

        if not any(
            caractere.isdigit()
            for caractere in senha
        ):
            raise ValueError(
                "A senha deve conter ao menos um número."
            )

        return senha

class UsuarioResponse(BaseModel):
    id: int
    nome: str
    email: EmailStr
    cpf: str
    telefone: str
    ativo: bool
    is_admin: StrictBool
    tipo_admin: str | None = None

    @model_validator(mode="after")
    def validar_administracao(self):
        from app.admin_intermediario import combinacao_valida
        if not combinacao_valida(self.is_admin, self.tipo_admin):
            raise ValueError("Combinação administrativa inválida")
        return self

    perfil_inicial: str
    is_vendedor: bool = False
    is_aluno: bool = False
    tem_cursos: bool = False

    class Config:
        from_attributes = True

class UsuarioUpdateMe(BaseModel):
    nome: str
    email: EmailStr
    cpf: str
    telefone: str
    senha: str | None = None

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

from datetime import datetime, date
from typing import Optional

class AcessoCursoCreate(BaseModel):
    usuario_id: int
    curso_id: int
    ativo: bool = True
    data_fim: datetime
    chave_idempotencia: str | None = Field(default=None, min_length=16, max_length=64, pattern=r'^[A-Za-z0-9_-]+$')
    contratacao_id: int | None = Field(default=None, gt=0)

class AcessoCursoResponse(BaseModel):
    id: int
    curso_id: int
    nome_curso: str
    ativo: bool
    data_inicio: datetime
    data_fim: Optional[datetime] = None
    renovacao_disponivel: bool = False
    contratacoes: list[dict] = []
    demonstracoes: list[dict] = []

class ProgressoAulaResponse(BaseModel):
    id: int
    usuario_id: int
    pasta_id: int
    aula_id: int
    concluida: bool
    data_conclusao: datetime

    class Config:
        from_attributes = True

class RecuperarSenhaRequest(BaseModel):
    login: str

class RedefinirSenhaRequest(BaseModel):
    token: str

    nova_senha: str = Field(
        min_length=4,
        max_length=23
    )

    @field_validator("nova_senha")
    @classmethod
    def validar_nova_senha(
        cls,
        senha: str
    ) -> str:
        if not any(
            caractere.isupper()
            for caractere in senha
        ):
            raise ValueError(
                "A senha deve conter ao menos uma letra maiúscula."
            )

        if not any(
            caractere.isdigit()
            for caractere in senha
        ):
            raise ValueError(
                "A senha deve conter ao menos um número."
            )

        return senha

class AtendimentoCreate(BaseModel):
    assunto: str
    mensagem: str

class AtendimentoResponse(BaseModel):
    id: int
    usuario_id: int
    assunto: str
    mensagem: str
    status: str
    resposta_admin: str | None = None
    criado_em: datetime

    class Config:
        from_attributes = True

class CursoDisciplinaPropriaCreate(BaseModel):
    curso_id: int
    nome: str
    ativo: bool = True
    ordem: int = 1


class CursoDisciplinaPropriaUpdate(BaseModel):
    nome: str | None = None
    ativo: bool | None = None
    ordem: int | None = None


class CursoDisciplinaPropriaResponse(BaseModel):
    id: int
    curso_id: int
    nome: str
    ativo: bool
    ordem: int
    bloqueada: bool = False

    class Config:
        from_attributes = True

class CursoAssuntoProprioCreate(BaseModel):
    curso_disciplina_propria_id: int
    nome: str
    descricao: str | None = None
    ativo: bool = True
    ordem: int = 1


class CursoAssuntoProprioUpdate(BaseModel):
    nome: str | None = None
    descricao: str | None = None
    ativo: bool | None = None
    ordem: int | None = None


class CursoAssuntoProprioResponse(BaseModel):
    id: int
    curso_disciplina_propria_id: int
    nome: str
    descricao: str | None = None
    ativo: bool
    ordem: int

    class Config:
        from_attributes = True

class AulaUpdate(BaseModel):
    titulo: str | None = None
    descricao: str | None = None
    ordem: int | None = None
    ativo: bool | None = None

class RespostaAlunoQuestaoCreate(BaseModel):
    questao_id: int
    bateria_id: int
    resposta: str | None = None
    dificuldade: str | None = None


class RespostaAlunoQuestaoResponse(BaseModel):
    id: int
    usuario_id: int
    questao_id: int
    bateria_id: int
    resposta: str | None = None
    dificuldade: str | None = None
    respondida: bool
    finalizada: bool
    em_revisao: bool
    acertou: bool | None = None

    class Config:
        from_attributes = True

class RespostaQuestaoAlunoCreate(BaseModel):
    questao_id: int
    resposta_marcada: str
    dificuldade: str | None = None
    rever: bool = False


class ConcluirBateriaCreate(BaseModel):
    bateria_id: int
    respostas: list[RespostaQuestaoAlunoCreate]
    contratacao_id: int | None = None
    demonstracao_id: int | None = None


class TentativaBateriaResponse(BaseModel):
    id: int
    usuario_id: int
    bateria_id: int
    status: str
    percentual_acerto: int

    class Config:
        from_attributes = True

class QuestaoPraticaMarcacaoAlunoCreate(BaseModel):
    dificuldade_marcada: Optional[str] = None
    acertou: Optional[bool] = None

class QuestaoPraticaMarcacaoAlunoResponse(BaseModel):
    id: int
    usuario_id: int
    questao_id: int
    dificuldade_marcada: Optional[str]
    acertou: Optional[bool]

    class Config:
        from_attributes = True

class ContextoQuestaoPraticaRequest(BaseModel):
    model_config = {"extra": "forbid"}
    contratacao_id: int | None = Field(default=None, gt=0)
    demonstracao_id: int | None = Field(default=None, gt=0)
    filtros: list[str] = Field(default_factory=lambda: ["TODAS"], max_length=6)

    @field_validator("filtros")
    @classmethod
    def validar_filtros(cls, valores):
        validos = {"TODAS", "DIFICIL", "MEDIA", "FACIL", "ERREI", "REVER"}
        if any(v not in validos for v in valores):
            raise ValueError("Filtro inválido")
        return ["TODAS"] if not valores or "TODAS" in valores else sorted(set(valores))


class ProximaQuestaoPraticaRequest(ContextoQuestaoPraticaRequest):
    ids_questoes_sessao: list[int] | None = Field(default=None, max_length=10000)

    @field_validator("ids_questoes_sessao")
    @classmethod
    def validar_ids(cls, valores):
        if valores is not None and any(v <= 0 for v in valores):
            raise ValueError("IDs devem ser positivos")
        return sorted(set(valores)) if valores is not None else None


class ResponderQuestaoPraticaRequest(ContextoQuestaoPraticaRequest):
    resposta_marcada: str
    dificuldade_marcada: str
    rever: bool = False
    token_sessao: str

    @field_validator("resposta_marcada")
    @classmethod
    def validar_resposta(cls, valor):
        valor = valor.strip().upper()
        if valor not in {"A", "B", "C", "D", "E", "NAO_SEI"}:
            raise ValueError("Resposta inválida")
        return valor

    @field_validator("dificuldade_marcada")
    @classmethod
    def validar_dificuldade(cls, valor):
        if valor not in {"FACIL", "MEDIA", "DIFICIL"}:
            raise ValueError("Dificuldade inválida")
        return valor


class QuestaoPraticaAlternativaResponse(BaseModel):
    id: int
    letra: str
    texto: str


class QuestaoPraticaResponse(BaseModel):
    id: int
    curso_assunto_proprio_id: int
    tipo: str
    enunciado: str
    alternativas: list[QuestaoPraticaAlternativaResponse]


class ProximaQuestaoPraticaResponse(BaseModel):
    numero_questao: int
    ciclo: int
    filtro: str
    ids_questoes_sessao: list[int]
    token_sessao: str
    questao: QuestaoPraticaResponse


class ResultadoQuestaoPraticaResponse(BaseModel):
    questao_id: int
    acertou: bool | None
    nao_soube: bool
    gabarito: str
    comentario: str | None
    dificuldade_marcada: str
    rever: bool
    ciclo: int
    filtro: str


class DisponibilidadeFiltroPratica(BaseModel):
    habilitado: bool
    quantidade: int


class QuestaoPraticaAlternativaCreate(BaseModel):
    letra: str
    texto: str
    correta: bool = False

class QuestaoPraticaAdminCreate(BaseModel):
    curso_assunto_proprio_id: int
    tipo: str
    enunciado: str
    gabarito: str
    comentario: Optional[str] = None
    ativo: bool = True
    alternativas: Optional[list[QuestaoPraticaAlternativaCreate]] = None

class QuestaoPraticaAdminUpdate(BaseModel):
    tipo: str
    enunciado: str
    gabarito: Optional[str] = None
    comentario: Optional[str] = None
    ativo: bool = True
    alternativas: Optional[list[QuestaoPraticaAlternativaCreate]] = None

class DuplicarCursoRequest(BaseModel):
    novo_nome: str

class CopiarDisciplinaRequest(BaseModel):
    curso_destino_id: int

class CopiarAssuntoRequest(BaseModel):
    disciplina_destino_id: int

class VendedorCreate(BaseModel):
    nome: str
    cpf_cnpj: Optional[str] = None
    data_nascimento: Optional[date] = None
    email: Optional[str] = None
    telefone: Optional[str] = None
    senha: str = Field(
        min_length=8,
        max_length=64
    )
    estado_uf: Optional[str] = None
    cidade: Optional[str] = None


class VendedorUpdate(BaseModel):
    nome: Optional[str] = None
    cpf_cnpj: Optional[str] = None
    data_nascimento: Optional[date] = None
    email: Optional[str] = None
    telefone: Optional[str] = None
    estado_uf: Optional[str] = None
    cidade: Optional[str] = None
    ativo: Optional[bool] = None


class VendedorResponse(BaseModel):
    id: int
    nome: str
    cpf_cnpj: Optional[str] = None
    data_nascimento: Optional[date] = None
    email: Optional[str] = None
    telefone: Optional[str] = None
    estado_uf: Optional[str] = None
    cidade: Optional[str] = None
    ativo: bool
    usuario_id: Optional[int] = None
    descredenciado_em: Optional[datetime] = None

    class Config:
        from_attributes = True

class VendedorVincularUsuarioRequest(BaseModel):
    usuario_id: Optional[int] = None

class QRCodeCreate(BaseModel):
    quantidade: int = 1


class QRCodeVincularVendedorRequest(BaseModel):
    vendedor_id: Optional[int] = None


class QRCodeResponse(BaseModel):
    id: int
    codigo: str
    vendedor_id: Optional[int] = None
    ativo: bool

    class Config:
        from_attributes = True

class CupomDescontoGerarRequest(BaseModel):
    quantidade: int


class CupomDescontoVincularVendedorRequest(BaseModel):
    vendedor_id: Optional[int] = None


class CupomDescontoResponse(BaseModel):
    id: int
    codigo: str
    vendedor_id: Optional[int] = None
    percentual_desconto: int
    ativo: bool

    class Config:
        from_attributes = True

class ValidarCupomRequest(BaseModel):
    codigo_cupom: str


class ValidarCupomResponse(BaseModel):
    valido: bool
    codigo_cupom: str
    percentual_desconto: int
    vendedor_id: Optional[int] = None

class VendedorExistenteCreate(BaseModel):
    telefone: Optional[str] = None
    cpf_cnpj: Optional[str] = None
    data_nascimento: Optional[date] = None
    estado_uf: Optional[str] = None
    cidade: Optional[str] = None

class ReembolsoPixManualCreate(BaseModel):
    valor_cents: int
    referencia_comprovante: str

    @field_validator("valor_cents")
    @classmethod
    def validar_valor(cls, valor):
        if valor <= 0:
            raise ValueError("O valor do reembolso deve ser positivo")
        return valor

    @field_validator("referencia_comprovante")
    @classmethod
    def validar_comprovante(cls, referencia):
        referencia = referencia.strip()

        if not referencia:
            raise ValueError(
                "A referência do comprovante é obrigatória"
            )

        return referencia

class ContestacaoPagamentoCreate(BaseModel):
    pagamento_id: int
    mp_dispute_id: Optional[str] = None
    motivo: Optional[str] = None
    valor_cents: int


class ContestacaoDevolucaoConfirmadaCreate(BaseModel):
    referencia_devolucao: str


class RespostaRevisaoCreate(BaseModel):
    questao_id: int
    resposta_marcada: str
    dificuldade: str | None = None
    rever: bool = False

class RespostasBateriaRevisaoCreate(BaseModel):
    respostas: list[RespostaRevisaoCreate]


class AnotacaoTexto(BaseModel):
    texto: str
    texto_formato: str = "texto_puro"

    @model_validator(mode="after")
    def validar_registro(self):
        from app.registros_html import preparar_registro
        self.texto = preparar_registro(self.texto, self.texto_formato)
        return self


class AnotacaoQuestaoCreate(AnotacaoTexto):
    questao_id: int = Field(gt=0)
    bateria_id: int = Field(gt=0)
    tentativa_id: int = Field(gt=0)
    contratacao_id: int | None = Field(default=None, gt=0)
    demonstracao_id: int | None = Field(default=None, gt=0)


class MensagemProfessorTexto(AnotacaoTexto):
    pass


class ConversaProfessorCreate(MensagemProfessorTexto):
    questao_id: int = Field(gt=0)
    bateria_id: int = Field(gt=0)
    tentativa_id: int = Field(gt=0)
    contratacao_id: int | None = Field(default=None, gt=0)
    demonstracao_id: int | None = Field(default=None, gt=0)


class ReformularConversaProfessor(MensagemProfessorTexto):
    model_config = {"extra": "forbid"}
    operacao_id: UUID4
    estado_conversa: str = Field(pattern=r"^[0-9a-f]{64}$")
    confirmado: StrictBool

    @field_validator("confirmado")
    @classmethod
    def exigir_confirmacao_expressa(cls, value):
        if value is not True:
            raise ValueError("A reformulação exige confirmação expressa")
        return value
