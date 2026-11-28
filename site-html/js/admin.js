function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

async function apiGet(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`GET ${path} -> ${res.status}`);
  return res.json();
}

async function apiPost(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const dataText = await res.text();
  let data = null;
  try { data = dataText ? JSON.parse(dataText) : null; } catch { data = dataText; }

  if (!res.ok) {
    const detail = typeof data === "string" ? data : JSON.stringify(data, null, 2);
    throw new Error(`POST ${path} -> ${res.status}\n${detail}`);
  }
  return data;
}

async function apiGetAuth(path) {
  if (!(await requireAdmin())) throw new Error("Acesso administrativo negado");
  if (!window.Sessao) await carregarSessao();
  const token = localStorage.getItem("access_token");
  if (!token) throw new Error("Sem token. Faça login novamente.");

  const res = await Sessao.fetch(`${API_BASE}${path}`, {
    headers: { "Authorization": `Bearer ${token}` }
  });

  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }

  if (!res.ok) {
    const detail = typeof data === "string" ? data : JSON.stringify(data, null, 2);
    throw new Error(`GET ${path} -> ${res.status}\n${detail}`);
  }
  return data;
}

async function apiPostAuth(path, body) {
  if (!(await requireAdmin())) throw new Error("Acesso administrativo negado");
  if (!window.Sessao) await carregarSessao();
  const token = localStorage.getItem("access_token");
  if (!token) throw new Error("Sem token. Faça login novamente.");

  const res = await Sessao.fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify(body || {})
  });

  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }

  if (!res.ok) {
    const detail = typeof data === "string" ? data : JSON.stringify(data, null, 2);
    throw new Error(`POST ${path} -> ${res.status}\n${detail}`);
  }
  return data;
}


async function apiGetAuth(path) {
  if (!(await requireAdmin())) throw new Error("Acesso administrativo negado");
  if (!window.Sessao) await carregarSessao();
  const token = localStorage.getItem("access_token");
  if (!token) throw new Error("Sem token. Faça login novamente.");

  const res = await Sessao.fetch(`${API_BASE}${path}`, {
    headers: { "Authorization": `Bearer ${token}` }
  });

  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }

  if (!res.ok) {
    const detail = typeof data === "string" ? data : JSON.stringify(data, null, 2);
    throw new Error(`GET ${path} -> ${res.status}\n${detail}`);
  }
  return data;
}

async function apiPostAuth(path, body) {
  if (!(await requireAdmin())) throw new Error("Acesso administrativo negado");
  if (!window.Sessao) await carregarSessao();
  const token = localStorage.getItem("access_token");
  if (!token) throw new Error("Sem token. Faça login novamente.");

  const res = await Sessao.fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify(body || {})
  });

  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }

  if (!res.ok) {
    const detail = typeof data === "string" ? data : JSON.stringify(data, null, 2);
    throw new Error(`POST ${path} -> ${res.status}\n${detail}`);
  }
  return data;
}


// ======= GUARDA DO ADMIN =======
async function requireAdmin() {
  return window.AdminAcesso ? AdminAcesso.exigir() : false;
}

const AdminCursos = {
  async init() {
    if (!(await requireAdmin())) return;
    await this.carregarLista();
    this.bindCriar();
  },

  bindCriar() {
    const form = document.getElementById("formCriarCurso");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nome = document.getElementById("cursoNome").value.trim();
      const ativo = document.getElementById("cursoAtivo").value === "true";
      const msg = document.getElementById("msgCriar");

      msg.innerHTML = "Salvando...";
      try {
        // Ajuste se sua rota for diferente (ex.: "/curso" ao invés de "/cursos")
        if (!form.reportValidity()) return;
        const metadados = {};
        for (const campo of ["banca", "cargo", "orgao", "escolaridade", "ano", "uf"]) {
          const valor = document.getElementById("novo-" + campo).value.trim();
          if (!valor) { msg.textContent = "Preencha todos os campos do curso."; return; }
          metadados[campo] = campo === "ano" ? Number(valor) : valor;
        }
        if (!nome) { msg.textContent = "Informe o nome do curso."; return; }
        await apiPostAuth("/cursos", { nome, ativo, ...metadados });

        msg.innerHTML = "✅ Curso criado. Recarregando...";
        // Recarregamento (padrão desejado)
        window.location.reload();

      } catch (err) {
        msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
      }
    });
  },

  async carregarLista() {
    const el = document.getElementById("listaCursos");
    try {
      // Ajuste se sua rota for diferente (ex.: "/curso" ao invés de "/cursos")
      const cursos = await apiGet("/cursos");

      if (!cursos || cursos.length === 0) {
        el.innerHTML = "<p>Nenhum curso cadastrado.</p>";
        return;
      }

      el.innerHTML = `
        <div class="list">
          ${cursos.map(c => `
            <div class="disciplina">
              <b>${esc(c.nome)}</b><br/>
              <span style="opacity:.8">id=${esc(c.id)} • ativo=${esc(c.ativo)}</span>
            </div>
          `).join("")}
        </div>
      `;

    } catch (err) {
      el.innerHTML = `
        <div class="assunto" style="border-left:0.25rem solid #6B4F3F; padding-left:0.625rem;">
          <b>Erro</b>
          <pre style="white-space:pre-wrap">${esc(err.message)}</pre>
          <p style="opacity:.85; margin-top:0.5rem;">
            Verifique se o backend está rodando e se CORS está liberado.
          </p>
        </div>
      `;
    }
  }
};

async function apiGetSafe(path) {
  const res = await fetch(`${API_BASE}${path}`);
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (!res.ok) {
    const detail = typeof data === "string" ? data : JSON.stringify(data, null, 2);
    throw new Error(`GET ${path} -> ${res.status}\n${detail}`);
  }
  return data;
}

const AdminCursoDisciplinas = {
  async init() {
    if (!(await requireAdmin())) return;
    await this.carregarCursosNoSelect();
    await this.carregarDisciplinasDisponiveis();
    this.bindAcoes();
  },

  bindAcoes() {
    document.getElementById("btnCarregar").addEventListener("click", async () => {
      await this.carregarVinculadas();
    });
  },

  async carregarCursosNoSelect() {
    const select = document.getElementById("cursoSelect");
    const msg = document.getElementById("msgCurso");
    msg.innerHTML = "Carregando cursos...";

    try {
      const cursos = await apiGetSafe("/cursos");
      if (!cursos || cursos.length === 0) {
        select.innerHTML = "";
        msg.innerHTML = "Nenhum curso cadastrado.";
        return;
      }
      select.innerHTML = cursos.map(c => `<option value="${c.id}">${esc(c.nome)} (id=${c.id})</option>`).join("");
      msg.innerHTML = "✅ Cursos carregados.";
    } catch (err) {
      msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async carregarDisciplinasDisponiveis() {
    const el = document.getElementById("listaDisciplinas");
    el.innerHTML = "Carregando...";

    try {
      // sua API já tem GET /disciplinas (você usou antes no Swagger)
      const disciplinas = await apiGetSafe("/disciplinas");

      if (!disciplinas || disciplinas.length === 0) {
        el.innerHTML = "<p>Nenhuma disciplina cadastrada.</p>";
        return;
      }

      el.innerHTML = `
        <div class="list">
          ${disciplinas.map(d => `
            <div class="disciplina">
              <b>${esc(d.nome)}</b><br/>
              <span style="opacity:.8">id=${esc(d.id)} • ativo=${esc(d.ativo)}</span><br/>
              <button class="btn" style="margin-top:0.625rem" onclick="AdminCursoDisciplinas.vincular(${d.id})">
                Vincular ao curso selecionado
              </button>
            </div>
          `).join("")}
        </div>
      `;
    } catch (err) {
      el.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async carregarVinculadas() {
    const cursoId = document.getElementById("cursoSelect").value;
    const el = document.getElementById("listaVinculadas");
    const msg = document.getElementById("msgVinculo");

    el.innerHTML = "Carregando...";
    msg.innerHTML = "";

    try {
      const vinculadas = await apiGetSafe(`/cursos/${cursoId}/disciplinas`);

      if (!vinculadas || vinculadas.length === 0) {
        el.innerHTML = "<p>Nenhuma disciplina vinculada a este curso ainda.</p>";
        return;
      }

      el.innerHTML = `
        <div class="list">
          ${vinculadas.map(d => `
            <div class="disciplina">
              <b>${esc(d.nome)}</b><br/>
              <span style="opacity:.8">id=${esc(d.id)} • ativo=${esc(d.ativo)}</span>
            </div>
          `).join("")}
        </div>
      `;
    } catch (err) {
      el.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async vincular(disciplinaId) {
    const cursoId = document.getElementById("cursoSelect").value;
    const msg = document.getElementById("msgVinculo");
    msg.innerHTML = "Vinculando...";

    try {
      // Você já tem essa rota no backend (foi usada antes): POST /cursos/{curso_id}/disciplinas/{disciplina_id}
      await apiPostAuth(`/cursos/${cursoId}/disciplinas/${disciplinaId}`, {});

      msg.innerHTML = "✅ Vinculado! Recarregando lista do curso...";
      await this.carregarVinculadas();

    } catch (err) {
      msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  }
};

const AdminAssuntos = {
  async init() {
    if (!(await requireAdmin())) return; 
    await this.carregarDisciplinasNoSelect();
    this.bindAcoes();
  },

  bindAcoes() {
    document.getElementById("btnCarregarAssuntos").addEventListener("click", async () => {
      await this.carregarAssuntosDaDisciplina();
    });

    document.getElementById("formCriarAssunto").addEventListener("submit", async (e) => {
      e.preventDefault();
      await this.criarAssunto();
    });
  },

  async carregarDisciplinasNoSelect() {
    const select = document.getElementById("disciplinaSelect");
    const msg = document.getElementById("msgDisciplina");
    msg.innerHTML = "Carregando disciplinas...";

    try {
      // ✅ com token (admin)
      const disciplinas = await apiGetAuth("/disciplinas");

      if (!disciplinas || disciplinas.length === 0) {
        select.innerHTML = "";
        msg.innerHTML = "Nenhuma disciplina cadastrada.";
        return;
      }
      select.innerHTML = disciplinas
        .map(d => `<option value="${d.id}">${esc(d.nome)} (id=${d.id})</option>`)
        .join("");
      msg.innerHTML = "✅ Disciplinas carregadas.";
    } catch (err) {
      msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async carregarAssuntosDaDisciplina() {
    const disciplinaId = document.getElementById("disciplinaSelect").value;
    const el = document.getElementById("listaAssuntos");
    el.innerHTML = "Carregando...";

    try {
      // ✅ endpoint correto + com token
      const assuntos = await apiGetAuth(`/disciplinas/${disciplinaId}/assuntos`);

      if (!assuntos || assuntos.length === 0) {
        el.innerHTML = "<p>Nenhum assunto cadastrado para esta disciplina.</p>";
        return;
      }

      el.innerHTML = `
        <div class="list">
          ${assuntos.map(a => `
            <div class="disciplina">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;">
                <div>
                  <b>${esc(a.nome)}</b><br/>
                  <span style="opacity:.8">id=${esc(a.id)} • ativo=${esc(a.ativo)}</span>
                  ${a.descricao ? `<div style="margin-top:0.5rem; opacity:.85">${esc(a.descricao)}</div>` : ""}
                </div>

                <a class="btn"
                  href="admin-questoes-pratica.html?assunto_id=${encodeURIComponent(a.id)}&assunto_nome=${encodeURIComponent(a.nome)}">
                  Questões
                </a>
              </div>
            </div>
          `).join("")}
        </div>
      `;
    } catch (err) {
      el.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async criarAssunto() {
    const disciplinaId = Number(document.getElementById("disciplinaSelect").value);
    const nome = document.getElementById("assuntoNome").value.trim();
    const descricao = document.getElementById("assuntoDescricao").value.trim() || null;
    const ativo = document.getElementById("assuntoAtivo").value === "true";
    const msg = document.getElementById("msgCriarAssunto");

    if (!disciplinaId) {
      msg.innerHTML = "Selecione uma disciplina.";
      return;
    }
    if (!nome) {
      msg.innerHTML = "Informe o nome do assunto.";
      return;
    }

    msg.innerHTML = "Salvando...";

    try {
      // ✅ com token
      await apiPostAuth("/assuntos", {
        disciplina_id: disciplinaId,
        nome,
        descricao,
        ativo
      });

      msg.innerHTML = "✅ Assunto criado. Atualizando lista...";
      await this.carregarAssuntosDaDisciplina();

      // limpa campos
      document.getElementById("assuntoNome").value = "";
      document.getElementById("assuntoDescricao").value = "";

    } catch (err) {
      msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  }
};

const AdminAulaConteudo = {
  pastaTeoriaId: null,
  aulaId: null,
  bateriaId: null,

  async init() {
    if (!(await requireAdmin())) return;
    this.bindUI();
    await this.carregarDisciplinas();
  },

  bindUI() {
    document.getElementById("disciplinaSelect")?.addEventListener("change", async () => {
      await this.carregarAssuntos();
    });

    document.getElementById("assuntoSelect")?.addEventListener("change", async () => {
      await this.carregarAulasDaTeoria();
    });

    document.getElementById("btnCarregarTudo")?.addEventListener("click", async () => {
      await this.carregarTudo();
    });

    document.getElementById("materialTipo")?.addEventListener("change", () => {
      const t = document.getElementById("materialTipo")?.value;
      const boxTexto = document.getElementById("materialBoxTexto");
      const boxPdf = document.getElementById("materialBoxPdf");
      if (boxTexto) boxTexto.style.display = (t === "TEXTO") ? "block" : "none";
      if (boxPdf) boxPdf.style.display = (t === "PDF") ? "block" : "none";
    });

    const campoTexto = document.getElementById("materialConteudo");
    campoTexto?.addEventListener("focus", async () => {
      if (document.getElementById("materialTipo")?.value !== "TEXTO") return;
      const aviso = document.getElementById("avisoEditorMaterial");
      const botaoSalvar = document.querySelector("#formMaterial button[type='submit']");
      if (botaoSalvar) botaoSalvar.disabled = true;
      try {
        await TeoriaEditor.iniciar(campoTexto, campoTexto.value);
        if (aviso) aviso.textContent = "Editor visual ativo.";
      } catch (erro) {
        if (aviso) aviso.textContent = `${erro.message} O texto simples continua disponível.`;
      } finally {
        if (botaoSalvar) botaoSalvar.disabled = false;
      }
    }, { once: true });

    document.getElementById("formVideo")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await this.salvarVideoPadrao();
    });

    document.getElementById("formMaterial")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await this.salvarMaterialPadrao();
    });

    document.getElementById("formBateria")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await this.salvarBateriaPadrao();
    });

    document.getElementById("btnGerar10Questoes")?.addEventListener("click", async () => {
      await this.gerar10Questoes();
    });

    document.getElementById("btnVerQuestoes")?.addEventListener("click", async () => {
      await this.verQuestoes();
    });
  },

  async carregarDisciplinas() {
    const msg = document.getElementById("msgSelecao");
    if (msg) msg.innerHTML = "Carregando disciplinas...";

    try {
      const disciplinas = await apiGetSafe("/disciplinas");

      const sel = document.getElementById("disciplinaSelect");
      if (!disciplinas || disciplinas.length === 0) {
        if (sel) sel.innerHTML = "";
        if (msg) msg.innerHTML = "Nenhuma disciplina cadastrada.";
        return;
      }

      if (sel) {
        sel.innerHTML = disciplinas
          .map(d => `<option value="${d.id}">${esc(d.nome)} (id=${d.id})</option>`)
          .join("");
      }

      if (msg) msg.innerHTML = "✅ Disciplinas carregadas.";
      await this.carregarAssuntos();
    } catch (err) {
      if (msg) msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async carregarAssuntos() {
    this.pastaTeoriaId = null;
    this.aulaId = null;
    this.bateriaId = null;

    // limpa selects/boxes
    document.getElementById("aulaSelect") && (document.getElementById("aulaSelect").innerHTML = "");
    document.getElementById("videosBox") && (document.getElementById("videosBox").innerHTML = "Clique em “Carregar conteúdo”.");
    document.getElementById("materiaisBox") && (document.getElementById("materiaisBox").innerHTML = "Clique em “Carregar conteúdo”.");
    document.getElementById("bateriasBox") && (document.getElementById("bateriasBox").innerHTML = "Clique em “Carregar conteúdo”.");
    document.getElementById("questoesBox") && (document.getElementById("questoesBox").innerHTML = "");

    const disciplinaId = document.getElementById("disciplinaSelect")?.value;
    const msg = document.getElementById("msgSelecao");
    if (msg) msg.innerHTML = "Carregando assuntos...";

    try {
      const assuntos = await apiGetSafe(`/disciplinas/${disciplinaId}/assuntos`);

      const selAss = document.getElementById("assuntoSelect");
      if (!assuntos || assuntos.length === 0) {
        if (selAss) selAss.innerHTML = "";
        if (msg) msg.innerHTML = "Nenhum assunto cadastrado para esta disciplina.";
        return;
      }

      if (selAss) {
        selAss.innerHTML = assuntos
          .map(a => `<option value="${a.id}">${esc(a.nome)} (id=${a.id})</option>`)
          .join("");
      }

      if (msg) msg.innerHTML = "✅ Assuntos carregados.";
      await this.carregarAulasDaTeoria();
    } catch (err) {
      if (msg) msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  // ✅ AGORA: robusto para achar TEORIA
  async carregarAulasDaTeoria() {
    const msg = document.getElementById("msgSelecao");
    const assuntoId = document.getElementById("assuntoSelect")?.value;

    this.pastaTeoriaId = null;
    this.aulaId = null;
    this.bateriaId = null;

    if (msg) msg.innerHTML = "Buscando pasta TEORIA e aulas...";

    try {
      const pastas = await apiGetSafe(`/assuntos/${assuntoId}/pastas`);

      const teoria = (pastas || []).find(p =>
        String(p?.tipo || "").toUpperCase() === "TEORIA" ||
        String(p?.nome || p?.titulo || "").toLowerCase().includes("teoria")
      );

      const selAula = document.getElementById("aulaSelect");

      if (!teoria) {
        if (msg) msg.innerHTML = "❌ Não encontrei a pasta TEORIA (ex.: 'Teoria e Questões') para este assunto.";
        if (selAula) selAula.innerHTML = "";
        return;
      }

      this.pastaTeoriaId = teoria.id;

      const aulas = await apiGetSafe(`/pastas/${this.pastaTeoriaId}/aulas`);

      if (selAula) {
        selAula.innerHTML = (aulas && aulas.length > 0)
          ? aulas.map(a => `<option value="${a.id}">${esc(a.titulo || a.nome || "Sem título")} (aula_id=${a.id})</option>`).join("")
          : "";
      }

      if (msg) msg.innerHTML = `✅ TEORIA encontrada (pasta_id=${esc(this.pastaTeoriaId)}). Aulas carregadas.`;

    } catch (err) {
      if (msg) msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async carregarTudo() {
    const msg = document.getElementById("msgSelecao");
    this.aulaId = Number(document.getElementById("aulaSelect")?.value || 0);

    if (!this.aulaId) {
      if (msg) msg.innerHTML = "Selecione uma aula primeiro.";
      return;
    }

    if (msg) msg.innerHTML = `Carregando conteúdo da aula_id=${esc(this.aulaId)}...`;
    await this.carregarVideos();
    await this.carregarMateriais();
    await this.carregarBaterias();
    if (msg) msg.innerHTML = `✅ Conteúdo carregado para aula_id=${esc(this.aulaId)}.`;
  },

  async carregarVideos() {
    const box = document.getElementById("videosBox");
    if (box) box.innerHTML = "Carregando...";

    try {
      const videos = await apiGetSafe(`/aulas/${this.aulaId}/videos`);
      if (!videos || videos.length === 0) {
        if (box) box.innerHTML = "<p>Nenhum vídeo cadastrado.</p>";
        return;
      }

      const v = videos[0];
      if (box) {
        box.innerHTML = `
          <div class="disciplina">
            <b>${esc(v.titulo || "Vídeo")}</b><br/>
            <span style="opacity:.8">video_id=${esc(v.id)} • ordem=${esc(v.ordem)} • ativo=${esc(v.ativo)}</span>
            <div style="margin-top:0.5rem;"><a href="${esc(v.url)}" target="_blank">${esc(v.url)}</a></div>
          </div>
        `;
      }
    } catch (err) {
      if (box) box.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async salvarVideoPadrao() {
    const msg = document.getElementById("msgVideo");
    if (!this.aulaId) {
      if (msg) msg.innerHTML = "Selecione uma aula e clique em Carregar conteúdo.";
      return;
    }

    const url = (document.getElementById("videoUrl")?.value || "").trim();
    if (!url) {
      if (msg) msg.innerHTML = "Informe a URL do vídeo.";
      return;
    }

    if (msg) msg.innerHTML = "Salvando...";

    try {
      // ✅ não depende de videoTitulo (não existe no seu HTML)
      const titulo = "Vídeo da aula";
      await apiPost("/videos", { aula_id: this.aulaId, titulo, url, ordem: 1, ativo: true });

      if (msg) msg.innerHTML = "✅ Vídeo salvo (ordem 1).";
      await this.carregarVideos();
    } catch (err) {
      if (msg) msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async carregarMateriais() {
    const box = document.getElementById("materiaisBox");
    if (box) box.innerHTML = "Carregando...";

    try {
      const mats = await apiGetSafe(`/aulas/${this.aulaId}/materiais`);
      if (!mats || mats.length === 0) {
        if (box) box.innerHTML = "<p>Nenhum material cadastrado.</p>";
        return;
      }

      const m = mats[0];
      if (box) {
        box.innerHTML = `
          <div class="disciplina">
            <b>${esc(m.titulo || "Material")} • ${esc(m.tipo)}</b><br/>
            <span style="opacity:.8">material_id=${esc(m.id)} • ativo=${esc(m.ativo)}</span>
            ${m.url ? `<div style="margin-top:0.5rem;"><a href="${esc(m.url)}" target="_blank">${esc(m.url)}</a></div>` : ""}
          </div>
        `;
      }
    } catch (err) {
      if (box) box.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async salvarMaterialPadrao() {
    const msg = document.getElementById("msgMaterial");
    if (!this.aulaId) {
      if (msg) msg.innerHTML = "Selecione uma aula e clique em Carregar conteúdo.";
      return;
    }

    const tipo = document.getElementById("materialTipo")?.value;
    const titulo = (document.getElementById("materialTitulo")?.value || "").trim() || "Material da aula";
    const campoConteudo = document.getElementById("materialConteudo");
    if (!TeoriaEditor.pronto(campoConteudo)) { if (msg) msg.textContent = "Aguarde a importação das imagens."; return; }
    const { conteudo, conteudo_formato } = TeoriaEditor.conteudo(campoConteudo);
    const url = (document.getElementById("materialUrl")?.value || "").trim();

    if (msg) msg.innerHTML = "Salvando...";

    try {
      if (tipo === "TEXTO") {
        if (!conteudo.trim()) throw new Error("Para material TEXTO, informe o conteúdo.");
        await apiPostAuth("/materiais", { aula_id: this.aulaId, tipo: "TEXTO", titulo, conteudo, conteudo_formato, ativo: true });
      } else {
        if (!url) throw new Error("Para material PDF, informe a URL do PDF.");
        await apiPost("/materiais", { aula_id: this.aulaId, tipo: "PDF", titulo, url, ativo: true });
      }

      if (msg) msg.innerHTML = "✅ Material salvo.";
      await this.carregarMateriais();
    } catch (err) {
      if (msg) msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async carregarBaterias() {
    const box = document.getElementById("bateriasBox");
    if (box) box.innerHTML = "Carregando...";
    this.bateriaId = null;

    try {
      const bats = await apiGetSafe(`/aulas/${this.aulaId}/baterias`);
      if (!bats || bats.length === 0) {
        if (box) box.innerHTML = "<p>Nenhuma sprint (bateria) cadastrada.</p>";
        return;
      }

      const b = bats[0];
      this.bateriaId = b.id;

      if (box) {
        box.innerHTML = `
          <div class="disciplina">
            <b>${esc(b.titulo)}</b><br/>
            <span style="opacity:.8">bateria_id=${esc(b.id)} • ordem=${esc(b.ordem)} • ativo=${esc(b.ativo)}</span>
          </div>
        `;
      }
    } catch (err) {
      if (box) box.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async salvarBateriaPadrao() {
    const msg = document.getElementById("msgBateria");
    if (!this.aulaId) {
      if (msg) msg.innerHTML = "Selecione uma aula e clique em Carregar conteúdo.";
      return;
    }

    const titulo = (document.getElementById("bateriaNome")?.value || "").trim() || "Sprint 1 — Fixação";
    if (msg) msg.innerHTML = "Salvando...";

    try {
      const r = await apiPost("/baterias", { aula_id: this.aulaId, titulo, ordem: 1, ativo: true });
      if (r && r.id) this.bateriaId = r.id;
      await this.carregarBaterias();
      if (msg) msg.innerHTML = "✅ Sprint salva (ordem 1).";
    } catch (err) {
      if (msg) msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async gerar10Questoes() {
    const msg = document.getElementById("msgGerar10");
    if (!this.bateriaId) {
      if (msg) msg.innerHTML = "Crie/Carregue uma sprint primeiro.";
      return;
    }

    if (msg) msg.innerHTML = "Gerando...";
    try {
      await apiPost(`/baterias/${this.bateriaId}/gerar-10-questoes`, { tipo: "MULTIPLA" });
      if (msg) msg.innerHTML = "✅ 10 questões geradas.";
    } catch (err) {
      if (msg) msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async verQuestoes() {
    const box = document.getElementById("questoesBox");
    if (!this.bateriaId) {
      if (box) box.innerHTML = "Crie/Carregue uma sprint primeiro.";
      return;
    }

    if (box) box.innerHTML = "Carregando...";
    try {
      const qs = await apiGetSafe(`/baterias/${this.bateriaId}/questoes`);
      if (!qs || qs.length === 0) {
        if (box) box.innerHTML = "<p>Nenhuma questão cadastrada para esta sprint.</p>";
        return;
      }

      if (box) {
        box.innerHTML = `
          <div class="list">
            ${qs.map((q, i) => `
              <div class="disciplina">
                <b>Q${i + 1}</b> — ${QuestaoConteudo.renderizar(q.enunciado || q.pergunta || "Questão", q.enunciado_formato, this.bateriaId, true)}<br/>
                <span style="opacity:.8">questao_id=${esc(q.id)} • tipo=${esc(q.tipo)}</span>
              </div>
            `).join("")}
          </div>
        `;
      }
    } catch (err) {
      if (box) box.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  }
};

// ===============================
// ADMIN • PAGAMENTOS
// ===============================
const AdminPagamentos = {
  async init() {
    if (!(await requireAdmin())) return;

    const btnBuscar = document.getElementById("btnBuscar");
    const btnRevalidar = document.getElementById("btnRevalidar");

    if (btnBuscar) btnBuscar.addEventListener("click", () => this.buscar());
    if (btnRevalidar) btnRevalidar.addEventListener("click", () => this.revalidar());

    const msg = document.getElementById("msgBusca");
    if (msg) msg.innerHTML = "✅ Admin validado. Use a busca.";
  },

  async buscar() {
    const q = (document.getElementById("q")?.value || "").trim();
    const msg = document.getElementById("msgBusca");
    const box = document.getElementById("listaPagamentos");

    msg.innerHTML = "Buscando...";
    box.innerHTML = "";

    try {
      const data = await apiGetAuth(`/admin/pagamentos?q=${encodeURIComponent(q)}`);

      if (!data || data.length === 0) {
        msg.innerHTML = "Nenhuma compra encontrada.";
        box.innerHTML = "<p>Nenhum resultado.</p>";
        return;
      }

      msg.innerHTML = `✅ ${data.length} compra(s) encontrada(s).`;

      box.innerHTML = `
        <div class="list">
          ${data.map(p => `
            <div class="disciplina">
              <b>${esc(p.usuario_email)}</b><br/>
              <span style="opacity:.85">
                status=${esc(p.status)} • curso=${esc(p.curso_nome)}<br/>
                mp_payment_id=${esc(p.mp_payment_id || "-")}
              </span>
              <div style="margin-top:0.5rem;">
                <button class="btn"
                  onclick="document.getElementById('mp_payment_id').value='${esc(p.mp_payment_id || "")}'">
                  Revalidar
                </button>
              </div>
            </div>
          `).join("")}
        </div>
      `;

    } catch (err) {
      msg.innerHTML = `<pre style="white-space:pre-wrap">${esc(err.message)}</pre>`;
    }
  },

  async revalidar() {
    const mp_payment_id = document.getElementById("mp_payment_id").value.trim();
    const msg = document.getElementById("msgRevalidar");

    msg.innerHTML = "Revalidando...";

    try {
      const r = await apiPostAuth("/admin/pagamentos/revalidar", { mp_payment_id });

      msg.innerHTML = `
        <div class="disciplina">
          Status: <b>${esc(r.status)}</b><br/>
          Liberou acesso: <b>${esc(r.liberou_acesso)}</b>
        </div>
      `;
    } catch (err) {
      msg.innerHTML = `<pre style="white-space:pre-wrap">${esc(err.message)}</pre>`;
    }
  }
};

console.log("[admin.js] carregou OK");

window.requireAdmin = requireAdmin;
window.AdminPagamentos = AdminPagamentos;

// ===============================
// ADMIN • ALUNOS
// ===============================

const AdminAlunos = {
  async init() {
    if (!(await requireAdmin())) return;

    const form =
      document.getElementById(
        "formCriarAluno"
      );

    const btnBuscar =
      document.getElementById(
        "btnBuscarAlunos"
      );

    if (form) {
      form.addEventListener(
        "submit",
        async (e) => {
          e.preventDefault();

          await this.criar();
        }
      );
    }

    if (btnBuscar) {
      btnBuscar.addEventListener(
        "click",
        async () => {
          await this.buscar();
        }
      );
    }

    const formConcessao =
      document.getElementById("formConcederAcesso");

    if (formConcessao) {
      const armazenamento = 'resumao_operacao_acesso_admin';
      function lerPendentes() {
        const ler = store => {
          try { const valor = JSON.parse(store.getItem(armazenamento) || '{}'); return valor && typeof valor === 'object' ? valor : {}; }
          catch (_) { return {}; }
        };
        return {duraveis: ler(localStorage), antigos: ler(sessionStorage)};
      }
      function assinaturaAtual() {
        const usuario_id = Number(document.getElementById('concessaoAlunoId').value);
        const curso_id = Number(document.getElementById('concessaoCurso').value);
        const data = document.getElementById('concessaoDataFim').value;
        const termino = new Date(`${data}T23:59:59`);
        if (!usuario_id || !curso_id || !data || Number.isNaN(termino.getTime())) return null;
        return JSON.stringify({usuario_id, curso_id, ativo: true, data_fim: termino.toISOString()});
      }
      const consultar = document.getElementById('consultarContratacoesAdmin');
      document.getElementById('concessaoCurso')?.addEventListener?.('change', () => {
        const saida = document.getElementById('situacaoContratacoesAdmin');
        if (saida) saida.textContent = '';
      });
      if (consultar) consultar.addEventListener('click', async () => {
        const aluno = Number(document.getElementById('concessaoAlunoId').value);
        const curso = Number(document.getElementById('concessaoCurso').value);
        const saida = document.getElementById('situacaoContratacoesAdmin');
        if (!aluno || !curso) { saida.textContent = 'Selecione aluno e curso.'; return; }
        consultar.disabled = true; saida.textContent = 'Consultando...';
        try {
          const contratos = await apiGetAuth(`/admin/alunos/${aluno}/contratacoes-admin?curso_id=${curso}`);
          if (Number(document.getElementById('concessaoAlunoId').value) !== aluno || Number(document.getElementById('concessaoCurso').value) !== curso) {
            saida.textContent = 'Seleção alterada. Consulte novamente.'; return;
          }
          saida.textContent = `Aluno ${aluno}, curso ${curso}:\n` + (contratos.length ? contratos.map(c =>
            `Contrato ${c.id}: ${c.vigente ? 'vigente' : 'não vigente'}; início ${c.data_inicio || '-'}; término ${c.data_fim || 'sem prazo'} (UTC).`).join('\n')
            : 'Nenhuma contratação administrativa encontrada.');
          saida.style.whiteSpace = 'pre-wrap';
        } catch (erro) { saida.textContent = `Não foi possível consultar as contratações: ${erro.message}`; }
        finally { consultar.disabled = false; }
      });
      const novaOperacao = document.getElementById('novaOperacaoAdmin');
      if (novaOperacao) novaOperacao.addEventListener('click', () => {
        const assinatura = assinaturaAtual();
        const saida = document.getElementById('situacaoContratacoesAdmin');
        if (!assinatura) { saida.textContent = 'Selecione aluno, curso e data.'; return; }
        if (!confirm('Confira as contratações antes de continuar. Uma nova solicitação pode criar outro acesso. Deseja continuar?')) return;
        const {duraveis, antigos} = lerPendentes();
        delete duraveis[assinatura]; delete antigos[assinatura];
        localStorage.setItem(armazenamento, JSON.stringify(duraveis));
        sessionStorage.setItem(armazenamento, JSON.stringify(antigos));
        saida.textContent = 'Nova solicitação preparada. Confira os dados e confirme a concessão.';
      });
      formConcessao.addEventListener("submit", async (e) => {
        e.preventDefault();

        const botao = formConcessao.querySelector(
          'button[type="submit"]'
        );

        if (botao.disabled) return;

        const usuarioId = Number(
          document.getElementById("concessaoAlunoId").value
        );

        const cursoId = Number(
          document.getElementById("concessaoCurso").value
        );

        const dataFim = document.getElementById(
          "concessaoDataFim"
        ).value;

        const msg = document.getElementById(
          "msgConcederAcesso"
        );

        if (!usuarioId || !cursoId || !dataFim) {
          msg.textContent = "Preencha todos os campos.";
          return;
        }

        // A data escolhida vale até o fim do dia, no horário local.
        const termino = new Date(`${dataFim}T23:59:59`);

        if (
          Number.isNaN(termino.getTime()) ||
          termino <= new Date()
        ) {
          msg.textContent = "Informe uma data de término futura.";
          return;
        }

        botao.disabled = true;
        msg.textContent = "Registrando concessão...";

        try {
          const dados = {
            usuario_id: usuarioId,
            curso_id: cursoId,
            ativo: true,
            data_fim: termino.toISOString()
          };
          const assinatura = JSON.stringify(dados);
          const {duraveis, antigos} = lerPendentes();
          if (duraveis[assinatura] && antigos[assinatura] && duraveis[assinatura] !== antigos[assinatura]) {
            throw Error('Há solicitações pendentes diferentes. Consulte as contratações antes de iniciar outra.');
          }
          const chave = duraveis[assinatura] || antigos[assinatura] || crypto.randomUUID();
          duraveis[assinatura] = chave;
          localStorage.setItem(armazenamento, JSON.stringify(duraveis));
          await apiPostAuth("/admin/acessos", {...dados, chave_idempotencia: chave});
          delete antigos[assinatura];
          sessionStorage.setItem(armazenamento, JSON.stringify(antigos));

          msg.textContent = "Acesso concedido com sucesso! Para outra solicitação com os mesmos dados, consulte as contratações e inicie uma nova solicitação.";
          msg.style.color = "#16803c";
          const situacao = document.getElementById('situacaoContratacoesAdmin');
          if (situacao) situacao.textContent = 'A situação pode ter mudado. Consulte novamente.';

          // Limpa apenas o curso e a data.
          // Mantém o aluno selecionado.
          document.getElementById("concessaoCurso").value = "";
          document.getElementById("concessaoDataFim").value = "";
        } catch (erro) {
          msg.style.color = "#b42318";
          msg.textContent =
            `Não foi possível confirmar a concessão: ${erro.message}. Consulte as contratações antes de iniciar outra solicitação.`;
        } finally {
          botao.disabled = false;
        }
      });
    }
  },

  async criar() {
    const nome =
      (
        document.getElementById(
          "alunoNome"
        )?.value || ""
      ).trim();

    const cpf =
      (
        document.getElementById(
          "novoUsuarioCpf"
        )?.value || ""
      ).trim();

    const data_nascimento =
      (
        document.getElementById(
          "novoUsuarioDataNascimento"
        )?.value || ""
      ).trim();

    const email =
      (
        document.getElementById(
          "alunoEmail"
        )?.value || ""
      ).trim();

    const telefone =
      (
        document.getElementById(
          "novoUsuarioTelefone"
        )?.value || ""
      ).trim();

    const senha =
      (
        document.getElementById(
          "alunoSenha"
        )?.value || ""
      ).trim();

    const confirmarSenha =
      (
        document.getElementById(
          "novoUsuarioConfirmarSenha"
        )?.value || ""
      ).trim();

    const is_admin = false;

    const msg =
      document.getElementById(
        "msgCriarAluno"
      );

    if (
      !nome ||
      !cpf ||
      !data_nascimento ||
      !email ||
      !telefone ||
      !senha ||
      !confirmarSenha
    ) {
      if (msg) {
        msg.innerHTML =
          "Preencha todas as informações para criar o usuário.";
      }

      return;
    }

    if (senha !== confirmarSenha) {
      if (msg) {
        msg.innerHTML =
          "A senha e a confirmação da senha não coincidem.";
      }

      return;
    }

    if (msg) {
      msg.innerHTML =
        "Criando usuário...";
    }

    try {
      const r =
        await apiPostAuth(
          "/admin/alunos",
          {
            nome,
            cpf,
            data_nascimento,
            email,
            telefone,
            senha,
            is_admin
          }
        );

      if (msg) {
        msg.innerHTML = `
          <div class="disciplina">
            ${
              is_admin
                ? "✅ Usuário admin criado com sucesso!"
                : "✅ Usuário aluno criado com sucesso!"
            }
          </div>
        `;
      }

      const elNome =
        document.getElementById(
          "alunoNome"
        );

      const elCpf =
        document.getElementById(
          "novoUsuarioCpf"
        );

      const elDataNascimento =
        document.getElementById(
          "novoUsuarioDataNascimento"
        );

      const elEmail =
        document.getElementById(
          "alunoEmail"
        );

      const elTelefone =
        document.getElementById(
          "novoUsuarioTelefone"
        );

      const elSenha =
        document.getElementById(
          "alunoSenha"
        );

      const elConfirmarSenha =
        document.getElementById(
          "novoUsuarioConfirmarSenha"
        );

      const elIsAdmin =
        document.getElementById(
          "alunoIsAdmin"
        );

      if (elNome) {
        elNome.value = "";
      }

      if (elCpf) {
        elCpf.value = "";
      }

      if (elDataNascimento) {
        elDataNascimento.value = "";
      }

      if (elEmail) {
        elEmail.value = "";
      }

      if (elTelefone) {
        elTelefone.value = "";
      }

      if (elSenha) {
        elSenha.value = "";
      }

      if (elConfirmarSenha) {
        elConfirmarSenha.value = "";
      }

      if (elIsAdmin) {
        elIsAdmin.checked = false;
      }

    } catch (err) {
      let mensagemErro =
        String(
          err?.message ||
          "Não foi possível criar o usuário."
        );

      try {
        const erroJson =
          JSON.parse(mensagemErro);

        if (erroJson?.detail) {
          mensagemErro =
            erroJson.detail;
        }
      } catch {
        // Mantém a mensagem original.
      }

      if (msg) {
        if (
          mensagemErro.includes(
            "Já existe usuário com esse email"
          )
        ) {
          msg.innerHTML = `
            <div class="disciplina">
              Já existe usuário cadastrado com esse e-mail.
            </div>
          `;

        } else if (
          mensagemErro.includes(
            "Já existe usuário com esse CPF"
          )
        ) {
          msg.innerHTML = `
            <div class="disciplina">
              Já existe usuário cadastrado com esse CPF.
            </div>
          `;

        } else {
          msg.innerHTML = `
            <div class="disciplina">
              ${esc(mensagemErro)}
            </div>
          `;
        }
      }
    }
  },

  async buscar() {
    const q =
      (
        document.getElementById(
          "qAluno"
        )?.value || ""
      ).trim();

    const msg =
      document.getElementById(
        "msgBuscarAlunos"
      );

    const box =
      document.getElementById(
        "listaAlunos"
      );

    if (msg) {
      msg.innerHTML =
        "Buscando...";
    }

    if (box) {
      box.innerHTML = "";
    }

    try {
      const data =
        await apiGetAuth(
          `/admin/alunos${
            q
              ? `?q=${encodeURIComponent(q)}`
              : ""
          }`
        );

      if (
        !data ||
        data.length === 0
      ) {
        if (msg) {
          msg.innerHTML =
            "Nenhum usuário encontrado.";
        }

        if (box) {
          box.innerHTML =
            "<p>Nenhum resultado.</p>";
        }

        return;
      }

      if (msg) {
        msg.innerHTML =
          `✅ ${data.length} usuário(s) encontrado(s).`;
      }

      if (box) {
        box.innerHTML = `
          <div class="list">
            ${data.map(
              u => `
                <div class="disciplina">
                  <b>#${esc(u.id)}</b>
                  • ${esc(u.nome)}
                  <br/>

                  <span style="opacity:.9">
                    ${esc(u.email)}
                    • ativo=${esc(u.ativo)}
                    • is_admin=${esc(u.is_admin)}
                  </span>

                  <br/>

                  <button
                    type="button"
                    class="btn"
                    data-conceder-acesso="${Number(u.id)}"
                    style="margin-top:0.75rem;"
                  >
                    Conceder acesso
                  </button>
                </div>
              `
            ).join("")}
          </div>
        `;

        box.querySelectorAll("[data-conceder-acesso]").forEach(botao => {
        botao.addEventListener("click", async () => {
          const alunoId = Number(botao.dataset.concederAcesso);
          const aluno = data.find(u => Number(u.id) === alunoId);

          if (!aluno) return;

          document.getElementById("concessaoAlunoId").value = aluno.id;
          const situacao = document.getElementById('situacaoContratacoesAdmin');
          if (situacao) situacao.textContent = '';
          document.getElementById("concessaoAlunoNome").textContent =
            `${aluno.nome} — CPF: ${aluno.cpf || "Não informado"} — ${aluno.email}`;

          const card = document.getElementById("cardConcederAcesso");
          const select = document.getElementById("concessaoCurso");

          try {
            const todosCursos = await apiGetAuth("/admin/cursos");
            const cursos = (todosCursos || []).filter(c => c.ativo === true);

            select.innerHTML =
              '<option value="">Selecione um curso</option>' +
              cursos.map(c =>
                `<option value="${Number(c.id)}">${esc(c.nome)}</option>`
              ).join("");

            card.hidden = false;
            card.scrollIntoView({ behavior: "smooth", block: "start" });
          } catch (erro) {
            document.getElementById("msgBuscarAlunos").textContent =
              `Erro ao carregar cursos: ${erro.message}`;
          }
        });
      });
      }

    } catch (err) {
      if (msg) {
        msg.innerHTML = `
          <pre
            style="
              white-space:pre-wrap;
              color:#6B4F3F;
            "
          >${esc(err.message)}</pre>
        `;
      }

      if (box) {
        box.innerHTML = "";
      }
    }
  }
};

// ===============================
// ADMIN • DISCIPLINAS
// ===============================
const AdminDisciplinas = {
  async init() {
    if (!(await requireAdmin())) return;

    const form = document.getElementById("formCriarDisciplina");
    const btnBuscar = document.getElementById("btnBuscarDisciplinas");
    const btnListarTudo = document.getElementById("btnListarTudo");

    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        await this.criar();
      });
    }

    if (btnBuscar) {
      btnBuscar.addEventListener("click", async (e) => {
        e.preventDefault();
        await this.buscar();
      });
    }

    if (btnListarTudo) {
      btnListarTudo.addEventListener("click", async (e) => {
        e.preventDefault();
        document.getElementById("qDisciplina").value = "";
        await this.buscar();
      });
    }

    // opcional: listar ao abrir
    await this.buscar();
  },

  async criar() {
    const nome = (document.getElementById("disciplinaNome").value || "").trim();
    const ativo = !!document.getElementById("disciplinaAtivo").checked;
    const msg = document.getElementById("msgCriarDisciplina");

    msg.innerHTML = "Salvando disciplina...";

    try {
      if (!nome) throw new Error("Informe o nome da disciplina.");

      // ✅ Rotas SEM /admin, conforme seu Swagger
      const r = await apiPostAuth("/disciplinas", { nome, ativo });

      msg.innerHTML = `
        <div class="disciplina">
          ✅ Disciplina criada!<br/>
          id=<b>${esc(r.id)}</b> • ${esc(r.nome)} • ativo=${esc(r.ativo)}
        </div>
      `;

      document.getElementById("disciplinaNome").value = "";
      document.getElementById("disciplinaAtivo").checked = true;

      // Atualiza lista
      await this.buscar();

    } catch (err) {
      msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async buscar() {
    const q = (document.getElementById("qDisciplina").value || "").trim().toLowerCase();
    const msg = document.getElementById("msgBuscarDisciplinas");
    const box = document.getElementById("listaDisciplinas");

    msg.innerHTML = "Buscando...";
    box.innerHTML = "";

    try {
      // Swagger: GET /disciplinas (sem filtro)
      // Se quiser filtro, filtramos no front mesmo
      const data = await apiGetAuth("/disciplinas");

      const lista = (data || []).filter(d => {
        if (!q) return true;
        return String(d.nome || "").toLowerCase().includes(q);
      });

      if (lista.length === 0) {
        msg.innerHTML = "Nenhuma disciplina encontrada.";
        box.innerHTML = "<p>Nenhum resultado.</p>";
        return;
      }

      msg.innerHTML = `✅ ${lista.length} disciplina(s) encontrada(s).`;

      box.innerHTML = `
        <div class="list">
          ${lista.map(d => `
            <div class="disciplina">
              <b>#${esc(d.id)}</b> • ${esc(d.nome)}<br/>
              <span style="opacity:.9">ativo=${esc(d.ativo)}</span>
            </div>
          `).join("")}
        </div>
      `;

    } catch (err) {
      msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
      box.innerHTML = "";
    }
  }
};

// ===============================
// ADMIN • AULAS
// ===============================
const AdminAulas = {
  disciplinaId: null,
  assuntoId: null,
  pastaTeoriaId: null,

  async init() {
    if (!(await requireAdmin())) return;

    await this.carregarDisciplinas();
    this.bind();
  },

  bind() {
    const selDisc = document.getElementById("disciplinaSelect");
    const selAss = document.getElementById("assuntoSelect");

    if (selDisc) {
      selDisc.addEventListener("change", async () => {
        this.disciplinaId = Number(selDisc.value || 0) || null;
        this.assuntoId = null;
        this.pastaTeoriaId = null;

        // limpa UI
        if (selAss) selAss.innerHTML = "";
        const pastaBox = document.getElementById("pastaTeoriaBox");
        if (pastaBox) pastaBox.innerHTML = "Selecione um assunto e clique em “Carregar pastas”.";
        const lista = document.getElementById("listaAulas");
        if (lista) lista.innerHTML = "Carregue as pastas do assunto para listar as aulas.";

        await this.carregarAssuntos();
      });
    }

    const btnPastas = document.getElementById("btnCarregarPastas");
    if (btnPastas) {
      btnPastas.addEventListener("click", async () => {
        await this.carregarPastasEIdentificarTeoria();
      });
    }

    const form = document.getElementById("formCriarAula");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        await this.criarAula();
      });
    }
  },

  async carregarDisciplinas() {
    const msg = document.getElementById("msgSelecao");
    const sel = document.getElementById("disciplinaSelect");

    if (msg) msg.innerHTML = "Carregando disciplinas...";
    try {
      const disciplinas = await apiGetSafe("/disciplinas");

      if (!disciplinas || disciplinas.length === 0) {
        if (sel) sel.innerHTML = "";
        if (msg) msg.innerHTML = "Nenhuma disciplina cadastrada.";
        return;
      }

      if (sel) {
        sel.innerHTML = disciplinas
          .map(d => `<option value="${d.id}">${esc(d.nome)} (id=${d.id})</option>`)
          .join("");
      }

      this.disciplinaId = Number(sel?.value || 0) || null;
      if (msg) msg.innerHTML = "✅ Disciplinas carregadas.";

      await this.carregarAssuntos();

    } catch (err) {
      if (msg) msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async carregarAssuntos() {
    const msg = document.getElementById("msgSelecao");
    const selAss = document.getElementById("assuntoSelect");

    if (!this.disciplinaId) {
      if (msg) msg.innerHTML = "Selecione uma disciplina.";
      return;
    }

    if (msg) msg.innerHTML = "Carregando assuntos...";
    try {
      // usa a rota que você já confirmou que funciona
      const assuntos = await apiGetSafe(`/disciplinas/${this.disciplinaId}/assuntos`);

      if (!assuntos || assuntos.length === 0) {
        if (selAss) selAss.innerHTML = "";
        if (msg) msg.innerHTML = "Nenhum assunto cadastrado para esta disciplina.";
        return;
      }

      if (selAss) {
        selAss.innerHTML = assuntos
          .map(a => `<option value="${a.id}">${esc(a.nome)} (id=${a.id})</option>`)
          .join("");
      }

      this.assuntoId = Number(selAss?.value || 0) || null;
      this.pastaTeoriaId = null;

      const pastaBox = document.getElementById("pastaTeoriaBox");
      if (pastaBox) pastaBox.innerHTML = "Selecione um assunto e clique em “Carregar pastas”.";

      const lista = document.getElementById("listaAulas");
      if (lista) lista.innerHTML = "Carregue as pastas do assunto para listar as aulas.";

      if (msg) msg.innerHTML = "✅ Assuntos carregados.";

    } catch (err) {
      if (msg) msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async carregarPastasEIdentificarTeoria() {
    const msg = document.getElementById("msgSelecao");
    const selAss = document.getElementById("assuntoSelect");
    const pastaBox = document.getElementById("pastaTeoriaBox");
    const lista = document.getElementById("listaAulas");

    this.assuntoId = Number(selAss?.value || 0) || null;
    this.pastaTeoriaId = null;

    if (!this.assuntoId) {
      if (msg) msg.innerHTML = "Selecione um assunto.";
      return;
    }

    if (msg) msg.innerHTML = "Carregando pastas do assunto...";
    if (pastaBox) pastaBox.innerHTML = "Carregando...";

    try {
      const pastas = await apiGetSafe(`/assuntos/${this.assuntoId}/pastas`);

      if (!pastas || pastas.length === 0) {
        if (pastaBox) pastaBox.innerHTML = "Nenhuma pasta encontrada para este assunto.";
        if (msg) msg.innerHTML = "Nenhuma pasta encontrada.";
        return;
      }

      // acha TEORIA (robusto: aceita "teoria" dentro do nome/título)
      const teoria = pastas.find(p => String(p.nome || p.titulo || "").toLowerCase().includes("teoria"));

      if (!teoria) {
        if (pastaBox) pastaBox.innerHTML = "⚠️ Não encontrei a pasta TEORIA para este assunto.";
        if (msg) msg.innerHTML = "⚠️ Pastas carregadas, mas não existe TEORIA.";
        return;
      }

      this.pastaTeoriaId = Number(teoria.id);

      if (pastaBox) {
        const nome = teoria.nome || teoria.titulo || "TEORIA";
        pastaBox.innerHTML = `
          <div class="disciplina">
            ✅ Pasta TEORIA encontrada:<br/>
            <b>${esc(nome)}</b> • pasta_id=<b>${esc(teoria.id)}</b>
          </div>
        `;
      }

      if (msg) msg.innerHTML = "✅ Pastas carregadas.";
      if (lista) lista.innerHTML = "Carregando aulas da TEORIA...";

      await this.listarAulasTeoria();

    } catch (err) {
      if (pastaBox) pastaBox.innerHTML = "";
      if (lista) lista.innerHTML = "";
      if (msg) msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async listarAulasTeoria() {
    const el = document.getElementById("listaAulas");

    if (!this.pastaTeoriaId) {
      if (el) el.innerHTML = "Carregue as pastas e encontre a TEORIA primeiro.";
      return;
    }

    if (el) el.innerHTML = "Carregando...";

    try {
      const aulas = await apiGetSafe(`/pastas/${this.pastaTeoriaId}/aulas`);

      if (!aulas || aulas.length === 0) {
        if (el) el.innerHTML = "<p>Nenhuma aula cadastrada na TEORIA.</p>";
        return;
      }

      if (el) {
        el.innerHTML = `
          <div class="list">
            ${aulas.map(a => `
              <div class="disciplina">
                <b>${esc(a.titulo || a.nome || "Sem título")}</b><br/>
                <span style="opacity:.85">
                  id=${esc(a.id)} • ordem=${esc(a.ordem)} • ativo=${esc(a.ativo)}
                </span>
                ${a.descricao ? `<div style="margin-top:0.5rem; opacity:.85">${esc(a.descricao)}</div>` : ""}
              </div>
            `).join("")}
          </div>
        `;
      }

    } catch (err) {
      if (el) el.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  },

  async criarAula() {
    const msg = document.getElementById("msgCriarAula");

    if (!this.pastaTeoriaId) {
      if (msg) msg.innerHTML = "⚠️ Primeiro carregue as pastas do assunto (precisamos da TEORIA).";
      return;
    }

    const titulo = (document.getElementById("aulaTitulo").value || "").trim();
    const descricao = (document.getElementById("aulaDescricao").value || "").trim() || null;
    const ordem = Number(document.getElementById("aulaOrdem").value || 1) || 1;
    const ativo = document.getElementById("aulaAtivo").value === "true";

    if (!titulo) {
      if (msg) msg.innerHTML = "Informe o título da aula.";
      return;
    }

    if (msg) msg.innerHTML = "Salvando aula...";

    try {
      await apiPost("/aulas", {
        pasta_id: Number(this.pastaTeoriaId),
        titulo,
        descricao,
        ordem,
        ativo
      });

      if (msg) msg.innerHTML = "✅ Aula criada. Atualizando lista...";
      await this.listarAulasTeoria();

      // limpa
      document.getElementById("aulaTitulo").value = "";
      document.getElementById("aulaDescricao").value = "";
      document.getElementById("aulaOrdem").value = "1";
      document.getElementById("aulaAtivo").value = "true";

    } catch (err) {
      if (msg) msg.innerHTML = `<pre style="white-space:pre-wrap; color:#6B4F3F">${esc(err.message)}</pre>`;
    }
  }
};

const AdminQuestoesAluno = {
  async init() {
    if (!(await requireAdmin())) return;

    await this.carregarCursos();
    this.bind();
  },

  bind() {
    document.getElementById("cursoSelectQuestoes")
      ?.addEventListener("change", async () => {
        await this.carregarDisciplinas();
      });

    document.getElementById("disciplinaSelectQuestoes")
      ?.addEventListener("change", async () => {
        await this.carregarAssuntos();
      });

    document.getElementById("btnAbrirQuestoes")
      ?.addEventListener("click", () => {
        this.abrirQuestoes();
      });
  },

  async carregarCursos() {
    const select = document.getElementById("cursoSelectQuestoes");

    const todosCursos = await apiGetAuth("/admin/cursos");

    // Exibe somente cursos ativos
    const cursos = (todosCursos || []).filter(
      c => c.ativo === true
    );

    if (cursos.length === 0) {
      select.innerHTML = `
        <option value="">
          Nenhum curso ativo encontrado
        </option>
      `;
      return;
    }

    select.innerHTML = cursos.map(c => `
      <option value="${c.id}">
        ${esc(c.nome)}
      </option>
    `).join("");

    await this.carregarDisciplinas();
  },

  async carregarDisciplinas() {
    const cursoId = document.getElementById("cursoSelectQuestoes")?.value;
    const select = document.getElementById("disciplinaSelectQuestoes");

    if (!cursoId || !select) return;

    const disciplinas = await apiGetAuth(
      `/admin/cursos/${cursoId}/disciplinas`
    );

    select.innerHTML = disciplinas.map(d => `
      <option value="${d.id}">
        ${esc(d.nome)}
      </option>
    `).join("");

    await this.carregarAssuntos();
  },

  async carregarAssuntos() {
    const cursoId = document.getElementById("cursoSelectQuestoes")?.value;
    const disciplinaId = document.getElementById("disciplinaSelectQuestoes")?.value;
    const select = document.getElementById("assuntoSelectQuestoes");

    if (!cursoId || !disciplinaId || !select) return;

    const assuntos = await apiGetAuth(
      `/admin/cursos/${cursoId}/disciplinas/${disciplinaId}/assuntos`
    );

    select.innerHTML = assuntos.map(a => `
      <option value="${a.id}">
        ${esc(a.nome)}
      </option>
    `).join("");
  },

  abrirQuestoes() {
    const cursoSelect = document.getElementById("cursoSelectQuestoes");
    const disciplinaSelect = document.getElementById("disciplinaSelectQuestoes");
    const assuntoSelect = document.getElementById("assuntoSelectQuestoes");

    const cursoId = cursoSelect.value;
    const cursoNome = cursoSelect.options[cursoSelect.selectedIndex]?.text || "";

    const disciplinaId = disciplinaSelect.value;
    const disciplinaNome = disciplinaSelect.options[disciplinaSelect.selectedIndex]?.text || "";

    const assuntoId = assuntoSelect.value;
    const assuntoNome = assuntoSelect.options[assuntoSelect.selectedIndex]?.text || "";

    if (!cursoId || !disciplinaId || !assuntoId) {
      alert("Selecione curso, disciplina e assunto.");
      return;
    }

    window.location.href =
      `admin-questoes-pratica.html?curso_id=${encodeURIComponent(cursoId)}` +
      `&curso_nome=${encodeURIComponent(cursoNome)}` +
      `&disciplina_id=${encodeURIComponent(disciplinaId)}` +
      `&disciplina_nome=${encodeURIComponent(disciplinaNome)}` +
      `&assunto_id=${encodeURIComponent(assuntoId)}` +
      `&assunto_nome=${encodeURIComponent(assuntoNome)}`;
  }
};

window.AdminQuestoesAluno = AdminQuestoesAluno;
