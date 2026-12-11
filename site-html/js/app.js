// js/app.js
// Compatibilidade restrita à Home com HTML anterior mantido em cache.
// O catálogo não possui mais controle de expansão; o CSS também oculta o SVG
// legado antes da primeira pintura, enquanto este código remove o controle.
if (document.body?.classList?.contains("home-page")) {
  document.querySelectorAll('.home-header .home-nav-center .home-icon-btn > span').forEach(texto => texto.remove());
  const catalogo = document.querySelector(".home-cursos-disponiveis-card");
  catalogo?.querySelectorAll(".home-cursos-toggle-icon").forEach(icone => icone.remove());
  catalogo?.querySelectorAll(".home-cursos-toggle").forEach(controle => {
    controle.classList.replace("home-cursos-toggle", "home-cursos-heading");
    for (const atributo of ["role", "tabindex", "aria-expanded", "aria-controls", "onclick", "onkeydown"]) {
      controle.removeAttribute(atributo);
    }
  });
  catalogo?.querySelector("#area_cursos_disponiveis")?.style.removeProperty("display");
}

const API_BASE = "https://plataforma-quality-backend.onrender.com";

// HTMLs mantidos em cache podem anteceder a inclusão de sessao.js no <head>.
// Resolve a dependência a partir deste app.js, inclusive nas páginas /admin/.
const origemScriptsCompartilhados = document.currentScript?.src;
let carregamentoSessao;
function carregarSessao() {
  if (window.Sessao) return Promise.resolve(window.Sessao);
  if (!carregamentoSessao) {
    carregamentoSessao = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL("sessao.js", origemScriptsCompartilhados).href;
      script.onload = () => {
        if (!window.Sessao) {
          reject(new Error("Não foi possível inicializar a sessão. Atualize a página."));
          return;
        }
        // O mesmo HTML antigo também não declara o cabeçalho acessível.
        const possuiCabecalho = Array.from(document.scripts).some(el =>
          el.src && new URL(el.src).pathname === new URL("cabecalho.js", origemScriptsCompartilhados).pathname);
        if (!possuiCabecalho) {
          const cabecalho = document.createElement("script");
          cabecalho.src = new URL("cabecalho.js", origemScriptsCompartilhados).href;
          document.head.appendChild(cabecalho);
        }
        resolve(window.Sessao);
      };
      script.onerror = () => reject(new Error("Não foi possível carregar a sessão. Atualize a página."));
      document.head.appendChild(script);
    });
  }
  return carregamentoSessao;
}

// Compatível com HTML em cache que ainda não declara juridico.js.
const origemModuloJuridico = document.currentScript?.src;
let carregamentoJuridico;
function carregarJuridico() {
  if (window.Juridico?.payload && window.Juridico?.erro) return Promise.resolve(window.Juridico);
  if (!carregamentoJuridico) {
    carregamentoJuridico = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const prazo = setTimeout(falhar, 10000);
      function falhar() {
        clearTimeout(prazo);
        script.remove?.();
        reject(new Error("Não foi possível carregar os documentos jurídicos. Tente novamente."));
      }
      try { script.src = new URL("juridico.js?v=aceite-3", origemModuloJuridico).href; }
      catch { falhar(); return; }
      script.onload = () => {
        if (!window.Juridico?.payload || !window.Juridico?.erro) return falhar();
        clearTimeout(prazo);
        resolve(window.Juridico);
      };
      script.onerror = falhar;
      document.head.appendChild(script);
    }).catch(err => { carregamentoJuridico = null; throw err; });
  }
  return carregamentoJuridico;
}

async function obterAceiteJuridico() {
  const selecao = document.querySelector("input[name='tipo_acesso']:checked")?.value;
  const juridico = await carregarJuridico();
  const aceite = await juridico.payload();
  if (selecao !== document.querySelector("input[name='tipo_acesso']:checked")?.value) {
    juridico.limpar?.();
    throw new Error("A seleção mudou. Confira a opção de acesso e tente novamente.");
  }
  return aceite;
}

async function tratarErroJuridico(err) {
  try { await window.Juridico?.erro?.(err); }
  catch (falhaConsulta) { return falhaConsulta; }
  return err;
}

// helpers
function qs(name) {
  return new URLSearchParams(window.location.search).get(name);
}

async function apiGet(path) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url);
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Erro ${res.status} em ${url}\n${txt}`);
  }
  return res.json();
}

// ======= AUTH HELPERS =======

function getToken() {
  return localStorage.getItem("access_token");
}

function setToken(token) {
  if (window.Sessao) return Sessao.definirToken(token);
  const origem = { token: getToken(), generation: localStorage.getItem("auth_generation") };
  return carregarSessao().then(sessao => {
    if (sessao.mesma(origem)) return sessao.definirToken(token);
  });
}

function clearToken() {
  if (window.Sessao) return Sessao.encerrar();
  const origem = { token: getToken(), generation: localStorage.getItem("auth_generation") };
  return carregarSessao().then(sessao => sessao.encerrar(origem));
}

// GET com Bearer token
async function apiGetAuth(path) {
  if (window.AdminAcesso && !(await AdminAcesso.exigir())) throw new Error("Acesso administrativo negado");
  if (!window.Sessao) await carregarSessao();
  const token = getToken();
  if (!token) throw new Error("Você não está logado. Faça login novamente.");

  const res = await Sessao.fetch(`${API_BASE}${path}`, {
    headers: {
      "Authorization": `Bearer ${token}`
    }
  });

  if (!res.ok) {
    const txt = await res.text();
    throw Object.assign(new Error(txt || `Erro HTTP ${res.status}`), { status: res.status });
  }
  return res.json();
}

function erroApiCompra(txt, status) {
  let detalhe = txt;
  try { detalhe = JSON.parse(txt).detail ?? txt; } catch (_) {}
  const erro = new Error(typeof detalhe === "string" ? detalhe : detalhe.mensagem || `Erro HTTP ${status}`);
  erro.detail = detalhe;
  erro.status = status;
  return erro;
}

function tratarErroCompra(erro) {
  const detalhe = erro?.detail;
  if (detalhe?.codigo !== "USE_RENOVACAO") return false;
  window.location.replace(`checkout.html?curso_id=${encodeURIComponent(detalhe.curso_id)}&renovacao=1&contratacao_id=${encodeURIComponent(detalhe.contratacao_id)}&origem=cursos`);
  return true;
}

let versaoValidacaoCupom = 0;
function invalidarCupomDigitado() {
  window.Juridico?.limpar();
  versaoValidacaoCupom++;
  cupomAplicadoCursoInfo = null;
  const resumo = document.getElementById("resumoCupomDesconto");
  const msg = document.getElementById("msgCupomDesconto");
  if (resumo) resumo.style.display = "none";
  if (msg) msg.textContent = "";
  if (dadosCursoInfo) salvarEstadoCompraCursoInfo();
}

// POST com Bearer token
async function apiPostAuth(path, body, opcoes = {}) {
  if (window.AdminAcesso && !(await AdminAcesso.exigir())) throw new Error("Acesso administrativo negado");
  // Checkout inline de HTML antigo também passa por aqui. O sinalizador só evita
  // consulta duplicada de chamadas já conferidas; nunca é enviado ao backend.
  if (path === "/checkout/mercadopago" && !opcoes.politicaConferida && getToken()) {
    body = {...body, ...await obterAceiteJuridico()};
  }
  if (!window.Sessao) await carregarSessao();
  const token = getToken();
  if (!token) throw new Error("Você não está logado. Faça login novamente.");

  const res = await Sessao.fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify(body || {})
  });

  if (!res.ok) {
    const txt = await res.text();
    throw erroApiCompra(txt, res.status);
  }
  return res.json();
}

// POST público, sem Bearer token
async function apiPost(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body || {})
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(
      txt || `Erro HTTP ${res.status}`
    );
  }

  return res.json();
}

async function aplicarCupomCursoInfo() {
  window.Juridico?.limpar();
  const campo =
    document.getElementById(
      "codigo_cupom_desconto"
    );

  const msg =
    document.getElementById(
      "msgCupomDesconto"
    );

  const resumo =
    document.getElementById(
      "resumoCupomDesconto"
    );

  const selecionado =
    document.querySelector(
      "input[name='tipo_acesso']:checked"
    );

  if (!campo || !msg || !selecionado) {
    return;
  }

  if (selecionado.value === "demo") {
    return;
  }

  invalidarCupomDigitado();
  const versao = versaoValidacaoCupom;

  const codigo =
    campo.value
      .trim()
      .toUpperCase();

  if (!codigo) {
    msg.textContent =
      "Informe o Cupom de Desconto.";

    msg.style.color =
      "#8a1f1f";

    if (resumo) {
      resumo.style.display = "none";
    }

    return;
  }

  try {
    msg.textContent =
      "Validando cupom...";

    msg.style.color = "";

    const resultado =
      await apiPost(
        "/cupons-desconto/validar",
        {
          codigo_cupom: codigo
        }
      );

    if (versao !== versaoValidacaoCupom ||
        document.querySelector("input[name='tipo_acesso']:checked") !== selecionado ||
        campo.value.trim().toUpperCase() !== codigo) return;

    const valorOriginalCents =
      Number(
        selecionado.dataset.valorCents
      );

    const percentual =
      Number(
        resultado.percentual_desconto
      );

    const valorDescontoCents =
      Math.round(
        valorOriginalCents *
        percentual /
        100
      );

    const valorFinalCents =
      valorOriginalCents -
      valorDescontoCents;

    window.Juridico?.limpar();
    cupomAplicadoCursoInfo = {
      codigo_cupom:
        resultado.codigo_cupom,

      percentual_desconto:
        percentual,

      vendedor_id:
        resultado.vendedor_id,

      valor_original_cents:
        valorOriginalCents,

      valor_desconto_cents:
        valorDescontoCents,

      valor_final_cents:
        valorFinalCents
    };

    document.getElementById(
      "valorOriginalCupom"
    ).textContent =
      formatarValorCursoInfo(
        valorOriginalCents
      );

    document.getElementById(
      "valorDescontoCupom"
    ).textContent =
      `${formatarValorCursoInfo(
        valorDescontoCents
      )} (${percentual}%)`;

    document.getElementById(
      "valorFinalCupom"
    ).textContent =
      formatarValorCursoInfo(
        valorFinalCents
      );

    if (resumo) {
      resumo.style.display =
        "block";
    }

    msg.textContent =
      "Cupom aplicado com sucesso!";

    msg.style.color =
      "#2f5e46";

    if (dadosCursoInfo) salvarEstadoCompraCursoInfo();

  } catch (err) {
    if (versao !== versaoValidacaoCupom) return;
    console.error(err);

    cupomAplicadoCursoInfo = null;

    if (resumo) {
      resumo.style.display =
        "none";
    }

    let mensagem =
      String(
        err?.message ||
        "Não foi possível validar o cupom."
      );

    try {
      const json =
        JSON.parse(mensagem);

      if (json?.detail) {
        mensagem =
          json.detail;
      }

    } catch {
      // Mantém a mensagem original.
    }

    msg.textContent =
      mensagem;

    msg.style.color =
      "#8a1f1f";
  }
}

async function apiPutAuth(path, body) {
  if (window.AdminAcesso && !(await AdminAcesso.exigir())) throw new Error("Acesso administrativo negado");
  if (!window.Sessao) await carregarSessao();

  const token = getToken();

  if (!token) {
    throw new Error("Você não está logado.");
  }

  const res = await Sessao.fetch(`${API_BASE}${path}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify(body || {})
  });

  if (!res.ok) {
    const txt = await res.text();
    throw Object.assign(new Error(txt || `Erro HTTP ${res.status}`), { status: res.status });
  }

  return res.json();
}

async function apiDeleteAuth(path) {
  if (window.AdminAcesso && !(await AdminAcesso.exigir())) throw new Error("Acesso administrativo negado");
  if (!window.Sessao) await carregarSessao();

  const token = getToken();

  if (!token) {
    throw new Error("Você não está logado.");
  }

  const res = await Sessao.fetch(`${API_BASE}${path}`, {
    method: "DELETE",
    headers: {
      "Authorization": `Bearer ${token}`
    }
  });

  if (!res.ok) {
    const txt = await res.text();
    throw Object.assign(new Error(txt || `Erro HTTP ${res.status}`), { status: res.status });
  }

  return true;
}

function setHTML(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/**
 * Render: lista simples de links
 * items: [{title, href, subtitle?}]
 */
function renderList(containerId, items) {
  const html = items.map(it => `
    <div class="disciplina" style="padding:0.375rem 0.875rem;">
      <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap">
        <div>
          <div style="font-weight:bold">${escapeHtml(it.title)}</div>
          ${it.subtitle ? `<div style="opacity:.85">${escapeHtml(it.subtitle)}</div>` : ""}
        </div>
        <a class="btn" href="${it.href}">Abrir</a>
      </div>
    </div>
  `).join("");
  setHTML(containerId, html || `<p>Nenhum item encontrado.</p>`);
}

function showError(containerId, err) {
  setHTML(containerId, `
    <div class="card" style="border-top-color:#6B4F3F">
      <h2>Erro</h2>
      <pre style="white-space:pre-wrap">${escapeHtml(err.message)}</pre>
    </div>
  `);
}

// ===============================
// ✅ NOVO: “Quem sou eu?” + redirect inteligente (admin vs aluno)
// ===============================

// Meus Cursos usa o mesmo perfil para a identificação e o botão de áreas.
// O resultado fica apenas nesta página e nunca é reutilizado entre sessões.
let perfilMeusCursos;
async function obterPerfilMeusCursos() {
  if (!window.Sessao) await carregarSessao();
  const origem = Sessao.snapshot();
  if (!perfilMeusCursos || !Sessao.mesma(perfilMeusCursos.origem)) {
    perfilMeusCursos = { origem, promessa: apiGetAuth("/me") };
  }
  const perfil = await perfilMeusCursos.promessa;
  if (!Sessao.mesma(origem)) {
    throw Object.assign(new Error("Resposta de uma sessão anterior ignorada."), { name: "SessaoAlteradaError" });
  }
  return perfil;
}

async function getMeSafe() {
  try {
    if (!window.Sessao) await carregarSessao();
    if (document.body?.dataset.page === "cursos") return await obterPerfilMeusCursos();
    return await Sessao.obterMe(`${API_BASE}/me`);
  }
  catch (err) {
    if (err.name !== "SessaoAlteradaError") console.warn("Falha ao consultar identificação:", err);
    return null;
  }
}

async function exibirNomeUsuarioLogado() {
  try {
    if (!window.Sessao) await carregarSessao();
  } catch (err) {
    console.warn("Falha ao carregar identificação:", err);
    return;
  }
  const sessaoOrigem = Sessao.snapshot();
  const token =
    getToken();

  if (!token) {
    return;
  }

  try {
    const me =
      await getMeSafe();

    if (!Sessao.mesma(sessaoOrigem) || !me || !me.nome) {
      return;
    }

    const partesNome =
      String(me.nome)
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    if (partesNome.length === 0) {
      return;
    }

    const primeiroNome =
      partesNome[0];

    const ultimoNome =
      partesNome.length > 1
        ? partesNome[
            partesNome.length - 1
          ]
        : "";

    const nomeTooltip =
      ultimoNome
        ? `${primeiroNome} ${ultimoNome}`
        : primeiroNome;

    let identificacao =
      document.getElementById(
        "nomeUsuarioLogadoGlobal"
      );

    if (!identificacao) {
      identificacao =
        document.createElement("div");

      identificacao.id =
        "nomeUsuarioLogadoGlobal";

      identificacao.style.position =
        "fixed";

      identificacao.style.top =
        "0.5625rem";

      identificacao.style.right =
        "2.9375rem";

      identificacao.style.zIndex =
        "9999";

      identificacao.style.fontSize =
        "0.68rem";

      identificacao.style.fontWeight =
        "600";

      identificacao.style.letterSpacing =
        "0.025rem";

      identificacao.style.color =
        "#4b5563";

      identificacao.style.opacity =
        "0.78";

      identificacao.style.cursor =
        "default";

      identificacao.style.userSelect =
        "none";

      identificacao.style.whiteSpace =
        "nowrap";

      document.body.appendChild(
        identificacao
      );
    }

    identificacao.textContent =
      primeiroNome.toUpperCase();

    const tooltip =
      document.createElement("div");

    tooltip.textContent =
      nomeTooltip.toUpperCase();

    tooltip.style.position =
      "absolute";

    tooltip.style.right =
      "calc(100% + 0.5rem)";

    tooltip.style.top =
      "50%";

    tooltip.style.transform =
      "translateY(-50%)";

    tooltip.style.padding =
      "0";

    tooltip.style.background =
      "transparent";

    tooltip.style.color =
      "#4b5563";

    tooltip.style.fontSize =
      "0.68rem";

    tooltip.style.fontWeight =
      "500";

    tooltip.style.borderRadius =
      "0.25rem";

    tooltip.style.whiteSpace =
      "nowrap";

    tooltip.style.opacity =
      "0";

    tooltip.style.visibility =
      "hidden";

    tooltip.style.pointerEvents =
      "none";

    tooltip.style.transition =
      "opacity 0.15s";

    identificacao.appendChild(
      tooltip
    );

    identificacao.addEventListener(
      "mouseenter",
      () => {
        tooltip.style.opacity = "1";
        tooltip.style.visibility = "visible";
      }
    );

    identificacao.addEventListener(
      "mouseleave",
      () => {
        tooltip.style.opacity = "0";
        tooltip.style.visibility = "hidden";
      }
    );

  } catch (err) {
    console.warn(
      "Não foi possível exibir o nome do usuário logado:",
      err
    );
  }
}

// Função global usada no botão 👤 da página inicial.
window.entrarEEstudar = async function entrarEEstudar() {

  // Limpa estados antigos relacionados à compra.
  localStorage.removeItem(
    "ultimo_curso_id_compra"
  );

  localStorage.removeItem(
    "ultimo_checkout_curso_id"
  );


  const token =
    getToken();


  // Não está logado:
  // envia para o login.
  if (!token) {

    localStorage.setItem(
      "pos_login_redirect",
      "cursos.html"
    );

    window.location.href =
      "login.html";

    return;
  }


  // Está logado:
  // verifica todas as áreas disponíveis.
  try {

    const me =
      await apiGetAuth(
        "/me"
      );


    const quantidadeAreas =
      Number(!!me?.is_admin || ["admin_prod", "admin_adm"].includes(me?.tipo_admin)) +
      Number(!!me?.is_vendedor) +
      Number(!!me?.is_aluno);


    // Mais de uma área disponível:
    // mostra a página de escolha.
    if (quantidadeAreas > 1) {

      window.location.href =
        "minha-area.html";

      return;
    }


    // Apenas Admin.
    if (me?.is_admin || ["admin_prod", "admin_adm"].includes(me?.tipo_admin)) {

      window.location.href =
        "admin/index.html";

      return;
    }


    // Apenas Vendedor.
    if (me?.is_vendedor) {

      window.location.href =
        "minhas-vendas.html";

      return;
    }


    // Possui somente área de aluno.
    if (me?.is_aluno) {

      window.location.href =
        "cursos.html";

      return;
    }


    // Usuário autenticado,
    // mas sem nenhuma área disponível.
    window.location.href =
      "index.html";


  } catch (err) {

    console.warn(
      "Falha ao obter /me:",
      err
    );


    // Falhas transitórias não comprovam expiração.
    if (err.status !== 401) return;
    if (getToken()) return;


    localStorage.setItem(
      "pos_login_redirect",
      "cursos.html"
    );


    window.location.href =
      "login.html";
  }
};

// Tenta “pegar” automaticamente um botão comum na HOME, sem precisar mexer no HTML.
// Se não achar, não faz nada (mas você pode usar o onclick="entrarEEstudar()").

function bindBotaoEntrarEEstudarSeExistir() {
  const candidates = [
    "btnEntrarEstudar",
    "btnComecarEstudar",
    "btnEntrarComecar",
    "btnEntrar",
    "btnComecar",
    "btnLogin"
  ];

  for (const id of candidates) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("click", async (e) => {
        // evita comportamento padrão se for <a href="...">
        e.preventDefault?.();
        await window.entrarEEstudar();
      });
      return;
    }
  }
}

// ===============================
// 1) Cursos (somente os cursos liberados para o aluno logado)
// ===============================

const PRECO_CURSO_CENTS = 1990; // ajuste depois se quiser

const confirmacoesPagamentoEmAndamento = new Map();

function consultarConfirmacaoPagamento(paymentId, cursoId) {
  if (!/^[1-9]\d*$/.test(String(paymentId)) || !Number.isSafeInteger(Number(paymentId)) ||
      !Number.isSafeInteger(cursoId) || cursoId <= 0) {
    return Promise.reject(new Error("Pagamento ou curso inválido."));
  }
  const chave = `${paymentId}:${cursoId}`;
  if (!confirmacoesPagamentoEmAndamento.has(chave)) {
    const consulta = apiPostAuth("/pagamentos/confirmar", {
      payment_id: Number(paymentId), curso_id: cursoId
    }).finally(() => confirmacoesPagamentoEmAndamento.delete(chave));
    confirmacoesPagamentoEmAndamento.set(chave, consulta);
  }
  return confirmacoesPagamentoEmAndamento.get(chave);
}

function pagamentoAprovadoSemImpedimento(resultado, cursoId) {
  return resultado?.ok === true && String(resultado.status).toUpperCase() === "APPROVED" &&
    !resultado.ocorrencia_financeira && Number(resultado.curso_id) === cursoId &&
    typeof resultado.liberou_acesso === "boolean";
}

function limparContextoCompraConfirmada() {
  for (const chave of ["ultimo_curso_id_compra", "ultimo_checkout_curso_id", "pos_login_redirect",
    "voltar_para_compra", "estado_compra_curso", "continuar_compra_apos_login"]) {
    localStorage.removeItem(chave);
  }
}

async function tentarConfirmarPagamentoAoVoltar() {
  const paymentId = qs("payment_id");
  if (!paymentId) return;

  const cursoId = Number(localStorage.getItem("ultimo_checkout_curso_id") || "0");
  if (!cursoId) return;

  try {
    const resultado = await consultarConfirmacaoPagamento(paymentId, cursoId);
    if (!pagamentoAprovadoSemImpedimento(resultado, cursoId)) return;
    limparContextoCompraConfirmada();
    window.history.replaceState({}, document.title, "cursos.html");
  } catch (e) {
    console.warn("Falha ao confirmar pagamento:", e);
  }
}

async function comprarCurso(cursoId) {
  try {
    // ✅ Guarda o curso_id que está sendo comprado
    // (será usado no pagamento_sucesso.html)
    localStorage.setItem("ultimo_curso_id_compra", String(cursoId));

    // 🔹 Ajuste solicitado: salvar também na outra chave
    localStorage.setItem("ultimo_checkout_curso_id", String(cursoId));

    const r = await apiPostAuth("/checkout/mercadopago", {
      curso_id: cursoId,
      valor_cents: PRECO_CURSO_CENTS
    });

    const url = r.init_point;
    if (!url) throw new Error("Checkout não retornou init_point.");

    // Abre o checkout
    window.open(url, "_blank");
    alert("Checkout aberto em outra aba. Após pagar, volte para esta página.");
  } catch (err) {
    alert("Erro ao iniciar checkout: " + err.message);
    console.error(err);
  }
}

async function calcularProgressoCurso(cursoId) {
  try {
    const disciplinas = await apiGet(`/cursos/${cursoId}/disciplinas`);

    let totalAulas = 0;
    let aulasConcluidas = 0;

    for (const disciplina of disciplinas) {
      const prog = await calcularProgressoDisciplina(disciplina.id);
      totalAulas += prog.totalAulas;
      aulasConcluidas += prog.aulasConcluidas;
    }

    const percentual = totalAulas > 0
      ? Math.round((aulasConcluidas / totalAulas) * 100)
      : 0;

    return { percentual, aulasConcluidas, totalAulas };

  } catch {
    return { percentual: 0, aulasConcluidas: 0, totalAulas: 0 };
  }
}

function renderProgressoLinha(percentual, aulasConcluidas) {
  return `
    <div style="
      margin-top:0.875rem;
      display:flex;
      align-items:center;
      gap:0.375rem;
    ">
      <div style="
        font-size:0.95rem;
        color:${aulasConcluidas > 0 ? '#16a34a' : '#c2cad9'};
        font-weight:bold;
        min-width:2.125rem;
      ">
        ${percentual}%
      </div>

      <div style="
        flex:1;
        height:0.375rem;
        background:#d1d5db;
        border-radius:62.4375rem;
        overflow:hidden;
      ">
        <div style="
          width:${percentual}%;
          height:100%;
          background:${aulasConcluidas > 0 ? '#16a34a' : '#c2cad9'};
        "></div>
      </div>
    </div>
  `;
}

// 1) Cursos (ÁREA LOGADA: mostra SOMENTE cursos adquiridos)
async function pageCursos() {
  const el = document.getElementById("lista");
  const listaExpirados = document.getElementById("lista_expirados");
  const cardExpirados = document.getElementById("card_cursos_expirados");
  const linhaFinalExpirados = document.getElementById("linha_final_expirados");

  if (!el) throw new Error("Não achei o elemento #lista no cursos.html");

  if (!window.Sessao) await carregarSessao();
  const origem = Sessao.snapshot();
  function mostrarFalha(lista, mensagem) {
    lista.innerHTML = `<p role="alert">${mensagem}</p>`;
    lista.setAttribute("aria-busy", "false");
  }
  function sessaoAtual() {
    if (Sessao.mesma(origem)) return true;
    // Descarta os dados da página anterior quando a sessão muda.
    mostrarFalha(el, "Sua sessão mudou. Atualize a página para carregar seus cursos.");
    if (listaExpirados) {
      listaExpirados.innerHTML = "";
      listaExpirados.setAttribute("aria-busy", "false");
    }
    if (cardExpirados) cardExpirados.style.display = "none";
    return false;
  }
  window.addEventListener("storage", event => {
    if (["access_token", "auth_generation", null].includes(event.key)) sessaoAtual();
  });
  window.addEventListener("pageshow", sessaoAtual);
  el.innerHTML = '<p role="status">Carregando...</p>';
  el.setAttribute("aria-busy", "true");
  if (cardExpirados && listaExpirados) {
    cardExpirados.style.display = "block";
    listaExpirados.style.display = "block";
    listaExpirados.innerHTML = '<p role="status">Carregando...</p>';
    listaExpirados.setAttribute("aria-busy", "true");
  }

  try {
    const token = getToken();

    if (!token) {
      localStorage.setItem("pos_login_redirect", "cursos.html");
      window.location.href = "login.html";
      return;
    }

    if (typeof tentarConfirmarPagamentoAoVoltar === "function") {
      await tentarConfirmarPagamentoAoVoltar();
    }

    if (!sessaoAtual()) return;
    // Consultas independentes: a listagem ativa não aguarda o histórico.
    await Promise.all([carregarAtivos(), carregarExpirados()]);
  } catch (err) {
    if (sessaoAtual()) {
      mostrarFalha(el, "Não foi possível carregar seus cursos. Atualize a página para tentar novamente.");
      if (cardExpirados) cardExpirados.style.display = "none";
    }
  }

  async function carregarExpirados() {
    try {
      const historico = await apiGetAuth("/me/desempenho/contextos-expirados");
      if (!sessaoAtual()) return;

      if (cardExpirados && listaExpirados) {
        const expirados = (historico || []).filter(c => c.ativo === false);

        if (expirados.length > 0) {
          cardExpirados.style.display = "block";

          listaExpirados.style.display = "none";
          listaExpirados.innerHTML = expirados.map(c => `
            <div class="disciplina" style="padding:0.4375rem 0.875rem;">
              <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;">
                <div style="
                  font-size:1.05rem;
                  font-weight:bold;
                  padding-left:0.5625rem;
                ">
                  ${escapeHtml(c.nome_curso)}
                </div>

                <a
                  class="btn"
                  href="javascript:void(0)"
                  onclick="
                    localStorage.setItem('curso_expirado_${c.curso_id}_data_inicio', '${escapeHtml(c.data_inicio || '')}');
                    localStorage.setItem('curso_expirado_${c.curso_id}_data_fim', '${escapeHtml(c.data_fim || '')}');
                    window.location.href='curso-expirado.html?curso_id=${encodeURIComponent(c.curso_id)}&curso_nome=${encodeURIComponent(c.nome_curso)}&data_inicio=${encodeURIComponent(c.data_inicio || '')}&data_fim=${encodeURIComponent(c.data_fim || '')}&bloqueio_manual=${c.bloqueio_manual ? '1' : '0'}&${c.contratacao_id ? 'contratacao_id=' + encodeURIComponent(c.contratacao_id) : 'demonstracao_id=' + encodeURIComponent(c.demonstracao_id)}';
                  "
                >
                  Abrir
                </a>
              </div>
            </div>
          `).join("");

          if (localStorage.getItem("abrir_cursos_expirados") === "1") {
            localStorage.removeItem("abrir_cursos_expirados");

            listaExpirados.style.display = "block";

            if (linhaFinalExpirados) {
              linhaFinalExpirados.style.display = "block";
            }

            setTimeout(() => {
              if (!sessaoAtual()) return;
              cardExpirados.scrollIntoView({
                behavior: "smooth",
                block: "start"
              });
            }, 100);
          }
        } else {
          cardExpirados.style.display = "none";
          listaExpirados.innerHTML = "";

          if (linhaFinalExpirados) {
            linhaFinalExpirados.style.display = "none";
          }
        }
      }

    } catch (err) {
      if (sessaoAtual() && listaExpirados) {
        listaExpirados.style.display = "block";
        mostrarFalha(listaExpirados, "Não foi possível carregar os cursos expirados. Atualize a página para tentar novamente.");
      }
    } finally {
      if (sessaoAtual() && listaExpirados) listaExpirados.setAttribute("aria-busy", "false");
    }
  }

  async function carregarAtivos() {
    try {
      const acessos = await apiGetAuth("/me/cursos");
      if (!sessaoAtual()) return;

      const tituloCursos = document.getElementById("titulo_cursos");

      if (tituloCursos) {
        tituloCursos.style.display = acessos && acessos.length > 0 ? "block" : "none";
      }

      el.innerHTML = "";

      if (!acessos || acessos.length === 0) {
        el.innerHTML = `
          <div class="disciplina">
            <div><strong>Você não possui curso ativo no momento.</strong></div>
          </div>
        `;
        return;
      }

      const formatarVencimento = (data) => {
        if (!data) return "";
        const texto = String(data).replace(" ", "T");
        const comFuso = /[zZ]$|[+-]\d{2}:\d{2}$/.test(texto)
          ? texto
          : texto + "Z";
        return new Date(comFuso).toLocaleDateString("pt-BR", {
          timeZone: "UTC"
        });
      };

      for (const a of acessos) {
        const contratos = (a.contratacoes || []).map(c => ({
          tipo: "CONTRATO",
          id: c.id,
          data_fim: c.data_fim,
          renovacao_disponivel: c.renovacao_disponivel
        }));

        // /me/cursos retorna apenas contratações vigentes e efetivamente liberadas.
        const possuiContratacaoPaga = (a.contratacoes || []).some(c => c.origem === "PAGAMENTO");
        const demonstracoes = (possuiContratacaoPaga ? [] : (a.demonstracoes || [])).map(d => ({
          tipo: "DEMONSTRACAO",
          id: d.id,
          data_fim: d.data_fim,
          aquisicao_disponivel: d.aquisicao_disponivel
        }));

        const modalidades = [...contratos, ...demonstracoes];

        // Compatibilidade com acessos anteriores sem detalhamento.
        if (modalidades.length === 0) {
          modalidades.push({
            tipo: "ACESSO",
            data_fim: a.data_fim
          });
        }

        for (const modalidade of modalidades) {
          const div = document.createElement("div");
          div.className = "disciplina";
          div.style.padding = "0.9375rem 0.875rem";

          const vencimento = formatarVencimento(modalidade.data_fim);

          const botaoRenovar =
            modalidade.tipo === "CONTRATO" &&
            modalidade.renovacao_disponivel
              ? `<a
                  href="checkout.html?curso_id=${encodeURIComponent(a.curso_id)}&renovacao=1&contratacao_id=${encodeURIComponent(modalidade.id)}&origem=cursos"
                  style="
                    display:inline-block;
                    padding:0.3125rem 0.8125rem;
                    border-radius:0.3125rem;
                    background:#fff2b3;
                    color:#354522;
                    font-size:0.95rem;
                    font-weight:400;
                    text-decoration:none;
                  "
                >RENOVAR</a>`
              : "";

          const botaoAdquirir =
            modalidade.tipo === "DEMONSTRACAO" &&
            modalidade.aquisicao_disponivel
              ? `<a
                  href="checkout.html?curso_id=${encodeURIComponent(a.curso_id)}&demonstracao_id=${encodeURIComponent(modalidade.id)}&origem=cursos"
                  style="
                    display:inline-block;
                    padding:0.3125rem 0.8125rem;
                    border-radius:0.3125rem;
                    background:#fff2b3;
                    color:#354522;
                    font-size:0.95rem;
                    font-weight:400;
                    text-decoration:none;
                  "
                >ADQUIRIR O CURSO COMPLETO</a>`
              : "";

          const contextoAcesso =
            modalidade.tipo === "CONTRATO"
              ? `&contratacao_id=${encodeURIComponent(modalidade.id)}`
              : modalidade.tipo === "DEMONSTRACAO"
                ? `&demonstracao_id=${encodeURIComponent(modalidade.id)}`
                : "";

          div.innerHTML = `
            <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;">
              <div style="flex:1;min-width:0;">
                <div style="
                  font-size:1.05rem;
                  font-weight:bold;
                  padding-left:0.5625rem;
                ">
                  ${escapeHtml(a.nome_curso)}
                </div>

                <div style="
                  display:flex;
                  align-items:center;
                  flex-wrap:wrap;
                  gap:0.75rem;
                  margin-top:0.5rem;
                  padding-left:0.5625rem;
                ">
                  ${vencimento
                    ? `<span style="font-size:0.72rem;color:#737373;">
                         (ACESSO ATÉ ${vencimento})
                       </span>`
                    : ""}
                  ${botaoRenovar}
                  ${botaoAdquirir}
                </div>
              </div>

              <div style="margin-left:0.75rem;">
                <a
                  class="btn"
                  href="curso.html?curso_id=${encodeURIComponent(a.curso_id)}&curso_nome=${encodeURIComponent(a.nome_curso)}${contextoAcesso}"
                >
                  Abrir
                </a>
              </div>
            </div>
          `;

          el.appendChild(div);
        }
      }

    } catch (err) {
      if (sessaoAtual()) {
        mostrarFalha(el, "Não foi possível carregar seus cursos. Atualize a página para tentar novamente.");
      }
    } finally {
      if (sessaoAtual()) el.setAttribute("aria-busy", "false");
    }
  }
}

function alternarCursosExpirados() {
  const lista = document.getElementById("lista_expirados");
  const linhaFinal = document.getElementById("linha_final_expirados");

  if (!lista) return;

  const estavaFechada = lista.style.display === "none";

  lista.style.display = estavaFechada ? "block" : "none";

  if (linhaFinal) {
    linhaFinal.style.display = "block";
  }

  if (estavaFechada) {
    setTimeout(() => {
      lista.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }, 100);
  }
}

function alternarLista(id) {
  const el = document.getElementById(id);
  if (!el) return;

  el.style.display = el.style.display === "none" ? "block" : "none";
}

async function calcularProgressoDisciplina(disciplinaId) {
  const contexto = new URLSearchParams();
  for (const campo of ["contratacao_id", "demonstracao_id"]) {
    const valor = qs(campo);
    if (valor) contexto.set(campo, valor);
  }
  const contextoQuery = contexto.toString();
  try {
    let assuntos;

    try {
      assuntos = await apiGetAuth(`/disciplinas-proprias/${disciplinaId}/assuntos-proprios${contextoQuery ? `?${contextoQuery}` : ""}`);
    } catch {
      assuntos = await apiGet(`/disciplinas/${disciplinaId}/assuntos`);
    }

    if (!assuntos || assuntos.length === 0) {
      return { percentual: 0, aulasConcluidas: 0, totalAulas: 0 };
    }

    let totalBateriasDisciplina = 0;
    let bateriasFeitasDisciplina = 0;

    for (const assunto of assuntos) {
      const progAssunto = await calcularProgressoAssunto(assunto.id);

      totalBateriasDisciplina += progAssunto.totalBaterias || progAssunto.totalAulas || 0;
      bateriasFeitasDisciplina += progAssunto.bateriasFeitas || progAssunto.aulasConcluidas || 0;
    }

    const percentual = totalBateriasDisciplina > 0
      ? Math.round((bateriasFeitasDisciplina / totalBateriasDisciplina) * 100)
      : 0;

    return {
      percentual,
      aulasConcluidas: bateriasFeitasDisciplina,
      totalAulas: totalBateriasDisciplina,
      bateriasFeitas: bateriasFeitasDisciplina,
      totalBaterias: totalBateriasDisciplina
    };

  } catch (err) {
    console.error("Erro ao calcular progresso da disciplina:", err);
    return { percentual: 0, aulasConcluidas: 0, totalAulas: 0 };
  }
}

// 2) Disciplinas do Curso
async function preencherPercentuais(lista, caminho, campoId) {
  const sessaoOrigem = Sessao.snapshot();
  try {
    const dados = await apiGetAuth(caminho);
    if (!Sessao.mesma(sessaoOrigem) || !lista.isConnected) return;
    for (const item of dados.percentuais || []) {
      const identificador = Number(item[campoId]);
      const valor = Number(item.percentual);
      if (!Number.isInteger(identificador) || !Number.isInteger(valor) || valor < 0 || valor > 100) continue;
      const indicador = lista.querySelector(`[data-progresso-id="${identificador}"]`);
      if (!indicador) continue;
      indicador.querySelector("[data-progresso-barra]").style.width = `${valor}%`;
      const texto = indicador.querySelector("[data-progresso-texto]");
      texto.textContent = `${valor}%`;
      texto.classList.toggle("com-progresso", valor > 0);
      indicador.removeAttribute("aria-busy");
    }
  } catch (erro) {
    console.error("Não foi possível carregar o progresso:", erro);
    if (Sessao.mesma(sessaoOrigem) && lista.isConnected) {
      lista.querySelectorAll("[data-progresso-id][aria-busy]").forEach(indicador => {
        indicador.querySelector("[data-progresso-texto]").textContent = "—";
        indicador.removeAttribute("aria-busy");
      });
    }
  }
}

async function pageDisciplinas() {
  const cursoId = qs("curso_id");
  const cursoNome = qs("curso_nome") || "";
  const contratacaoId = qs("contratacao_id");
  const demonstracaoId = qs("demonstracao_id");
  const contextoAcesso = contratacaoId
    ? `&contratacao_id=${encodeURIComponent(contratacaoId)}`
    : demonstracaoId
      ? `&demonstracao_id=${encodeURIComponent(demonstracaoId)}`
      : "";

  const titulo = document.getElementById("titulo_pagina");

  if (titulo) {
    titulo.innerText = cursoNome
      ? cursoNome
      : "Disciplinas";
  }

  if (!cursoId) {
    showError(
      "conteudo",
      new Error(
        "Faltou curso_id na URL. Volte e clique no curso novamente."
      )
    );
    return;
  }

  try {
    const disciplinas =
      await apiGetAuth(
        `/cursos/${cursoId}/disciplinas-proprias` +
        (contratacaoId
          ? `?contratacao_id=${encodeURIComponent(contratacaoId)}`
          : demonstracaoId
            ? `?demonstracao_id=${encodeURIComponent(demonstracaoId)}`
            : "")
      );

    const lista =
      document.getElementById("lista");

    lista.innerHTML = "";

    for (const d of disciplinas) {
      const div =
        document.createElement("div");

      div.className =
        "disciplina disciplina-curso-card";

      if (d.bloqueada) {
        div.classList.add("disciplina-bloqueada");
      }

      div.innerHTML = `
        <div class="disciplina-curso-topo">

          <div class="disciplina-curso-nome">
            ${escapeHtml(d.nome)}
          </div>

          ${
            d.bloqueada
              ? `
                <span
                  class="btn disciplina-curso-btn disciplina-curso-btn-bloqueado"
                  title="Disponível no acesso completo"
                >
                  Abrir
                </span>
              `
              : `
                <a
                  class="btn disciplina-curso-btn"
                  href="javascript:void(0)"
                  onclick="
                    localStorage.setItem(
                      'voltar_para_curso',
                      'curso.html?curso_id=${encodeURIComponent(cursoId)}&curso_nome=${encodeURIComponent(cursoNome)}${contextoAcesso}'
                    );

                    localStorage.setItem(
                      'voltar_para_disciplinas',
                      'disciplinas.html?curso_id=${encodeURIComponent(cursoId)}&curso_nome=${encodeURIComponent(cursoNome)}${contextoAcesso}'
                    );

                    window.location.href='assuntos.html?curso_id=${encodeURIComponent(cursoId)}&disciplina_id=${d.id}&disciplina_nome=${encodeURIComponent(d.nome)}&curso_nome=${encodeURIComponent(cursoNome)}${contextoAcesso}';
                  "
                >
                  Abrir
                </a>
              `
          }

        </div>

        <div data-progresso-id="${d.id}" aria-busy="true"
          class="disciplina-progresso"
          title="Quanto já estudei desta disciplina"
        >
          <div class="disciplina-progresso-trilho">
            <div
              class="disciplina-progresso-preenchimento" data-progresso-barra
              style="width:0%;"
            ></div>
          </div>

          <div
            class="disciplina-progresso-percentual" data-progresso-texto
          >
            …
          </div>
        </div>
      `;

      lista.appendChild(div);
    }

    if (disciplinas.length) {
      const contexto = contratacaoId
        ? `?contratacao_id=${encodeURIComponent(contratacaoId)}`
        : demonstracaoId ? `?demonstracao_id=${encodeURIComponent(demonstracaoId)}` : "";
      void preencherPercentuais(lista,
        `/me/cursos/${encodeURIComponent(cursoId)}/progresso-disciplinas${contexto}`,
        "disciplina_id");
    }

  } catch (err) {
    showError("conteudo", err);
  }
}

async function calcularProgressoAssunto(assuntoId) {
  const contexto = new URLSearchParams();
  for (const campo of ["contratacao_id", "demonstracao_id"]) {
    const valor = qs(campo);
    if (valor) contexto.set(campo, valor);
  }
  const contextoQuery = contexto.toString();
  try {
    console.log("Calculando progresso do assunto:", assuntoId);

    let pastaTeoria = null;

    /* Usa primeiro a pasta própria, como ocorre em Direitos Humanos */
    try {
      const pastaPropria = await apiGetAuth(
        `/assuntos-proprios/${assuntoId}/pasta-teoria${contextoQuery ? `?${contextoQuery}` : ""}`
      );

      if (pastaPropria && pastaPropria.id) {
        pastaTeoria = pastaPropria;
      }
    } catch (e) {
      console.warn("Não encontrou pasta própria do assunto:", e);
    }

    /* Se não houver pasta própria, usa a estrutura antiga */
    if (!pastaTeoria) {
      try {
        const pastas = await apiGet(`/assuntos/${assuntoId}/pastas`);

        pastaTeoria =
          (pastas || []).find(p => p.tipo === "TEORIA") || null;

      } catch {
        pastaTeoria = null;
      }
    }

    if (!pastaTeoria || !pastaTeoria.id) {
      return { percentual: 0, aulasConcluidas: 0, totalAulas: 0 };
    }

    console.log("Pasta TEORIA usada:", pastaTeoria);

    const aulas = await apiGet(`/pastas/${pastaTeoria.id}/aulas${contextoQuery ? `?${contextoQuery}` : ""}`);
    console.log("Aulas:", aulas);

    let totalBaterias = 0;
    let bateriasFeitas = 0;

    for (const aula of aulas || []) {
      const baterias = await apiGetAuth(`/aulas/${aula.id}/baterias-com-status${contextoQuery ? `?${contextoQuery}` : ""}`);
      console.log("Baterias da aula", aula.id, baterias);

      const bateriasConcluidas = (baterias || []).filter(b =>
        b.status_bateria === "CONCLUIDA" || b.status === "CONCLUIDA"
      );

      totalBaterias += bateriasConcluidas.length;

      bateriasFeitas += bateriasConcluidas.filter(b =>
        b.status_aluno === "FEITA"
      ).length;
    }

    const percentual = totalBaterias > 0
      ? Math.round((bateriasFeitas / totalBaterias) * 100)
      : 0;

    console.log("Resultado progresso assunto:", {
      totalBaterias,
      bateriasFeitas,
      percentual
    });

    return {
      percentual,
      aulasConcluidas: bateriasFeitas,
      totalAulas: totalBaterias,
      bateriasFeitas,
      totalBaterias
    };

  } catch (err) {
    console.error("Erro ao calcular progresso do assunto:", err);
    return { percentual: 0, aulasConcluidas: 0, totalAulas: 0 };
  }
}

async function abrirAssuntoDireto(assuntoId, assuntoNomeEncoded, disciplinaNomeEncoded) {
  const contexto = new URLSearchParams();
  for (const campo of ["contratacao_id", "demonstracao_id"]) {
    const valor = qs(campo);
    if (valor) contexto.set(campo, valor);
  }
  const contextoQuery = contexto.toString();
  const pastaTeoria = await apiGetAuth(`/assuntos-proprios/${assuntoId}/pasta-teoria${contextoQuery ? `?${contextoQuery}` : ""}`);

  if (!pastaTeoria || !pastaTeoria.id) {
    alert("Não encontrei a pasta de Teoria deste assunto.");
    return;
  }

  const disciplinaId = qs("disciplina_id");
  const disciplinaNomeAtual = qs("disciplina_nome") || "";
  const cursoNome = qs("curso_nome") || "";
  const contratacaoId = qs("contratacao_id");
  const demonstracaoId = qs("demonstracao_id");
  const contextoAcesso = contratacaoId
    ? `&contratacao_id=${encodeURIComponent(contratacaoId)}`
    : demonstracaoId
      ? `&demonstracao_id=${encodeURIComponent(demonstracaoId)}`
      : "";


  window.location.href =
    `teoria.html?pasta_id=${pastaTeoria.id}` +
    `&curso_id=${encodeURIComponent(qs("curso_id") || "")}` +
    `&assunto_id=${encodeURIComponent(assuntoId)}` +
    `&disciplina_id=${encodeURIComponent(disciplinaId || "")}` +
    `&assunto_nome=${assuntoNomeEncoded}` +
    `&disciplina_nome=${disciplinaNomeEncoded}` +
    `&curso_nome=${encodeURIComponent(cursoNome)}` +
    contextoAcesso;
  }

// 3) Assuntos da Disciplina
async function carregarAssuntosDaDisciplina(disciplinaId, contratacaoId, demonstracaoId) {
  const contexto = contratacaoId
    ? `?contratacao_id=${encodeURIComponent(contratacaoId)}`
    : demonstracaoId ? `?demonstracao_id=${encodeURIComponent(demonstracaoId)}` : "";
  try {
    return await apiGetAuth(
      `/disciplinas-proprias/${disciplinaId}/assuntos-proprios${contexto}`
    );
  } catch (erro) {
    // Só um 404 identifica uma disciplina legada. Erros de sessão, acesso ou
    // servidor devem permanecer visíveis, sem trocar de estrutura silenciosamente.
    if (erro.status !== 404) throw erro;
    return apiGet(`/disciplinas/${disciplinaId}/assuntos`);
  }
}

async function pageAssuntos() {
  const disciplinaId = qs("disciplina_id");
  const disciplinaNome = qs("disciplina_nome") || "";
  const cursoNome = qs("curso_nome") || "";
  const contratacaoId = qs("contratacao_id");
  const demonstracaoId = qs("demonstracao_id");

  const tituloCurso =
    document.getElementById("titulo_curso");

  const cardDisciplina =
    document.getElementById("card_disciplina_titulo");

  if (tituloCurso) {
    tituloCurso.innerText = cursoNome
      ? cursoNome
      : "Curso";
  }

  if (cardDisciplina) {
    cardDisciplina.innerText = disciplinaNome
      ? disciplinaNome
      : "Disciplina";
  }

  if (!disciplinaId) {
    showError(
      "conteudo",
      new Error(
        "Faltou disciplina_id na URL. Volte e clique na disciplina novamente."
      )
    );
    return;
  }

  try {
    const assuntos = await carregarAssuntosDaDisciplina(
      disciplinaId, contratacaoId, demonstracaoId
    );

    const lista =
      document.getElementById("lista");

    lista.innerHTML = "";

    for (const a of assuntos) {
      const div =
        document.createElement("div");

      div.className =
        "disciplina assunto-curso-card";

      div.innerHTML = `
        <div class="assunto-curso-topo">

          <div class="assunto-curso-nome">
            ${escapeHtml(a.nome)}
          </div>

          <a
            class="btn assunto-curso-btn"
            href="javascript:void(0)"
            onclick="abrirAssuntoDireto(
              ${a.id},
              '${encodeURIComponent(a.nome)}',
              '${encodeURIComponent(disciplinaNome)}'
            )"
          >
            Abrir
          </a>

        </div>

        <div data-progresso-id="${a.id}" aria-busy="true"
          class="assunto-progresso"
          title="Quanto já estudei deste assunto"
        >

          <div class="assunto-progresso-trilho">
            <div
              class="assunto-progresso-preenchimento" data-progresso-barra
              style="width:0%;"
            ></div>
          </div>

          <div
            class="assunto-progresso-percentual" data-progresso-texto
          >
            …
          </div>

        </div>
      `;

      lista.appendChild(div);
    }

    if (assuntos.length) {
      const contexto = contratacaoId
        ? `?contratacao_id=${encodeURIComponent(contratacaoId)}`
        : demonstracaoId ? `?demonstracao_id=${encodeURIComponent(demonstracaoId)}` : "";
      void preencherPercentuais(lista,
        `/me/disciplinas-proprias/${encodeURIComponent(disciplinaId)}/progresso-assuntos${contexto}`,
        "assunto_id");
    }

  } catch (err) {
    showError("conteudo", err);
  }
}

// 4) Pastas do Assunto (Teoria e Questões / Interatividade)
async function pagePastas() {
  const assuntoId = qs("assunto_id");
  const assuntoNome = qs("assunto_nome") || "";
  const disciplinaNome = qs("disciplina_nome") || "";

  const tituloDisciplina = document.getElementById("titulo_disciplina");
  const tituloAssunto = document.getElementById("titulo_assunto");

  if (tituloDisciplina) {
    tituloDisciplina.innerText = disciplinaNome
      ? `📘 ${disciplinaNome}`
      : "📂 Pastas";
  }

  if (tituloAssunto) {
    tituloAssunto.innerText = assuntoNome;
  }

  if (!assuntoId) {
    showError("conteudo", new Error("Faltou assunto_id na URL. Volte e clique no assunto novamente."));
    return;
  }

  try {
    const pastas = await apiGet(`/assuntos/${assuntoId}/pastas`);

    const teoria = pastas.find(p => p.tipo === "TEORIA");
    const inter = pastas.find(p => p.tipo === "INTERATIVIDADE");

    let html = `<div class="list">`;

    if (teoria) {
      html += `
        <div class="disciplina" style="padding-top:0.75rem;padding-bottom:1.625rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;">

            <div style="font-weight:bold">
              📘 ${escapeHtml(teoria.nome || "Teoria e Questões")}
            </div>

            <a class="btn"
              href="teoria.html?pasta_id=${teoria.id}&assunto_id=${assuntoId}&disciplina_nome=${encodeURIComponent(disciplinaNome)}&assunto_nome=${encodeURIComponent(assuntoNome)}">
              Abrir
            </a>

          </div>
        </div>
      `;
    } else {
      html += `<p>Não achei a pasta TEORIA.</p>`;
    }

    html += `</div>`;
    setHTML("lista", html);
  } catch (err) {
    showError("conteudo", err);
  }
}

// 5) Interatividade (menu)
function pageInteratividade() {
  const pastaId = qs("pasta_id");
  if (!pastaId) {
    showError("conteudo", new Error("Faltou pasta_id na URL."));
    return;
  }

  setHTML("lista", `
    <div class="list">
      <div class="disciplina">
        <div style="font-weight:bold">🧠 QuizIA (5)</div>
        <div style="opacity:.85">GET /pastas/${pastaId}/quiz-ia</div>
        <a class="btn" href="quiz.html?pasta_id=${pastaId}">Abrir</a>
      </div>

      <div class="disciplina">
        <div style="font-weight:bold">🃏 CartõesIA</div>
        <div style="opacity:.85">GET /pastas/${pastaId}/cartoes-ia</div>
        <a class="btn" href="cartoes.html?pasta_id=${pastaId}">Abrir</a>
      </div>

      <div class="disciplina">
        <div style="font-weight:bold">📝 QuestõesIA (10)</div>
        <div style="opacity:.85">GET /pastas/${pastaId}/questoes-ia</div>
        <a class="btn" href="questoesia.html?pasta_id=${pastaId}">Abrir</a>
      </div>
    </div>
  `);
}

// 6) QuizIA (render)
async function pageQuiz() {
  const pastaId = qs("pasta_id");
  if (!pastaId) {
    showError("conteudo", new Error("Faltou pasta_id na URL."));
    return;
  }
  try {
    const quizzes = await apiGet(`/pastas/${pastaId}/quiz-ia`);
    if (!quizzes.length) {
      setHTML("lista", "<p>Nenhum QuizIA encontrado.</p>");
      return;
    }

    const q = quizzes[0];
    let html = `<div class="card"><h2>${escapeHtml(q.titulo)}</h2></div>`;

    html += q.itens.map((it, idx) => {
      const alts = it.alternativas || {};
      return `
        <div class="card">
          <h2>${idx + 1}. ${escapeHtml(it.pergunta)}</h2>
          <div class="list">
            ${["A","B","C","D","E"].map(L => `
              <div class="assunto">
                <b>${L})</b> ${escapeHtml(alts[L] || "")}
              </div>
            `).join("")}
          </div>
          <p style="margin-top:0.625rem"><b>Resposta (para o quiz):</b> ${escapeHtml(it.resposta_correta)}</p>
          <p><b>Comentário:</b> ${escapeHtml(it.comentario_curto)}</p>
        </div>
      `;
    }).join("");

    setHTML("lista", html);
  } catch (err) {
    showError("conteudo", err);
  }
}

// 7) CartõesIA (render com “virar” simples)
async function pageCartoes() {
  const pastaId = qs("pasta_id");
  if (!pastaId) {
    showError("conteudo", new Error("Faltou pasta_id na URL."));
    return;
  }
  try {
    const cartoes = await apiGet(`/pastas/${pastaId}/cartoes-ia`);
    if (!cartoes.length) {
      setHTML("lista", "<p>Nenhum CartãoIA encontrado.</p>");
      return;
    }

    const html = cartoes.map((c) => `
      <div class="card">
        <h2>Cartão ${c.ordem}</h2>
        <div class="assunto">
          <p><b>Frente:</b> ${escapeHtml(c.frente)}</p>
          <button class="btn" onclick="document.getElementById('verso_${c.id}').style.display='block'">Ver verso</button>
          <div id="verso_${c.id}" style="display:none;margin-top:0.75rem;padding:0.75rem;border:0.0625rem dashed #ddd;border-radius:0.375rem">
            <b>Verso:</b> ${escapeHtml(c.verso)}
          </div>
        </div>
      </div>
    `).join("");

    setHTML("lista", html);
  } catch (err) {
    showError("conteudo", err);
  }
}

// 8) QuestõesIA (render)
async function pageQuestoesIA() {
  const pastaId = qs("pasta_id");
  if (!pastaId) {
    showError("conteudo", new Error("Faltou pasta_id na URL."));
    return;
  }
  try {
    const listas = await apiGet(`/pastas/${pastaId}/questoes-ia`);
    if (!listas.length) {
      setHTML("lista", "<p>Nenhuma QuestõesIA encontrada.</p>");
      return;
    }

    const pack = listas[0];
    let html = `<div class="card"><h2>${escapeHtml(pack.titulo)}</h2></div>`;

    html += pack.itens.map((it) => {
      const alts = it.alternativas || null;
      const com = it.comentario || null;

      return `
        <div class="card">
          <h2>${it.ordem}. ${escapeHtml(it.enunciado)}</h2>

          ${it.tipo === "MULTIPLA" && alts ? `
            <div class="list">
              ${["A","B","C","D","E"].map(L => `
                <div class="assunto">
                  <b>${L})</b> ${escapeHtml(alts[L] || "")}<br/>
                  <span style="opacity:.9"><b>Coment:</b> ${escapeHtml(com?.[L] || "")}</span>
                </div>
              `).join("")}
            </div>
          ` : ""}

          ${it.tipo === "CERTO_ERRADO" ? `
            <p><b>Comentário:</b> ${escapeHtml(com?.geral || "")}</p>
          ` : ""}

        </div>
      `;
    }).join("");

    setHTML("lista", html);
  } catch (err) {
    showError("conteudo", err);
  }
}

function corDesempenho(percentual) {
  if (percentual <= 59) return "#d32f2f";      // vermelho
  if (percentual <= 69) return "#1F4E79";      // azul normal
  return "#1F4E79";                            // azul destacado
}

function pesoDesempenho(percentual) {
  return percentual >= 70 ? "bold" : "normal";
}

async function calcularDesempenhoAssuntoInteratividade(assuntoId) {
  // Etapa 1: ainda não temos acertos reais salvos no banco.
  // Por enquanto, retorna null para mostrar "Ainda não iniciado".
  return null;
}

async function pageInteratividadeAssuntos() {
  const disciplinaId = qs("disciplina_id");
  const disciplinaNome = qs("disciplina_nome") || "";
  const cursoNome = qs("curso_nome") || "";

  const tituloCurso = document.getElementById("titulo_curso");
  const tituloDisciplina = document.getElementById("titulo_disciplina");
  const lista = document.getElementById("lista");

  if (tituloCurso) tituloCurso.innerText = cursoNome ? `📘 ${cursoNome}` : "";
  if (tituloDisciplina) tituloDisciplina.innerText = disciplinaNome;

  if (!disciplinaId || !lista) return;

  try {
    const assuntos = await apiGet(`/disciplinas/${disciplinaId}/assuntos`);

    lista.innerHTML = "";

    for (const a of assuntos) {
      const desempenho = await calcularDesempenhoAssuntoInteratividade(a.id);

      const pastas = await apiGet(`/assuntos/${a.id}/pastas`);
      const pastaInteratividade = pastas.find(p => p.tipo === "INTERATIVIDADE");

      const desempenhoHtml = desempenho === null

        ? `<span style="opacity:.65;">Ainda não iniciado</span>`
        : `<span style="
              color:${corDesempenho(desempenho)};
              font-weight:${pesoDesempenho(desempenho)};
            ">${desempenho}%</span>`;

      const div = document.createElement("div");
      div.className = "disciplina";
      div.style.padding = "0.625rem 0.875rem";

      div.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;">
          <div>
            <div style="font-weight:bold;">${escapeHtml(a.nome)}</div>
            <div style="margin-top:0.25rem;">
              Desempenho: ${desempenhoHtml}
            </div>
          </div>

          <a class="btn"
            href="interatividade.html?pasta_id=${pastaInteratividade?.id || ""}&assunto_id=${a.id}&assunto_nome=${encodeURIComponent(a.nome)}&disciplina_nome=${encodeURIComponent(disciplinaNome)}">
            Abrir
          </a>
        </div>
      `;

      lista.appendChild(div);
    }

  } catch (err) {
    lista.innerHTML = "<p>Erro ao carregar assuntos.</p>";
    console.error(err);
  }
}

function pageCurso() {
  const cursoId = qs("curso_id");
  const cursoNome = qs("curso_nome") || "";
  const contratacaoId = qs("contratacao_id");
  const demonstracaoId = qs("demonstracao_id");

  const contextoAcesso = contratacaoId
    ? `&contratacao_id=${encodeURIComponent(contratacaoId)}`
    : demonstracaoId
      ? `&demonstracao_id=${encodeURIComponent(demonstracaoId)}`
      : "";

  const tituloCurso = document.getElementById("titulo_curso");
  const acoes = document.getElementById("acoes_curso");

  if (tituloCurso) {
    tituloCurso.innerText = cursoNome || "Curso";
  }

  if (!cursoId || !acoes) {
    if (acoes) {
      acoes.innerHTML =
        "<p>Erro: curso não identificado.</p>";
    }

    return;
  }

  acoes.innerHTML = `

    <!-- CARD 1 -->
    <div class="disciplina curso-acao-card">

      <div class="curso-acao-linha">
        <div
          class="curso-acao-titulo curso-tooltip"
          data-tooltip="Disciplinas a serem estudadas para o cargo"
        >
          <span class="curso-acao-icone">📚</span> Disciplinas
        </div>

        <a
          class="btn curso-acao-btn"
          href="disciplinas.html?curso_id=${encodeURIComponent(cursoId)}&curso_nome=${encodeURIComponent(cursoNome)}${contextoAcesso}"
        >
          Abrir
        </a>
      </div>

      <!-- Temporário: para reativar Questões, remova somente style="display:none;" da linha abaixo. -->
      <div class="curso-acao-linha" style="display:none;">
        <div
          class="curso-acao-titulo curso-tooltip"
          data-tooltip="Questões. Treinar, treinar"
        >
          <span class="curso-acao-icone">📝</span> Questões
        </div>

        <a
          class="btn curso-acao-btn"
          href="questoes-disciplinas.html?curso_id=${encodeURIComponent(cursoId)}&curso_nome=${encodeURIComponent(cursoNome)}${contextoAcesso}"
        >
          Abrir
        </a>
      </div>

    </div>


    <!-- CARD 2 -->
    <div class="disciplina curso-acao-card">

      <div class="curso-acao-linha">
        <div
          class="curso-acao-titulo curso-tooltip"
          data-tooltip="Anotações que fiz para mim enquanto revisava questões."
        >
          <span class="curso-acao-icone">📝</span> Anotações
        </div>

        <a
          class="btn curso-acao-btn"
          href="minhas-anotacoes.html?curso_id=${encodeURIComponent(cursoId)}&curso_nome=${encodeURIComponent(cursoNome)}${contextoAcesso}"
        >
          Abrir
        </a>
      </div>

      <div class="curso-acao-linha">
        <div
          class="curso-acao-titulo curso-tooltip"
          data-tooltip="Mensagens que enviei ao professor enquanto revisava as questões"
        >
          <span class="curso-acao-icone">💬</span> Mensagens ao prof
        </div>

        <a
          class="btn curso-acao-btn"
          href="mensagens-prof.html?curso_id=${encodeURIComponent(cursoId)}&curso_nome=${encodeURIComponent(cursoNome)}${contextoAcesso}"
        >
          Abrir
        </a>
      </div>

    </div>


    <!-- CARD 3 -->
    <div class="disciplina curso-acao-card curso-acao-card-unico">

      <div class="curso-acao-linha">
        <div
          class="curso-acao-titulo curso-tooltip curso-acao-titulo-desempenho"
          data-tooltip="Como estou na foto"
        >
          <span class="curso-acao-icone">📊</span> Meu desempenho-guia
        </div>

        <a
          class="btn curso-acao-btn"
          href="dashboard.html?curso_id=${encodeURIComponent(cursoId)}&curso_nome=${encodeURIComponent(cursoNome)}${contextoAcesso}"
        >
          Abrir
        </a>
      </div>

    </div>


    <!-- CARD 4 -->
    <div class="disciplina curso-acao-card">

      <div class="curso-acao-linha">
        <div
          class="curso-acao-titulo curso-tooltip"
          data-tooltip="Questões que errei ou que marquei como difícil ou que assinalei para rever"
        >
          <span class="curso-acao-icone">🚨</span> Questões diferenciadas
        </div>

        <a
          class="btn curso-acao-btn"
          href="questoes-criticas.html?curso_id=${encodeURIComponent(cursoId)}&curso_nome=${encodeURIComponent(cursoNome)}${contextoAcesso}"
        >
          Abrir
        </a>
      </div>

      <div class="curso-acao-linha">
        <div
          class="curso-acao-titulo curso-tooltip"
          data-tooltip="Revisões automaticamente programadas de aulas que já concluí."
        >
          <span class="curso-acao-icone">🔁</span> Revisões
        </div>

        <a
          class="btn curso-acao-btn"
          href="revisoes-programadas.html?curso_id=${encodeURIComponent(cursoId)}&curso_nome=${encodeURIComponent(cursoNome)}${contextoAcesso}"
        >
          Abrir
        </a>
      </div>

    </div>

  `;
}

let dadosCursoInfo = null;
let disciplinaAbertaCursoInfo = null;
let cupomAplicadoCursoInfo = null;

function salvarEstadoCompraCursoInfo() {
  const selecionado =
    document.querySelector(
      "input[name='tipo_acesso']:checked"
    );

  if (
    !selecionado ||
    selecionado.value === "demo"
  ) {
    localStorage.removeItem(
      "estado_compra_curso"
    );

    return;
  }

  const estado = {
    curso_id:
      dadosCursoInfo?.id || null,

    tempo_acesso_id:
      Number(
        selecionado.dataset.tempoId
      ),

    codigo_cupom:
      cupomAplicadoCursoInfo
        ? cupomAplicadoCursoInfo.codigo_cupom
        : null
  };

  localStorage.setItem(
    "estado_compra_curso",
    JSON.stringify(estado)
  );
}


function limparEstadoCompraCursoInfo() {
  localStorage.removeItem(
    "estado_compra_curso"
  );
}

function formatarValorCursoInfo(cents) {
  return (Number(cents || 0) / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function alternarSecaoCursoInfo(id) {
  const alvo = document.getElementById(id);
  if (!alvo) return;
  const abrir = alvo.style.display === "none";
  for (const secao of ["informacoes_curso", "estrutura_curso"]) {
    const box = document.getElementById(secao);
    const expandido = abrir && secao === id;
    if (box) box.style.display = expandido ? "block" : "none";
    document.querySelector(`[aria-controls="${secao}"]`)?.setAttribute("aria-expanded", String(expandido));
  }
  if (abrir) {
    // Mede após a troca de alturas, incluindo o ajuste de scroll anchoring do navegador.
    const titulo = document.querySelector(`[aria-controls="${id}"]`)?.getBoundingClientRect();
    if (!titulo) return;
    const margem = 12;
    const linha = parseFloat(getComputedStyle(alvo).lineHeight) || 32;
    const inicio = alvo.getBoundingClientRect().top + Math.min(alvo.clientHeight, linha * 2);
    const deslocamento = titulo.top < 0
      ? titulo.top - margem
      : Math.min(Math.max(0, inicio - window.innerHeight + margem), Math.max(0, titulo.top - margem));
    if (deslocamento) window.scrollBy({ top: deslocamento, behavior: "instant" });
  }
}

function alternarEstruturaCursoInfo() {
  alternarSecaoCursoInfo("estrutura_curso");
}

function alternarInformacoesCursoInfo() {
  alternarSecaoCursoInfo("informacoes_curso");
}

function alternarDisciplinaCursoInfo(id) {
  disciplinaAbertaCursoInfo = disciplinaAbertaCursoInfo === id ? null : id;
  renderizarEstruturaCursoInfo();
}

let opcaoAcessoSelecionadaCursoInfo = null;

function alternarOpcaoAcessoCursoInfo(input) {

  const valorAtual =
    input.value;

  if (
    opcaoAcessoSelecionadaCursoInfo ===
    valorAtual
  ) {

    input.checked = false;

    opcaoAcessoSelecionadaCursoInfo =
      null;

  } else {

    opcaoAcessoSelecionadaCursoInfo =
      valorAtual;

  }

  controlarAvisoDemoCursoInfo();
}

function atualizarBotaoAcessoCursoInfo() {
  const btn = document.getElementById("btnAdquirirAgora");
  const selecionado = document.querySelector("input[name='tipo_acesso']:checked");
  if (!btn) return;
  btn.disabled = !selecionado || aquisicaoCursoInfoEmAndamento;
  btn.textContent = selecionado?.value === "demo" ? "Iniciar teste"
    : !selecionado && dadosCursoInfo?.publicado === false ? "Retomar pagamento" : "Adquirir agora";
}

function controlarAvisoDemoCursoInfo() {
  const selecionado =
    document.querySelector(
      "input[name='tipo_acesso']:checked"
    );

  const aviso =
    document.getElementById(
      "aviso_demo"
    );

  const boxCupom =
    document.getElementById(
      "box_cupom_desconto"
    );

  const ehDemo =
    selecionado &&
    selecionado.value === "demo";


  if (aviso) {
    aviso.style.display =
      ehDemo
        ? "block"
        : "none";
  }


  atualizarBotaoAcessoCursoInfo();


  if (boxCupom) {
    boxCupom.style.display =
      selecionado && !ehDemo
        ? "block"
        : "none";
  }

  limparCupomCursoInfo();

  if (ehDemo) {
    limparEstadoCompraCursoInfo();
  }

}

function limparCupomCursoInfo() {
  invalidarCupomDigitado();

  const campo =
    document.getElementById(
      "codigo_cupom_desconto"
    );

  const msg =
    document.getElementById(
      "msgCupomDesconto"
    );

  const resumo =
    document.getElementById(
      "resumoCupomDesconto"
    );

  if (campo) {
    campo.value = "";
  }

  if (msg) {
    msg.textContent = "";
  }

  if (resumo) {
    resumo.style.display = "none";
  }
}

function renderizarEstruturaCursoInfo() {
  const estrutura = document.getElementById("estrutura_curso");
  if (!estrutura || !dadosCursoInfo) return;

  const disciplinas = dadosCursoInfo.disciplinas || [];

  if (disciplinas.length === 0) {
    estrutura.innerHTML = "<p>Nenhuma disciplina cadastrada para este curso.</p>";
    return;
  }

  estrutura.innerHTML = disciplinas.map(d => `
    <div class="disciplina curso-info-disciplina">
      <div
        onclick="alternarDisciplinaCursoInfo(${d.id})"
        style="font-weight:bold;cursor:pointer;"
      >
        ${escapeHtml(d.nome)}
      </div>

      ${
        disciplinaAbertaCursoInfo === d.id
          ? `
            <div class="list" style="margin-top:0.625rem;">
              ${
                (d.assuntos || []).length === 0
                  ? `<p style="opacity:.75;">Nenhum assunto cadastrado.</p>`
                  : d.assuntos.map(a => `
                      <div class="curso-info-assunto">
                        ${escapeHtml(a.nome)}
                      </div>
                    `).join("")
              }
            </div>
          `
          : ""
      }
    </div>
  `).join("");
}

function renderizarOpcoesAcessoCursoInfo() {
  const box = document.getElementById("opcoes_acesso");
  if (!box || !dadosCursoInfo) return;

  opcaoAcessoSelecionadaCursoInfo = null;

  const tempos = dadosCursoInfo.tempos_acesso || [];

  const pagas = tempos.map(t => `
    <label class="assunto curso-info-opcao-acesso">
      <input
        type="radio"
        name="tipo_acesso"
        value="tempo_${t.id}"
        data-tempo-id="${t.id}"
        data-valor-cents="${t.valor_cents}"
        onclick="alternarOpcaoAcessoCursoInfo(this)"
      />
      <span class="curso-info-opcao-nome">${t.meses} meses</span>
      <strong class="curso-info-opcao-preco">${formatarValorCursoInfo(t.valor_cents)}</strong>
    </label>
  `).join("");

  const vendaDesativada = dadosCursoInfo.publicado === false;
  box.innerHTML = `
    ${vendaDesativada ? '<p role="status">Venda desativada. Você pode retomar um pagamento já iniciado selecionando o mesmo período e cupom. Seus acessos existentes permanecem disponíveis.</p>' : `
    <label class="assunto curso-info-opcao-acesso">
      <input
        type="radio"
        name="tipo_acesso"
        value="demo"
        onclick="alternarOpcaoAcessoCursoInfo(this)"
      />
      <span class="curso-info-opcao-nome">Teste gratuito</span>
      <strong class="curso-info-opcao-preco">Grátis</strong>
    </label>
    `}

    ${pagas}
  `;
  atualizarBotaoAcessoCursoInfo();
}

let aquisicaoCursoInfoEmAndamento = false;
async function adquirirAgoraCursoInfo() {
  if (aquisicaoCursoInfoEmAndamento) return;
  const msg = document.getElementById("msgCursoInfo");
  const selecionado = document.querySelector("input[name='tipo_acesso']:checked");

  if (!selecionado) {
    alert("Selecione uma opção de acesso.");
    return;
  }

  const token = getToken();

  if (!token) {
    salvarEstadoCompraCursoInfo();

    localStorage.setItem(
      "continuar_compra_apos_login",
      "1"
    );

    localStorage.setItem(
      "pos_login_redirect",
      window.location.pathname
        .split("/")
        .pop() +
      window.location.search
    );

    window.location.href =
      "login.html";

    return;
  }

  aquisicaoCursoInfoEmAndamento = true;
  document.getElementById("btnAdquirirAgora").disabled = true;
  try {
    if (selecionado.value === "demo") {
      msg.textContent = "Ativando acesso gratuito...";
      msg.style.color = "";

      await apiPostAuth(`/cursos/${dadosCursoInfo.id}/demonstracao`, {});

      window.location.href = "cursos.html";
      return;
    }

    const aceite = await obterAceiteJuridico();
    const tempoId = selecionado.dataset.tempoId;

    msg.textContent = "...";
    msg.style.color = "";

    localStorage.setItem(
      "voltar_para_compra",
      window.location.href
    );

    const r = await apiPostAuth(
      "/checkout/mercadopago",
      {
        ...aceite,
        tempo_acesso_id:
          Number(tempoId),

        codigo_cupom:
          cupomAplicadoCursoInfo
            ? cupomAplicadoCursoInfo.codigo_cupom
            : null
      },
      {politicaConferida: true}
    );

    localStorage.setItem("ultimo_curso_id_compra", String(dadosCursoInfo.id));
    localStorage.setItem("ultimo_checkout_curso_id", String(dadosCursoInfo.id));

    const url = r.init_point;

    if (!url) {
      throw new Error(
        "Checkout não retornou link de pagamento."
      );
    }

    localStorage.removeItem(
      "continuar_compra_apos_login"
    );

    window.location.href =
      url;

  } catch (err) {
    err = await tratarErroJuridico(err);
    if (tratarErroCompra(err)) return;
    console.error(err);

    document.body.style.visibility =
      "visible";

    let mensagemErro =
      String(
        err?.message ||
        "Não foi possível iniciar o acesso."
      );

    // restante do catch...

    try {
      const erroJson = JSON.parse(mensagemErro);

      if (erroJson?.detail) {
        mensagemErro = erroJson.detail;
      }
    } catch {
      // Se não for JSON, mantém a mensagem original.
    }

    msg.textContent = "Erro ao iniciar acesso.\n" + mensagemErro;

    msg.style.whiteSpace = "pre-line";
    msg.style.color = "#8a1f1f";
  } finally {
    aquisicaoCursoInfoEmAndamento = false;
    atualizarBotaoAcessoCursoInfo();
  }
}

async function pageCursoInfo() {
  const cursoId =
    qs("curso_id");

  const cursoNome =
    qs("curso_nome") || "";

  const continuarCompraPendente =
    localStorage.getItem(
      "continuar_compra_apos_login"
    ) === "1" &&
    !!getToken();

  if (continuarCompraPendente) {
    document.body.style.visibility =
      "hidden";
  }

  const tituloCurso =
    document.getElementById(
      "titulo_curso"
    );

  const informacoes =
    document.getElementById(
      "informacoes_curso"
    );

  const btnAdquirirAgora =
    document.getElementById(
      "btnAdquirirAgora"
    );

  const btnAplicarCupom =
    document.getElementById(
      "btnAplicarCupom"
    );

  if (!cursoId) {
    if (tituloCurso) tituloCurso.innerText = "Curso";
    document.body.style.visibility =
      "visible";

    const msg =
      document.getElementById(
        "msgCursoInfo"
      );

    if (msg) {
      msg.textContent =
        "Curso não identificado.";
    }

    return;
  }

  try {
    dadosCursoInfo =
      await apiGet(
        `/public/cursos/${cursoId}/checkout`
      );

    if (tituloCurso) {
      tituloCurso.innerText =
        dadosCursoInfo.nome || "Curso";
    }

    if (informacoes) {
      DescricaoPublica.renderizar(informacoes, dadosCursoInfo.descricao_publica, dadosCursoInfo.descricao_publica_html);
    }

    renderizarEstruturaCursoInfo();

    renderizarOpcoesAcessoCursoInfo();

    if (btnAdquirirAgora) {
      btnAdquirirAgora.onclick =
        adquirirAgoraCursoInfo;
    }

    const campoCupom = document.getElementById("codigo_cupom_desconto");
    if (campoCupom) campoCupom.oninput = invalidarCupomDigitado;
    if (btnAplicarCupom) {
      btnAplicarCupom.onclick =
        aplicarCupomCursoInfo;
    }

    // Restaura somente a escolha explícita de uma compra interrompida pelo login.
    // Uma visita comum, inclusive com estado antigo salvo, começa sem seleção.
    if (continuarCompraPendente) await restaurarEstadoCompraCursoInfo();

    const continuarCompra =
      localStorage.getItem(
        "continuar_compra_apos_login"
      );

    if (
      continuarCompra === "1" &&
      getToken()
    ) {
      localStorage.removeItem(
        "continuar_compra_apos_login"
      );

      if (document.querySelector("input[name='tipo_acesso']:checked")) {
        await adquirirAgoraCursoInfo();
        return;
      }
    }

    document.body.style.visibility =
      "visible";

  } catch (err) {
    console.error(err);
    if (tituloCurso && !dadosCursoInfo) tituloCurso.innerText = "Curso";

    document.body.style.visibility =
      "visible";

    const msg =
      document.getElementById(
        "msgCursoInfo"
      );

    if (msg) {
      msg.textContent =
        "Erro ao carregar informações do curso.";

      msg.style.color =
        "#8a1f1f";
    }
  }
}

const anoAtualCursoInfo = document.getElementById("ano_atual");
if (anoAtualCursoInfo) {
  anoAtualCursoInfo.textContent = new Date().getFullYear();
}

// Dispatcher
window.onload = async () => {
  if (window.AdminAcesso && !(await AdminAcesso.exigir())) return;
  const page = document.body.getAttribute("data-page");
  // Meus Cursos inicia no DOMContentLoaded, sem aguardar recursos da janela.
  if (page === "disciplinas") pageDisciplinas();
  if (page === "assuntos") pageAssuntos();
  if (page === "pastas") pagePastas();
  if (page === "interatividade") pageInteratividade();
  if (page === "quiz") pageQuiz();
  if (page === "cartoes") pageCartoes();
  if (page === "questoesia") pageQuestoesIA();
  if (page === "interatividade-disciplinas") {
    pageInteratividadeDisciplinas();
  }
  if (page === "interatividade-assuntos") pageInteratividadeAssuntos();
  if (page === "curso") pageCurso();
  if (page === "questoes-disciplinas") pageQuestoesDisciplinas();
  if (page === "questoes-assuntos") pageQuestoesAssuntos();
  if (page === "questoes-pratica") pageQuestoesPratica();
  if (page === "admin-questoes-pratica") pageAdminQuestoesPratica();

  // ✅ NOVO: tenta bindar o botão “Entre e comece a estudar” na HOME (se existir)
  bindBotaoEntrarEEstudarSeExistir();
};

async function logout() {
  const origem = { token: getToken(), generation: localStorage.getItem("auth_generation") };
  if (!window.Sessao) await carregarSessao();
  if (!Sessao.encerrar(origem)) return;

  const inAdmin = window.location.pathname.includes("/admin/");
  window.location.href = inAdmin ? "../index.html" : "index.html";
}

// HOME (pública): lista cursos disponíveis para compra
let cursosPublicosCache = [];
let areaSelecionada = "TODOS";
let mostrarTodosCursos = false;
let ufPublicaSelecionada = "";
let orgaoPublicoSelecionado = "";

// Cada caminho corresponde a uma seleção inicial, não a um filtro permanente.
const campanhasPublicas = {
  "/concursopinhais2026": { uf: "PR", orgao: "PREFEITURA DE PINHAIS", ano: 2026 },
  "/concursosaojorgedoivai2026": { uf: "PR", orgao: "PREFEITURA DE SÃO JORGE DO IVAÍ", ano: 2026 },
};
let campanhaPublicaAtiva = campanhasPublicas[window.location.pathname.replace(/\/$/, "")] || null;
if (campanhaPublicaAtiva) {
  ufPublicaSelecionada = campanhaPublicaAtiva.uf;
  orgaoPublicoSelecionado = campanhaPublicaAtiva.orgao;
}

// Aceita somente abrangências cadastrais reconhecidas; não cria opções vazias.
const ufsPublicasValidas = new Set("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO NACIONAL".split(" "));
function ufPublica(curso) {
  const uf = typeof curso.uf === "string" ? curso.uf.trim().toUpperCase() : "";
  return ufsPublicasValidas.has(uf) ? uf : "";
}
function nomeOrgaoPublico(curso) {
  return typeof curso.orgao === "string" ? curso.orgao.trim().replace(/\s+/g, " ") : "";
}
function chaveOrgaoPublico(curso) {
  return nomeOrgaoPublico(curso).toLocaleUpperCase("pt-BR");
}
function renderizarFiltrosCursosPublicos() {
  const ufsEl = document.getElementById("filtro-ufs");
  const orgaosEl = document.getElementById("filtro-orgaos");
  if (!ufsEl || !orgaosEl) return;
  const cursos = cursosPublicosCache.filter(c => c.ativo);
  const ufs = [...new Set([...cursos.map(ufPublica).filter(Boolean), ...(campanhaPublicaAtiva ? [campanhaPublicaAtiva.uf] : [])])].sort();
  if (ufPublicaSelecionada && !ufs.includes(ufPublicaSelecionada)) {
    ufPublicaSelecionada = "";
    orgaoPublicoSelecionado = "";
  }
  const orgaos = new Map();
  cursos.filter(c => ufPublica(c) === ufPublicaSelecionada).forEach(c => {
    const chave = chaveOrgaoPublico(c);
    if (chave && !orgaos.has(chave)) orgaos.set(chave, nomeOrgaoPublico(c));
  });
  if (campanhaPublicaAtiva && !orgaos.has(campanhaPublicaAtiva.orgao)) {
    orgaos.set(campanhaPublicaAtiva.orgao, campanhaPublicaAtiva.orgao);
  }
  if (orgaoPublicoSelecionado && !orgaos.has(orgaoPublicoSelecionado)) orgaoPublicoSelecionado = "";
  function botao(texto, selecionado, acao) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = texto;
    el.setAttribute("aria-pressed", String(selecionado));
    el.addEventListener("click", () => {
      const grupo = el.parentElement.id;
      const indice = [...el.parentElement.children].indexOf(el);
      acao();
      if (campanhaPublicaAtiva && (ufPublicaSelecionada !== campanhaPublicaAtiva.uf || orgaoPublicoSelecionado !== campanhaPublicaAtiva.orgao)) {
        campanhaPublicaAtiva = null;
        window.history.replaceState(window.history.state, "", "/" + window.location.search + window.location.hash);
      }
      renderizarFiltrosCursosPublicos();
      renderizarCursosPublicos();
      document.getElementById(grupo).children[indice]?.focus();
    });
    return el;
  }
  ufsEl.replaceChildren();
  const opcoes = ["", ...ufs.filter(uf => uf !== "NACIONAL"), ...ufs.filter(uf => uf === "NACIONAL")];
  opcoes.forEach(uf => ufsEl.append(botao(uf || "Todos", uf === ufPublicaSelecionada, () => {
    if (uf !== ufPublicaSelecionada) orgaoPublicoSelecionado = "";
    ufPublicaSelecionada = uf;
    if (!uf) orgaoPublicoSelecionado = "";
  })));
  orgaosEl.replaceChildren();
  orgaosEl.hidden = !ufPublicaSelecionada;
  if (ufPublicaSelecionada) {
    orgaosEl.append(botao("Todos", !orgaoPublicoSelecionado, () => {
      orgaoPublicoSelecionado = "";
    }));
  }
  [...orgaos.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR")).forEach(([chave, nome]) => {
    orgaosEl.append(botao(nome, chave === orgaoPublicoSelecionado, () => {
      orgaoPublicoSelecionado = orgaoPublicoSelecionado === chave ? "" : chave;
    }));
  });
}


function identificarAreaCurso(nome) {
  const n = String(nome || "").toUpperCase();

  if (n.includes("PROFESSOR") || n.includes("SEDUC") || n.includes("EDUCAÇÃO") || n.includes("EDUCACAO")) {
    return "EDUCAÇÃO";
  }

  if (n.includes("SAÚDE") || n.includes("SAUDE") || n.includes("AGENTE COMUNITÁRIO") || n.includes("AGENTE COMUNITARIO")) {
    return "SAÚDE";
  }

  if (n.includes("TJ") || n.includes("JUDICIÁRIO") || n.includes("JUDICIARIO")) {
    return "TRIBUNAIS";
  }

  if (n.includes("DPE") || n.includes("DEFENSORIA")) {
    return "DPE";
  }

  if (n.includes("FISCAL") || n.includes("SEFAZ") || n.includes("ISS")) {
    return "FISCAL";
  }

  return "OUTROS";
}

function filtrarCursosPorArea(area) {
  areaSelecionada = area;
  mostrarTodosCursos = false;
  renderizarCursosPublicos();
}

function renderizarCursosPublicos() {
  const el = document.getElementById("lista-cursos-publicos");
  const maisBox = document.getElementById("mais-cursos-box");

  if (!el) return;

  const busca = (document.getElementById("buscaCurso")?.value || "")
    .trim()
    .toUpperCase();

  let cursos = [...cursosPublicosCache]
    .filter(c => c.ativo)
    .sort((a, b) => a.nome.localeCompare(b.nome));

  if (ufPublicaSelecionada) cursos = cursos.filter(c => ufPublica(c) === ufPublicaSelecionada);
  if (orgaoPublicoSelecionado) cursos = cursos.filter(c => chaveOrgaoPublico(c) === orgaoPublicoSelecionado);
  if (campanhaPublicaAtiva) cursos = cursos.filter(c => c.publicado === true && c.ano === campanhaPublicaAtiva.ano);

  if (areaSelecionada !== "TODOS") {
    cursos = cursos.filter(c => identificarAreaCurso(c.nome) === areaSelecionada);
  }

  if (busca) {
    cursos = cursos.filter(c => c.nome.toUpperCase().includes(busca));
  }

  const escolaridade = document.getElementById("filtroEscolaridadePublico")?.value || "";
  if (escolaridade) cursos = cursos.filter(c => c.escolaridade === escolaridade);

  const limiteInicial = 4;
  const cursosVisiveis = mostrarTodosCursos
    ? cursos
    : cursos.slice(0, limiteInicial);

  el.innerHTML = cursosVisiveis.map(c => {
    // Conserva o espaçamento interno aplicado aos cartões com metadados.
    const texto = valor => typeof valor === "string" ? valor.trim() : "";
    const temMetadados = texto(c.orgao) || texto(c.uf) ||
      (typeof c.ano === "number" && Number.isInteger(c.ano) ? String(c.ano) : texto(c.ano));
    return `
      <a
        class="curso-linha curso-publico-card${temMetadados ? " curso-publico-com-meta" : ""}"
        title="${escapeHtml(c.nome)}"
        href="curso-info.html?curso_id=${c.id}&curso_nome=${encodeURIComponent(c.nome)}"
      >
        <span class="home-course-icon" aria-hidden="true">
          <img src="assets/book-check-course.svg?v=3" alt="" width="64" height="58">
        </span>
        <span class="home-course-content">
          <span class="curso-publico-nome">${escapeHtml(c.nome)}</span>
        </span>
      </a>
    `;
  }).join("") || "<p>Nenhum curso encontrado.</p>";

  if (maisBox) {
    if (cursos.length > limiteInicial && !mostrarTodosCursos) {
      maisBox.innerHTML = `
        <button class="btn" aria-controls="lista-cursos-publicos" aria-expanded="false" onclick="mostrarTodosCursos = true; renderizarCursosPublicos();">
          Mostrar mais
        </button>
      `;
    } else if (cursos.length > limiteInicial && mostrarTodosCursos) {
      maisBox.innerHTML = `
        <button class="btn" aria-controls="lista-cursos-publicos" aria-expanded="true" onclick="mostrarTodosCursos = false; renderizarCursosPublicos();">
          Mostrar menos
        </button>
      `;
    } else {
      maisBox.innerHTML = "";
    }
  }
}

async function pageHomeCursosPublico() {
  try {
    cursosPublicosCache = await apiGet("/cursos-publicos");
    renderizarFiltrosCursosPublicos();
    renderizarCursosPublicos();
  } catch (err) {
    showError("lista-cursos-publicos", err);
  }
}

let checkoutEmAndamento = false;

async function comprarCursoFromHome(cursoId) {
  localStorage.setItem("ultimo_curso_id_compra", String(cursoId));
  localStorage.setItem("ultimo_checkout_curso_id", String(cursoId));

  window.location.href = `checkout.html?curso_id=${encodeURIComponent(cursoId)}&origem=inicio`;
}

async function pageInteratividadeDisciplinas() {

  const cursoId = qs("curso_id");
  const cursoNome = qs("curso_nome") || "";

  const titulo = document.getElementById("titulo_curso");

  if (titulo) {
    titulo.innerText = cursoNome;
  }

  const lista = document.getElementById("lista");

  if (!cursoId || !lista) return;

  try {

    const disciplinas = await apiGet(`/cursos/${cursoId}/disciplinas`);

    lista.innerHTML = "";

    disciplinas.forEach(d => {

      const div = document.createElement("div");

      div.className = "disciplina";
      div.style.padding = "0.625rem 0.875rem";

      div.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;">

          <div style="font-weight:bold;">
            ${escapeHtml(d.nome)}
          </div>

          <a class="btn"
            href="interatividade-assuntos.html?disciplina_id=${d.id}&disciplina_nome=${encodeURIComponent(d.nome)}&curso_nome=${encodeURIComponent(cursoNome)}">
            Abrir
          </a>

        </div>
      `;

      lista.appendChild(div);

    });

  } catch (err) {

    lista.innerHTML = `
      <p>Erro ao carregar disciplinas.</p>
    `;

    console.error(err);
  }
}

function voltarParaDisciplinas() {
  const urlSalva = localStorage.getItem("voltar_para_disciplinas");

  if (urlSalva) {
    window.location.href = urlSalva;
    return;
  }

  window.location.href = "cursos.html";
}

function voltarParaCurso() {
  const urlSalva = localStorage.getItem("voltar_para_curso");

  if (urlSalva) {
    window.location.href = urlSalva;
    return;
  }

  const cursoId = qs("curso_id");
  const cursoNome = qs("curso_nome") || "";

  if (cursoId) {
    window.location.href =
      `curso.html?curso_id=${encodeURIComponent(cursoId)}&curso_nome=${encodeURIComponent(cursoNome)}`;
    return;
  }

  window.location.href = "cursos.html";
}

function contextoQuestoesPratica() {
  const contexto = {};
  for (const campo of ["contratacao_id", "demonstracao_id"]) {
    const valor = qs(campo);
    if (valor) contexto[campo] = Number(valor);
  }
  return contexto;
}

function contextoQuestoesPraticaQuery() {
  const query = new URLSearchParams(contextoQuestoesPratica()).toString();
  return query ? `?${query}` : "";
}

function contextoQuestoesPraticaRetorno() {
  return contextoQuestoesPraticaQuery().replace(/^\?/, "&");
}

let tokenSessaoQuestaoPratica = null;
let enviandoRespostaPratica = false;
let carregandoQuestaoPratica = false;

async function pageQuestoesDisciplinas() {
  const cursoId = qs("curso_id");
  const cursoNome = qs("curso_nome") || "";
  const contratacaoId = qs("contratacao_id");
  const demonstracaoId = qs("demonstracao_id");
  const contextoAcesso = contratacaoId
    ? `&contratacao_id=${encodeURIComponent(contratacaoId)}`
    : demonstracaoId
      ? `&demonstracao_id=${encodeURIComponent(demonstracaoId)}`
      : "";


  const tituloCursoNome =
    document.getElementById("titulo_curso_nome");

  const lista =
    document.getElementById("lista");

  if (tituloCursoNome) {
    tituloCursoNome.innerText =
      cursoNome || "Curso";
  }

  if (!cursoId || !lista) {
    if (lista) {
      lista.innerHTML =
        "<p>Curso não identificado.</p>";
    }

    return;
  }

  try {
    const disciplinas = await apiGetAuth(
      `/cursos/${cursoId}/disciplinas-proprias${contextoQuestoesPraticaQuery()}`
    );

    lista.innerHTML = "";

    if (
      !disciplinas ||
      disciplinas.length === 0
    ) {
      lista.innerHTML =
        "<p>Nenhuma disciplina encontrada para este curso.</p>";

      return;
    }

    disciplinas.forEach(d => {
      const div =
        document.createElement("div");

      div.className = "disciplina questoes-disciplina-card";

      if (d.bloqueada) {
        div.classList.add("questoes-disciplina-bloqueada");
      }

      div.innerHTML = `
        <div class="questoes-disciplina-linha">

          <div class="questoes-disciplina-nome">
            ${escapeHtml(d.nome)}
          </div>

          ${
            d.bloqueada
              ? `
                <span
                  class="btn questoes-disciplina-btn questoes-disciplina-btn-bloqueado"
                  title="Disponível no acesso completo"
                >
                  Abrir
                </span>
              `
              : `
                <a
                  class="btn questoes-disciplina-btn"
                  href="questoes-assuntos.html?curso_id=${encodeURIComponent(cursoId)}&curso_nome=${encodeURIComponent(cursoNome)}&disciplina_id=${encodeURIComponent(d.id)}&disciplina_nome=${encodeURIComponent(d.nome)}${contextoAcesso}"
                >
                  Abrir
                </a>
              `
          }

        </div>
      `;

      lista.appendChild(div);
    });

  } catch (err) {
    console.error(err);

    lista.innerHTML = `
      <div class="card">
        Erro ao carregar disciplinas.
      </div>
    `;
  }
}

async function pageQuestoesAssuntos() {
  const cursoId = qs("curso_id");
  const cursoNome = qs("curso_nome") || "";
  const disciplinaId = qs("disciplina_id");
  const disciplinaNome = qs("disciplina_nome") || "";
  const contratacaoId = qs("contratacao_id");
  const demonstracaoId = qs("demonstracao_id");
  const contextoAcesso = contratacaoId
    ? `&contratacao_id=${encodeURIComponent(contratacaoId)}`
    : demonstracaoId
      ? `&demonstracao_id=${encodeURIComponent(demonstracaoId)}`
      : "";


  const tituloCursoNome =
    document.getElementById("titulo_curso_nome");

  const nomeDisciplinaCard =
    document.getElementById("nome_disciplina_card");

  const lista =
    document.getElementById("lista");

  /*
    Cabeçalho:
    Guarda Municipal Porto Velho 2026
    📝 Questões
  */
  if (tituloCursoNome) {
    tituloCursoNome.innerText =
      cursoNome || "Curso";
  }

  /*
    Card:
    Disciplina: Direitos Humanos
  */
  if (nomeDisciplinaCard) {
    nomeDisciplinaCard.innerText =
      disciplinaNome || "Disciplina";
  }

  if (!disciplinaId || !lista) {
    if (lista) {
      lista.innerHTML =
        "<p>Disciplina não identificada.</p>";
    }

    return;
  }

  try {
    const assuntos = await apiGetAuth(
      `/disciplinas-proprias/${disciplinaId}/assuntos-proprios${contextoQuestoesPraticaQuery()}`
    );

    lista.innerHTML = "";

    if (!assuntos || assuntos.length === 0) {
      lista.innerHTML =
        "<p>Nenhum assunto encontrado para esta disciplina.</p>";

      return;
    }

    assuntos.forEach(a => {
      const div =
        document.createElement("div");

      div.className =
        "assunto questoes-assunto-card";

      div.innerHTML = `
        <div class="questoes-assunto-linha">

          <div class="questoes-assunto-nome">
            ${escapeHtml(a.nome)}
          </div>

          <a
            class="btn questoes-assunto-btn"
            href="questoes-pratica.html?curso_id=${encodeURIComponent(cursoId)}&curso_nome=${encodeURIComponent(cursoNome)}&disciplina_id=${encodeURIComponent(disciplinaId)}&disciplina_nome=${encodeURIComponent(disciplinaNome)}&assunto_id=${encodeURIComponent(a.id)}&assunto_nome=${encodeURIComponent(a.nome)}${contextoAcesso}"
          >
            Abrir
          </a>

        </div>
      `;

      lista.appendChild(div);
    });

  } catch (err) {
    console.error(err);

    lista.innerHTML =
      "<p>Erro ao carregar assuntos.</p>";
  }
}

let questaoPraticaAtual = null;
let filtrosQuestoesPratica = ["TODAS"];
let filtrosQuestoesDisponiveis = null;
let idsQuestoesSessaoPratica = null;

async function pageQuestoesPratica() {
  const cursoNome =
    qs("curso_nome") || "";

  const assuntoId =
    qs("assunto_id");

  const area =
    document.getElementById("area_questao");

  const tituloCursoNome =
    document.getElementById("titulo_curso_nome");

  if (tituloCursoNome) {
    tituloCursoNome.innerText =
      cursoNome || "Curso";
  }

  if (!assuntoId || !area) {
    return;
  }

  try {
    await carregarFiltrosQuestoesPratica();
    await carregarProximaQuestaoPratica();
  } catch (err) {
    area.innerHTML = `<div class="card"><p>${escapeHtml(err.message)}</p>
      <button class="btn" onclick="pageQuestoesPratica()">Tentar novamente</button></div>`;
  }
}

async function carregarProximaQuestaoPratica() {
  const assuntoId = qs("assunto_id");
  const area = document.getElementById("area_questao");

  if (carregandoQuestaoPratica || enviandoRespostaPratica) return;
  carregandoQuestaoPratica = true;
  tokenSessaoQuestaoPratica = null;
  questaoPraticaAtual = null;
  try {
    const dados = await apiPostAuth(
      `/curso-assuntos-proprios/${assuntoId}/questoes-pratica/proxima`,
      {
        ...contextoQuestoesPratica(),
        filtros: filtrosQuestoesPratica,
        ids_questoes_sessao: idsQuestoesSessaoPratica
      }
    );

    questaoPraticaAtual = dados.questao;

    idsQuestoesSessaoPratica = dados.ids_questoes_sessao;
    tokenSessaoQuestaoPratica = dados.token_sessao;

    const tipo = String(questaoPraticaAtual.tipo || "").toUpperCase();
    const alternativas = questaoPraticaAtual.alternativas || [];

    let opcoesRespostaHtml = "";

    if (tipo === "CERTO_ERRADO") {
      opcoesRespostaHtml = `
        <label class="questoes-pratica-alternativa">
          <input
            type="radio"
            name="resposta_aluno"
            value="C"
          >

          <span>CERTO</span>
        </label>

        <label class="questoes-pratica-alternativa">
          <input
            type="radio"
            name="resposta_aluno"
            value="E"
          >

          <span>ERRADO</span>
        </label>

        <label
          class="questoes-pratica-alternativa questoes-pratica-nao-sei"
          style="margin-top:0.625rem;"
        >
          <input
            type="radio"
            name="resposta_aluno"
            value="NAO_SEI"
          >

          <span>Não sei e prefiro não marcar</span>
        </label>
      `;
    }

    if (tipo === "MULTIPLA") {
      opcoesRespostaHtml = alternativas.map(alt => `
        <label class="questoes-pratica-alternativa">
          <input
            type="radio"
            name="resposta_aluno"
            value="${escapeHtml(alt.letra)}"
          >

          <span>
            <strong>${escapeHtml(alt.letra)})</strong>
            ${escapeHtml(alt.texto)}
          </span>
        </label>
      `).join("");
    }

    area.innerHTML = `
      ${montarFiltrosQuestoesPraticaHtml()}

      <div class="card questoes-pratica-questao-card">

        <h2 class="questoes-pratica-numero">
          Questão ${dados.numero_questao}
        </h2>

        <div class="questoes-pratica-enunciado">
          ${escapeHtml(questaoPraticaAtual.enunciado)}
        </div>

        <div class="questoes-pratica-respostas-bloco">

          <div class="questoes-pratica-alternativas">

            ${
              tipo === "CERTO_ERRADO"
                ? `
                  <div class="questoes-pratica-orientacao">
                    Marque sua resposta:
                  </div>
                `
                : ""
            }

            ${opcoesRespostaHtml}

          </div>

          <div class="questoes-pratica-rever">
            <label>
              <input
                type="checkbox"
                id="rever_questao"
              >

              Rever esta questão
            </label>
          </div>

        </div>

        <div class="questoes-pratica-dificuldade">

          <div class="questoes-pratica-dificuldade-titulo">
            Considero esta questão:
          </div>

          <div class="questoes-pratica-dificuldade-opcoes">

            <label>
              <input
                type="radio"
                name="dificuldade_questao"
                value="FACIL"
              >
              Fácil
            </label>

            <label>
              <input
                type="radio"
                name="dificuldade_questao"
                value="MEDIA"
              >
              Média
            </label>

            <label>
              <input
                type="radio"
                name="dificuldade_questao"
                value="DIFICIL"
              >
              Difícil
            </label>

          </div>

        </div>

        <div
          id="mensagem_questao"
          class="questoes-pratica-mensagem"
        ></div>

        <div
          id="questoes_pratica_acoes_iniciais"
          class="questoes-pratica-acoes"
        >

          <button
            class="btn questoes-pratica-btn questoes-pratica-btn-responder"
            onclick="responderQuestaoPratica()"
          >
            Responder
          </button>

          <button
            class="btn questoes-pratica-btn"
            onclick="continuarDepoisQuestoesPratica()"
          >
            Continuar depois
          </button>

        </div>

      </div>
    `;

  } catch (err) {
    area.innerHTML = `
      <div class="card">
        <h2>Erro</h2>
        <pre style="white-space:pre-wrap">${escapeHtml(err.message)}</pre>
        <button class="btn" onclick="reiniciarSessaoQuestoesPratica()">Tentar novamente</button>
      </div>
    `;
  } finally {
    carregandoQuestaoPratica = false;
  }
}

async function reiniciarSessaoQuestoesPratica() {
  idsQuestoesSessaoPratica = null;
  await pageQuestoesPratica();
}

async function responderQuestaoPratica() {
  if (!questaoPraticaAtual || !tokenSessaoQuestaoPratica || enviandoRespostaPratica) return;

  const respostaSelecionada = document.querySelector("input[name='resposta_aluno']:checked");
  const dificuldadeSelecionada = document.querySelector("input[name='dificuldade_questao']:checked");
  const rever = document.getElementById("rever_questao")?.checked || false;
  const mensagem = document.getElementById("mensagem_questao");

  if (!respostaSelecionada) {
    mensagem.innerHTML = `<div style="color:#b45309;font-weight:bold;">Marque uma resposta antes de continuar.</div>`;
    return;
  }

  if (!dificuldadeSelecionada) {
    mensagem.innerHTML = `<div style="color:#b45309;font-weight:bold;">Classifique a questão antes de responder.</div>`;
    return;
  }

  const respostaAluno = respostaSelecionada.value;
  const dificuldade = dificuldadeSelecionada.value;
  enviandoRespostaPratica = true;
  const botao = document.querySelector("button[onclick='responderQuestaoPratica()']");
  if (botao) botao.disabled = true;
  let resultado;
  try {
    resultado = await apiPostAuth(`/questoes-pratica/${questaoPraticaAtual.id}/responder`, {
      ...contextoQuestoesPratica(),
      resposta_marcada: respostaAluno,
      dificuldade_marcada: dificuldade,
      rever,
      filtros: filtrosQuestoesPratica,
      token_sessao: tokenSessaoQuestaoPratica
    });
    tokenSessaoQuestaoPratica = null;
  } catch (err) {
    mensagem.innerHTML = `<p>${escapeHtml(err.message)}</p>
      <button class="btn" onclick="reiniciarSessaoQuestoesPratica()">Recarregar questão</button>`;
    if (botao) botao.disabled = false;
    enviandoRespostaPratica = false;
    return;
  }
  enviandoRespostaPratica = false;
  const naoSoube = resultado.nao_soube;
  const acertou = resultado.acertou;
  const gabarito = resultado.gabarito;

  const resultadoHtml = naoSoube
    ? `<div style="color:#b45309;font-weight:bold;">Registrado para revisar depois.</div>`
    : acertou
      ? `<div style="color:#16a34a;font-weight:bold;">${mensagemAcertoAleatoria()} ✓</div>`
      : `<div style="color:#dc2626;font-weight:bold;">Não foi desta vez.</div>`;

  const tipoQuestao =
    questaoPraticaAtual?.tipo_questao ||
    questaoPraticaAtual?.tipo ||
    "";

  let gabaritoExibido = gabarito;

  if (tipoQuestao === "CERTO_ERRADO") {
    if (gabarito === "C") {
      gabaritoExibido = "CERTO";
    } else if (gabarito === "E") {
      gabaritoExibido = "ERRADO";
    }
  }

  mensagem.innerHTML = `
    ${resultadoHtml}

    <div style="margin-top:0.75rem;">
      Gabarito: ${escapeHtml(gabaritoExibido)}
    </div>

    ${
      resultado.comentario
        ? `<div style="margin-top:0.625rem;">Comentário:<br>${escapeHtml(resultado.comentario)}</div>`
        : ""
    }

    <div class="questoes-pratica-acoes">
      <button
        id="btn_proxima_questao"
        class="btn questoes-pratica-btn"
        style="min-width:7.6875rem;"
        onclick="carregarProximaQuestaoPratica()"
      >
        Próxima
      </button>

      <button
        class="btn questoes-pratica-btn"
        onclick="continuarDepoisQuestoesPratica()"
      >
        Continuar depois
      </button>
    </div>
  `;

  if (!naoSoube && acertou === false) {
    destacarAlternativasErro(respostaAluno, gabarito);
  }

  setTimeout(() => {
    document.getElementById("btn_proxima_questao")?.focus();
  }, 0);

  const acoesIniciais =
    document.getElementById(
      "questoes_pratica_acoes_iniciais"
    );

  if (acoesIniciais) {
    acoesIniciais.style.display = "none";
  }
  try {
    await carregarFiltrosQuestoesPratica();
    const filtros = document.querySelector(".questoes-pratica-filtros-card");
    if (filtros) {
      const temporario = document.createElement("div");
      temporario.innerHTML = montarFiltrosQuestoesPraticaHtml();
      filtros.replaceWith(temporario.querySelector(".questoes-pratica-filtros-card"));
    }
  } catch (err) {
    mensagem.insertAdjacentHTML("beforeend", `<p>Resposta registrada; falha ao atualizar filtros: ${escapeHtml(err.message)}</p>`);
  }

  } // fecha responderQuestaoPratica

  function destacarAlternativasErro(respostaAluno, gabarito) {
    const opcoes =
      document.querySelectorAll(
        "input[name='resposta_aluno']"
      );

    opcoes.forEach(input => {
      const label =
        input.closest("label");

      if (!label) return;

      const valor =
        input.value;

      if (valor === gabarito) {
        label.style.color =
          "#16a34a";

        label.style.fontWeight =
          "bold";
      }

      if (
        valor === respostaAluno &&
        valor !== gabarito
      ) {
        label.style.color =
          "#dc2626";

        label.style.fontWeight =
          "bold";
      }
    });
  }

function mensagemAcertoAleatoria() {
  const opcoes = ["Isso", "Boa", "Exato"];
  const indice = Math.floor(Math.random() * opcoes.length);
  return opcoes[indice];
}

function continuarDepoisQuestoesPratica() {
  const confirmar = confirm("Deseja realmente sair?");

  if (!confirmar) return;

  const cursoId = qs("curso_id");
  const cursoNome = qs("curso_nome") || "";
  const disciplinaId = qs("disciplina_id");
  const disciplinaNome = qs("disciplina_nome") || "";

  idsQuestoesSessaoPratica = null;

  window.location.href =
    `questoes-assuntos.html?curso_id=${encodeURIComponent(cursoId || "")}` +
    `&curso_nome=${encodeURIComponent(cursoNome)}` +
    `&disciplina_id=${encodeURIComponent(disciplinaId || "")}` +
    `&disciplina_nome=${encodeURIComponent(disciplinaNome)}` + contextoQuestoesPraticaRetorno();
}

async function carregarFiltrosQuestoesPratica() {
  const assuntoId = qs("assunto_id");

  filtrosQuestoesDisponiveis = await apiGetAuth(
    `/curso-assuntos-proprios/${assuntoId}/questoes-pratica/filtros${contextoQuestoesPraticaQuery()}`
  );
}

function montarFiltrosQuestoesPraticaHtml() {
  const disciplinaNome =
    qs("disciplina_nome") || "";

  const assuntoNome =
    qs("assunto_nome") || "";

  const filtros = [
    { chave: "TODAS", label: "Todas" },
    { chave: "DIFICIL", label: "Difíceis" },
    { chave: "MEDIA", label: "Médias" },
    { chave: "FACIL", label: "Fáceis" },
    { chave: "ERREI", label: "As que errei" },
    { chave: "REVER", label: "Que marquei para rever" }
  ];

  return `
    <div class="card questoes-pratica-identificacao-card">

      <div class="questoes-pratica-identificacao-linha">
        <strong>Disciplina:</strong>
        <span>${escapeHtml(disciplinaNome || "Disciplina")}</span>
      </div>

      <div class="questoes-pratica-identificacao-linha">
        <strong>Assunto:</strong>
        <span>${escapeHtml(assuntoNome || "Assunto")}</span>
      </div>

    </div>

    <div class="card questoes-pratica-filtros-card">

      <div class="questoes-pratica-filtros">

        ${filtros.map(f => {
          const info =
            filtrosQuestoesDisponiveis?.[f.chave];

          const habilitado =
            f.chave === "TODAS" ||
            info?.habilitado;

          const marcado =
            filtrosQuestoesPratica.includes(
              f.chave
            );

          return `
            <label
              class="
                questoes-pratica-filtro
                ${
                  habilitado
                    ? ""
                    : "questoes-pratica-filtro-indisponivel"
                }
              "
              title="${
                habilitado
                  ? ""
                  : "Ainda não há questão neste filtro"
              }"
            >
              <input
                type="checkbox"
                ${marcado ? "checked" : ""}
                ${habilitado ? "" : "disabled"}
                onclick="
                  alternarFiltroQuestoesPratica(
                    '${f.chave}',
                    ${habilitado}
                  )
                "
              >

              ${f.label}
            </label>
          `;
        }).join("")}

      </div>

    </div>
  `;
}

function alternarFiltroQuestoesPratica(filtro, habilitado) {
  if (!habilitado || carregandoQuestaoPratica || enviandoRespostaPratica) return;

  if (filtro === "TODAS") {
    filtrosQuestoesPratica = ["TODAS"];
  } else {
    filtrosQuestoesPratica = filtrosQuestoesPratica.filter(f => f !== "TODAS");

    if (filtrosQuestoesPratica.includes(filtro)) {
      filtrosQuestoesPratica = filtrosQuestoesPratica.filter(f => f !== filtro);
    } else {
      filtrosQuestoesPratica.push(filtro);
    }

    if (filtrosQuestoesPratica.length === 0) {
      filtrosQuestoesPratica = ["TODAS"];
    }
  }

  idsQuestoesSessaoPratica = null;

  carregarProximaQuestaoPratica();
}

let questoesPraticaAdmin = [];
let filtroTipoQuestaoAdmin = "TODAS";
let posicaoScrollAntesEditarQuestaoAdmin = 0;
let editandoQuestaoPraticaAdmin = false;

async function pageAdminQuestoesPratica() {
  const assuntoId = qs("assunto_id");
  const lista = document.getElementById("lista_questoes");
  const resumo = document.getElementById("resumo_questoes");

  if (!assuntoId || !lista) {
    if (lista) lista.innerHTML = "<p>Assunto não identificado.</p>";
    return;
  }

  try {
    questoesPraticaAdmin = await apiGetAuth(
      `/admin/curso-assuntos-proprios/${assuntoId}/questoes-pratica`
    );

    const total = questoesPraticaAdmin.length;

    const multipla = questoesPraticaAdmin.filter(q =>
      String(q.tipo || "").toUpperCase() === "MULTIPLA"
    ).length;

    const certoErrado = questoesPraticaAdmin.filter(q =>
      String(q.tipo || "").toUpperCase() === "CERTO_ERRADO"
    ).length;

    if (resumo) {
      resumo.innerHTML = `
        Total: ${total} |
        Múltipla: ${multipla} |
        Certo/Errado: ${certoErrado}
      `;
    }

    renderizarListaQuestoesPraticaAdmin();

  } catch (err) {
    lista.innerHTML = `
      <div class="card">
        <h2>Erro</h2>
        <pre style="white-space:pre-wrap">${escapeHtml(err.message)}</pre>
      </div>
    `;
  }
}

function filtrarQuestoesPraticaAdmin(tipo) {
  filtroTipoQuestaoAdmin = tipo;
  renderizarListaQuestoesPraticaAdmin();
}

function obterQuestoesFiltradasPraticaAdmin() {
  if (filtroTipoQuestaoAdmin === "TODAS") {
    return questoesPraticaAdmin;
  }

  return questoesPraticaAdmin.filter(q => {
    const tipo = String(q.tipo || "").toUpperCase();
    const qtdAlternativas = q.alternativas ? q.alternativas.length : 0;

    if (filtroTipoQuestaoAdmin === "CERTO_ERRADO") {
      return tipo === "CERTO_ERRADO";
    }

    if (filtroTipoQuestaoAdmin === "MULTIPLA_4") {
      return tipo === "MULTIPLA" && qtdAlternativas === 4;
    }

    if (filtroTipoQuestaoAdmin === "MULTIPLA_5") {
      return tipo === "MULTIPLA" && qtdAlternativas === 5;
    }

    return true;
  });
}

function renderizarListaQuestoesPraticaAdmin() {
  const lista = document.getElementById("lista_questoes");
  if (!lista) return;

  const questoes = obterQuestoesFiltradasPraticaAdmin();

  const contador = document.getElementById("contador_questoes_admin");
  if (contador) {
    contador.textContent = questoes ? questoes.length : 0;
  }

  if (!questoes || questoes.length === 0) {
    const aindaNaoHaQuestoes =
      !questoesPraticaAdmin ||
      questoesPraticaAdmin.length === 0;

    lista.innerHTML = `
      <div class="card">
        <p>
          ${
            aindaNaoHaQuestoes
              ? "Ainda não há questões produzidas."
              : "Não há questões neste filtro."
          }
        </p>
      </div>
    `;

    return;
  }

  lista.innerHTML = questoes.map((q, index) => {
    const tipo = String(q.tipo || "").toUpperCase();

    const alternativasHtml = tipo === "MULTIPLA"
      ? `
        <div style="margin-top:0.625rem;margin-bottom:0.875rem;">
          ${(q.alternativas || []).map(alt => `
            <div style="margin-bottom:0.375rem;">
              <strong>${escapeHtml(alt.letra)})</strong>
              ${escapeHtml(alt.texto)}
            </div>
          `).join("")}
        </div>
      `
      : "";

    const comentarioHtml = q.comentario
      ? `
        <div style="margin-top:0.75rem;margin-bottom:0.875rem;">
          <strong>Comentário:</strong>
          <div style="margin-top:0.375rem; white-space:pre-wrap; text-indent:0; margin-left:0; padding-left:0;">${escapeHtml(q.comentario || "")}</div>
        </div>
      `
      : "";

    return `
      <div class="card">
        <h2 style="
            font-size:1.05rem;
            margin-bottom:0.75rem;
        ">
            Questão ${index + 1}
        </h2>

        <div style="margin-bottom:0.75rem; white-space:pre-wrap; text-indent:0; margin-left:0; padding-left:0;">${escapeHtml(q.enunciado || "")}</div>

        ${alternativasHtml}

        ${comentarioHtml}

        <div style="
          display:flex;
          gap:1.125rem;
          flex-wrap:wrap;
        ">
          <button class="btn" onclick="editarQuestaoPraticaAdmin(${q.id})">
            Editar
          </button>

          <button class="btn" onclick="excluirQuestaoPraticaAdmin(${q.id})">
            Excluir
          </button>
        </div>
      </div>
    `;
  }).join("");
}

function novaQuestaoPraticaAdmin() {
  const box =
    document.getElementById("formulario_questao");

  const areaListagem =
    document.getElementById("areaListagemQuestoesAdmin");

  const btnListar =
    document.getElementById("btnListarQuestoesAdmin");

  if (!box) return;

  // Ao criar ou editar uma questão,
  // recolhe a lista para não deixar os conteúdos juntos.
  if (areaListagem) {
    areaListagem.style.display = "none";
  }

  if (btnListar) {
    btnListar.textContent = "Listar questões";
  }

  box.innerHTML = `
    <div class="card">

      <div style="margin-bottom:1rem;">
        <strong>Escolha o tipo</strong>
      </div>

      <label style="display:block;margin-bottom:0.5rem;">
        <input
          type="radio"
          name="tipo_questao_admin"
          value="MULTIPLA_5"
          onchange="montarFormularioQuestaoPraticaAdmin('MULTIPLA_5')"
        >
        Múltipla escolha 5
      </label>

      <label style="display:block;margin-bottom:0.5rem;">
        <input
          type="radio"
          name="tipo_questao_admin"
          value="MULTIPLA_4"
          onchange="montarFormularioQuestaoPraticaAdmin('MULTIPLA_4')"
        >
        Múltipla escolha 4
      </label>

      <label style="display:block;margin-bottom:0.5rem;">
        <input
          type="radio"
          name="tipo_questao_admin"
          value="CERTO_ERRADO"
          onchange="montarFormularioQuestaoPraticaAdmin('CERTO_ERRADO')"
        >
        Certo / Errado
      </label>

      <div
        id="campos_questao_admin"
        style="margin-top:1.125rem;"
      ></div>

    </div>
  `;
}

function montarFormularioQuestaoPraticaAdmin(tipoEscolhido) {
  const tipo = String(tipoEscolhido || "").toUpperCase();

  if (tipo === "CERTO_ERRADO") {
    montarFormularioCertoErradoAdmin();
    return;
  }

  if (tipo === "MULTIPLA_5") {
    montarFormularioMultiplaAdmin("MULTIPLA_5", 5);
    return;
  }

  if (tipo === "MULTIPLA_4") {
    montarFormularioMultiplaAdmin("MULTIPLA_4", 4);
    return;
  }
}

function montarFormularioBaseAdmin(conteudoCampos, tipo) {
  const box = document.getElementById("campos_questao_admin");
  if (!box) return;

  box.innerHTML = `
    <div class="assunto">
      <label><b>Enunciado</b></label><br>
      <textarea id="questao_admin_enunciado" rows="5" style="width:100%;padding:0.75rem;"></textarea>
    </div>

    ${conteudoCampos}

    <div class="assunto">
      <label><b>Comentário</b></label><br>
      <textarea id="questao_admin_comentario" rows="4" style="width:100%;padding:0.75rem;"></textarea>
    </div>

    <div style="display:flex;gap:2.25rem;flex-wrap:wrap;">
      <button class="btn" onclick="salvarQuestaoPraticaAdmin('${tipo}')">
        Salvar questão
      </button>

      <button class="btn" onclick="cancelarFormularioQuestaoPraticaAdmin()">
        Cancelar
      </button>
    </div>
  `;
}

function montarFormularioCertoErradoAdmin() {
  const campos = `
    <div class="assunto">
      <label><b>Gabarito</b></label><br>

      <label>
        <input type="radio" name="questao_admin_gabarito" value="C">
        CERTO
      </label>

      <label style="margin-left:1.5rem;">
        <input type="radio" name="questao_admin_gabarito" value="E">
        ERRADO
      </label>
    </div>
  `;

  montarFormularioBaseAdmin(campos, "CERTO_ERRADO");
}

function montarFormularioMultiplaAdmin(tipo, qtd) {
  const letras = ["A", "B", "C", "D", "E"].slice(0, qtd);

  const campos = `
    <div class="assunto">
      <label><b>Alternativas</b></label><br>

      ${letras.map(letra => `
        <div
          class="linha_alternativa_admin"
          style="
            margin-top:0.625rem;
            padding:0.5rem;
            border-radius:0.375rem;
            border:0.0625rem solid transparent;
          "
        >
          <label>
            <input
              type="radio"
              name="questao_admin_correta"
              value="${letra}"
              onchange="destacarAlternativaCorretaAdmin()"
            >
            <b>${letra})</b>
          </label>

          <input
            id="alternativa_${letra}"
            type="text"
            style="width:85%;padding:0.625rem;margin-left:0.5rem;"
            placeholder="Texto da alternativa ${letra}"
          >
        </div>
      `).join("")}
    </div>
  `;

  montarFormularioBaseAdmin(campos, tipo);
}

function destacarAlternativaCorretaAdmin() {
  const opcoes = document.querySelectorAll(".linha_alternativa_admin");

  opcoes.forEach(linha => {
    const radio = linha.querySelector("input[type='radio']");

    if (radio && radio.checked) {
      linha.style.background = "#dcfce7";
      linha.style.border = "0.0625rem solid #16a34a";
    } else {
      linha.style.background = "transparent";
      linha.style.border = "0.0625rem solid transparent";
    }
  });
}

function cancelarFormularioQuestaoPraticaAdmin() {
  const box = document.getElementById("formulario_questao");
  if (box) box.innerHTML = "";

  if (editandoQuestaoPraticaAdmin) {
    editandoQuestaoPraticaAdmin = false;

    setTimeout(() => {
      window.scrollTo({
        top: posicaoScrollAntesEditarQuestaoAdmin,
        behavior: "smooth"
      });
    }, 0);

    return;
  }

  novaQuestaoPraticaAdmin();
}

async function salvarQuestaoPraticaAdmin(tipoEscolhido) {
  const assuntoId = qs("assunto_id");

  const enunciado = document.getElementById("questao_admin_enunciado")?.value.trim();
  const comentario = document.getElementById("questao_admin_comentario")?.value.trim() || null;

  if (!assuntoId) {
    alert("Assunto não identificado.");
    return;
  }

  if (!enunciado) {
    alert("Informe o enunciado.");
    return;
  }

  const tipo = String(tipoEscolhido || "").toUpperCase();

  let payload = {
    curso_assunto_proprio_id: Number(assuntoId),
    tipo: tipo === "CERTO_ERRADO" ? "CERTO_ERRADO" : "MULTIPLA",
    enunciado,
    gabarito: "",
    comentario,
    ativo: true
  };

  if (tipo === "CERTO_ERRADO") {
    const gab = document.querySelector("input[name='questao_admin_gabarito']:checked")?.value;

    if (!gab) {
      alert("Marque o gabarito.");
      return;
    }

    payload.gabarito = gab;
  } else {
    const qtd = tipo === "MULTIPLA_5" ? 5 : 4;
    const letras = ["A", "B", "C", "D", "E"].slice(0, qtd);
    const correta = document.querySelector("input[name='questao_admin_correta']:checked")?.value;

    if (!correta) {
      alert("Marque a alternativa correta.");
      return;
    }

    payload.alternativas = letras.map(letra => {
      const texto = document.getElementById(`alternativa_${letra}`)?.value.trim();

      return {
        letra,
        texto,
        correta: letra === correta
      };
    });

    const algumaVazia = payload.alternativas.some(a => !a.texto);

    if (algumaVazia) {
      alert("Preencha todas as alternativas.");
      return;
    }
  }

  try {
    await apiPostAuth("/admin/questoes-pratica", payload);

    alert("Questão cadastrada com sucesso.");

    document.getElementById("formulario_questao").innerHTML = "";

    await pageAdminQuestoesPratica();

  } catch (err) {
    alert("Erro ao salvar questão: " + err.message);
  }
}

function editarQuestaoPraticaAdmin(questaoId) {
  const questao = questoesPraticaAdmin.find(q => Number(q.id) === Number(questaoId));

  if (!questao) {
    alert("Questão não encontrada.");
    return;
  }

  posicaoScrollAntesEditarQuestaoAdmin = window.scrollY;
  editandoQuestaoPraticaAdmin = true;

  const tipo = String(questao.tipo || "").toUpperCase();

  let tipoFormulario = "CERTO_ERRADO";

  if (tipo === "MULTIPLA") {
    const qtd = questao.alternativas ? questao.alternativas.length : 0;
    tipoFormulario = qtd === 5 ? "MULTIPLA_5" : "MULTIPLA_4";
  }

  novaQuestaoPraticaAdmin();

  const radioTipo = document.querySelector(
    `input[name='tipo_questao_admin'][value='${tipoFormulario}']`
  );

  if (radioTipo) {
    radioTipo.checked = true;
  }

  montarFormularioQuestaoPraticaAdmin(tipoFormulario);

  document.getElementById("questao_admin_enunciado").value = questao.enunciado || "";
  document.getElementById("questao_admin_comentario").value = questao.comentario || "";

  if (tipoFormulario === "CERTO_ERRADO") {
    const gab = String(questao.gabarito || "").toUpperCase();

    const radioGab = document.querySelector(
      `input[name='questao_admin_gabarito'][value='${gab}']`
    );

    if (radioGab) {
      radioGab.checked = true;
    }

  } else {
    (questao.alternativas || []).forEach(alt => {
      const input = document.getElementById(`alternativa_${alt.letra}`);
      if (input) {
        input.value = alt.texto || "";
      }

      if (alt.correta) {
        const radioCorreta = document.querySelector(
          `input[name='questao_admin_correta'][value='${alt.letra}']`
        );

        if (radioCorreta) {
          radioCorreta.checked = true;
        }
      }
    });

    destacarAlternativaCorretaAdmin();
  }

  const campos = document.getElementById("campos_questao_admin");

  if (campos) {
    const tipoSalvar = tipoFormulario;

    const btnSalvar = campos.querySelector("button");

    if (btnSalvar) {
      btnSalvar.textContent = "Salvar alterações";
      btnSalvar.onclick = () => salvarEdicaoQuestaoPraticaAdmin(questao.id, tipoSalvar);
    }
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

async function salvarEdicaoQuestaoPraticaAdmin(questaoId, tipoEscolhido) {
  const enunciado = document.getElementById("questao_admin_enunciado")?.value.trim();
  const comentario = document.getElementById("questao_admin_comentario")?.value.trim() || null;

  if (!enunciado) {
    alert("Informe o enunciado.");
    return;
  }

  const tipo = String(tipoEscolhido || "").toUpperCase();

  let payload = {
    tipo: tipo === "CERTO_ERRADO" ? "CERTO_ERRADO" : "MULTIPLA",
    enunciado,
    gabarito: "",
    comentario,
    ativo: true
  };

  if (tipo === "CERTO_ERRADO") {
    const gab = document.querySelector("input[name='questao_admin_gabarito']:checked")?.value;

    if (!gab) {
      alert("Marque o gabarito.");
      return;
    }

    payload.gabarito = gab;
  } else {
    const qtd = tipo === "MULTIPLA_5" ? 5 : 4;
    const letras = ["A", "B", "C", "D", "E"].slice(0, qtd);
    const correta = document.querySelector("input[name='questao_admin_correta']:checked")?.value;

    if (!correta) {
      alert("Marque a alternativa correta.");
      return;
    }

    payload.alternativas = letras.map(letra => {
      const texto = document.getElementById(`alternativa_${letra}`)?.value.trim();

      return {
        letra,
        texto,
        correta: letra === correta
      };
    });

    if (payload.alternativas.some(a => !a.texto)) {
      alert("Preencha todas as alternativas.");
      return;
    }
  }

  try {
    await apiPutAuth(`/admin/questoes-pratica/${questaoId}`, payload);

    alert("Questão atualizada com sucesso!");

    document.getElementById("formulario_questao").innerHTML = "";

    await pageAdminQuestoesPratica();

    editandoQuestaoPraticaAdmin = false;

    setTimeout(() => {
      window.scrollTo({
        top: posicaoScrollAntesEditarQuestaoAdmin,
        behavior: "smooth"
      });
    }, 0);

  } catch (err) {
    alert("Erro ao atualizar questão: " + err.message);
  }
}

async function excluirQuestaoPraticaAdmin(questaoId) {
  const confirmar = confirm("Deseja realmente excluir a questão?");

  if (!confirmar) return;

  try {
    await apiDeleteAuth(`/admin/questoes-pratica/${questaoId}`);

    alert("Questão excluída com sucesso!");

    await pageAdminQuestoesPratica();

  } catch (err) {
    alert("Erro ao excluir questão: " + err.message);
  }
}

function sairComConfirmacao() {
  if (confirm("Deseja realmente sair?")) {
    logout();
  }
}

/* ==========================================================
   Navegação para a página inicial
========================================================== */

function irParaInicio(urlInicio = "index.html") {

  localStorage.setItem(
    "pagina_antes_inicio",
    window.location.href
  );

  window.location.href = urlInicio;
}

function voltarDaPaginaInicial() {

  const urlAnterior =
    localStorage.getItem("pagina_antes_inicio");

  if (!urlAnterior) return;

  localStorage.removeItem("pagina_antes_inicio");

  window.location.href = urlAnterior;
}

function alternarListagemQuestoesAdmin() {
  const area =
    document.getElementById("areaListagemQuestoesAdmin");

  const botao =
    document.getElementById("btnListarQuestoesAdmin");

  if (!area || !botao) return;

  const estaFechada =
    getComputedStyle(area).display === "none";

  area.style.display =
    estaFechada ? "block" : "none";

  botao.textContent =
    estaFechada
      ? "Recolher questões"
      : "Listar questões";
}

async function restaurarEstadoCompraCursoInfo() {
  const estadoSalvo =
    localStorage.getItem(
      "estado_compra_curso"
    );

  if (!estadoSalvo) {
    return;
  }

  let estado;

  try {
    estado =
      JSON.parse(
        estadoSalvo
      );

  } catch {
    limparEstadoCompraCursoInfo();
    return;
  }

  if (
    !dadosCursoInfo ||
    Number(estado.curso_id) !==
      Number(dadosCursoInfo.id)
  ) {
    return;
  }

  const radioPlano =
    document.querySelector(
      `input[name="tipo_acesso"][data-tempo-id="${estado.tempo_acesso_id}"]`
    );

  if (!radioPlano) {
    limparEstadoCompraCursoInfo();
    return;
  }

  radioPlano.checked = true;

  controlarAvisoDemoCursoInfo();

  if (!estado.codigo_cupom) {
    return;
  }

  const campoCupom =
    document.getElementById(
      "codigo_cupom_desconto"
    );

  if (!campoCupom) {
    return;
  }

  campoCupom.value =
    estado.codigo_cupom;

  await aplicarCupomCursoInfo();
}

document.addEventListener(
  "DOMContentLoaded",
  () => {
    if (document.body.getAttribute("data-page") === "cursos") pageCursos();
    if (document.body.getAttribute("data-page") === "curso-info") pageCursoInfo();
    exibirNomeUsuarioLogado();
  }
);
