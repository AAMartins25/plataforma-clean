(function () {
  function mensagemErroAula(err) {
    const mensagem = String(err.message || err);
    try {
      const dados = JSON.parse(mensagem.slice(mensagem.indexOf("{")));
      if (typeof dados.detail === "string") return dados.detail;
    } catch (_) {}
    return mensagem;
  }

  function encerrarEditorTeoria() {
    const campo = document.getElementById("textoTeoriaAula");
    if (campo) void TeoriaEditor.destruir(campo);
  }

  let contextoCurso = 0;
  const respostaAntiga = new Error("Contexto de curso encerrado");
  // Cada chamada mantém seu destino original. Uma resposta antiga interrompe
  // a continuação antes de alterar estado ou iniciar outra requisição.
  const noContexto = operacao => async (...args) => {
    const contexto = contextoCurso;
    try {
      const resultado = await operacao(...args);
      if (contexto !== contextoCurso) throw respostaAntiga;
      return resultado;
    } catch (erro) {
      if (contexto !== contextoCurso) throw respostaAntiga;
      throw erro;
    }
  };
  const apiGetAuth = noContexto(window.apiGetAuth);
  const apiPostAuth = noContexto(window.apiPostAuth);
  const apiPutAuth = noContexto(window.apiPutAuth);
  const apiDeleteAuth = noContexto(window.apiDeleteAuth);
  let cursoAtual = null;
  let disciplinasDoCurso = [];

  const formCurso = document.getElementById("formCurso");
  const cursoNome = document.getElementById("cursoNome");
  const msgCurso = document.getElementById("msgCurso");

  const boxDisciplinas = document.getElementById("boxDisciplinas");
  const disciplinaNome = document.getElementById("disciplinaNome");
  const btnAdicionarDisciplina = document.getElementById("btnAdicionarDisciplina");
  const listaDisciplinasCurso = document.getElementById("listaDisciplinasCurso");

  const boxConteudo = document.getElementById("boxConteudo");
  let disciplinaAtualId = null;
  const cursoExistenteSelect = document.getElementById("cursoExistenteSelect");
  const btnUsarCursoExistente = document.getElementById("btnUsarCursoExistente");
  const btnEditarCurso = document.getElementById("btnEditarCurso");
  const btnDuplicarCurso = document.getElementById("btnDuplicarCurso");
  const btnExcluirCurso = document.getElementById("btnExcluirCurso");
  let assuntosDaDisciplina = [];

  const areaAssuntos = document.getElementById("areaAssuntos");
  const assuntoNome = document.getElementById("assuntoNome");
  const tituloDisciplinaSelecionada = document.getElementById("tituloDisciplinaSelecionada");
  const btnAdicionarAssunto = document.getElementById("btnAdicionarAssunto");
  const listaAssuntos = document.getElementById("listaAssuntos");
  const btnPublicarCurso =
    document.getElementById("btnPublicarCurso");
  const btnRetirarCursoVenda =
    document.getElementById("btnRetirarCursoVenda");
  let aulasDoAssunto = [];
  let pastaTeoriaAtual = null;
  let bateriaAtualId = null;
  let questoesDaBateria = [];
  let questaoEditandoId = null;
  let tipoQuestaoAtual = "MULTIPLA_5";

  const areaAulas = document.getElementById("areaAulas");
  const aulaTitulo = document.getElementById("aulaTitulo");
  const btnAdicionarAula = document.getElementById("btnAdicionarAula");
  const listaAulas = document.getElementById("listaAulas");

  const boxConfigPublicaCurso = document.getElementById("boxConfigPublicaCurso");
  const cursoDescricaoPublica = document.getElementById("cursoDescricaoPublica");
  const valor4Meses = document.getElementById("valor4Meses");
  const valor8Meses = document.getElementById("valor8Meses");
  const valor12Meses = document.getElementById("valor12Meses");
  const confirmarPrecosDefinitivos = document.getElementById("confirmarPrecosDefinitivos");
  let precosProvisoriosOriginais = new Map();
  const btnSalvarConfigPublicaCurso = document.getElementById("btnSalvarConfigPublicaCurso");
  const msgConfigPublicaCurso = document.getElementById("msgConfigPublicaCurso");
  const btnEditarConfigPublicaCurso = document.getElementById("btnEditarConfigPublicaCurso");

  const boxCopiarAssunto =
    document.getElementById("boxCopiarAssunto");
  const cursoDestinoAssuntoSelect =
    document.getElementById("cursoDestinoAssuntoSelect");
  const disciplinaDestinoAssuntoSelect =
    document.getElementById("disciplinaDestinoAssuntoSelect");
  const btnConfirmarCopiaAssunto =
    document.getElementById("btnConfirmarCopiaAssunto");
  const btnCancelarCopiaAssunto =
    document.getElementById("btnCancelarCopiaAssunto");
  const msgCopiarAssunto =
    document.getElementById("msgCopiarAssunto");
  let assuntoCopiandoId = null;
  let assuntoCopiandoNome = "";

  function ativarCurso(curso) {
    contextoCurso++;
    fecharCopiaDisciplina();
    GestaoCursos.encerrarEdicao();
    cursoAtual = curso;
    precosProvisoriosOriginais = new Map();
    if (confirmarPrecosDefinitivos) {
      confirmarPrecosDefinitivos.checked = false;
      confirmarPrecosDefinitivos.disabled = true;
    }
    disciplinasDoCurso = [];
    bateriasDaAula = [];
    disciplinaNome.value = "";
    assuntoNome.value = "";
    aulaTitulo.value = "";

    disciplinaAtualId = null;
    assuntosDaDisciplina = [];
    aulasDoAssunto = [];
    pastaTeoriaAtual = null;
    aulaAtual = null;
    bateriaAtualId = null;
    questoesDaBateria = [];
    questaoEditandoId = null;

    limparAreaCopiaAssunto();

    // Recolhe a área de assuntos até que uma disciplina seja escolhida
    areaAssuntos.style.display = "none";

    tituloDisciplinaSelecionada.textContent =
      "Disciplina selecionada";

    listaAssuntos.innerHTML =
      "Selecione uma disciplina para visualizar seus assuntos.";

    // Fecha áreas internas que possam ter ficado abertas
    areaAulas.style.display = "none";
    areaConteudoAula.style.display = "none";

    listaAulas.innerHTML = "";
    encerrarEditorTeoria();
    boxConteudoAula.innerHTML = "";

    renderizarDisciplinas();
    msgCurso.textContent = "";
    msgConfigPublicaCurso.textContent = "";
    DescricaoPublicaEditor.limpar();
    cursoDescricaoPublica.value = "";
    valor4Meses.value = valor8Meses.value = valor12Meses.value = "";
    bloquearConfigPublicaCurso();
    btnEditarConfigPublicaCurso.disabled = true;
    boxConfigPublicaCurso.style.display = "none";
    boxDisciplinas.style.display = curso ? "block" : "none";
    boxConteudo.style.display = curso ? "block" : "none";
    atualizarBotoesPublicacaoCurso();
    return contextoCurso;
  }

  formCurso.addEventListener("submit", async (e) => {
    e.preventDefault();

    const nome = cursoNome.value.trim();
    if (!formCurso.reportValidity()) return;
    const metadados = GestaoCursos.lerCampos("novo");
    if (!metadados) return;

    if (!nome) {
      msgCurso.textContent = "Informe o nome do curso.";
      msgCurso.style.color = "#8a1f1f";
      return;
    }

    try {
      const curso = await apiPostAuth("/cursos", {
        nome,
        ...metadados,
        ativo: true
      });

      const contexto = ativarCurso({...curso, publicado: false});
      await DescricaoPublicaEditor.carregar(cursoDescricaoPublica, "");
      if (contexto !== contextoCurso) return;
      boxConfigPublicaCurso.style.display = "block";
      liberarEdicaoConfigPublicaCurso();

      msgCurso.textContent = "Curso criado com sucesso!";
      msgCurso.style.color = "#2f5e46";

      boxDisciplinas.style.display = "block";
      boxConteudo.style.display = "block";

      cursoNome.disabled = false;
      cursoNome.value = "";

      formCurso.reset();
      await carregarCursosExistentes(curso.id);
      if (contexto !== contextoCurso) return;
      cursoExistenteSelect.value = curso.id;

    } catch (err) {
      if (err === respostaAntiga) return;
        const msg = String(err.message || "");

        if (msg.includes("Já existe um curso com esse nome")) {
          msgCurso.textContent = "Já existe um curso com esse nome.";
        } else {
          msgCurso.textContent = "Não foi possível criar o curso.";
        }

        msgCurso.style.color = "#8a1f1f";
        console.error(err);
      }
  });

  btnAdicionarDisciplina.addEventListener("click", async (e) => {
    e.preventDefault();

    if (!cursoAtual) {
      alert("Crie o curso primeiro.");
      return;
    }

    const nome = disciplinaNome.value.trim();

    if (!nome) {
      alert("Informe o nome da disciplina.");
      return;
    }

    try {

        const proximaOrdem = disciplinasDoCurso.length + 1;

        const disciplina = await apiPostAuth(
            `/cursos/${cursoAtual.id}/disciplinas-proprias`,
            {
                curso_id: cursoAtual.id,
                nome,
                ativo: true,
                ordem: proximaOrdem
            }
        );

        disciplinasDoCurso.push(disciplina);

        disciplinaNome.value = "";

        renderizarDisciplinas();

    } catch (err) {
      if (err === respostaAntiga) return;

        alert("Erro ao adicionar disciplina: " + err.message);

        console.error("Erro completo:", err);
    }
  });

  function renderizarDisciplinas() {
    if (disciplinasDoCurso.length === 0) {
      listaDisciplinasCurso.innerHTML = "Nenhuma disciplina adicionada ainda.";
      return;
    }

    listaDisciplinasCurso.innerHTML = disciplinasDoCurso.map(d => `
      <div class="assunto">
        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:0.625rem;
          flex-wrap:wrap;
        ">
          <b>${d.nome}</b>

          <div style="display:flex; gap:0.625rem; flex-wrap:wrap;">
            <button
            class="btn"
            type="button"
            onclick="trabalharNestaDisciplina(${d.id})"
          >
            Trabalhar nesta disciplina
          </button>

          <button
            class="btn"
            type="button"
            onclick="editarDisciplinaPropria(${d.id}, '${d.nome.replace(/'/g, "\\'")}')"
          >
            Editar nome
          </button>

          <button
            class="btn"
            type="button"
            onclick="copiarDisciplinaParaOutroCurso(${d.id}, '${d.nome.replace(/'/g, "\\'")}')"
          >
            Copiar disciplina
          </button>

          <button
            class="btn"
            type="button"
            onclick="excluirDisciplinaPropria(${d.id})"
          >
            Excluir
          </button>

          <button
            class="btn"
            type="button"
            onclick="moverDisciplina(${d.id}, -1)"
          >
            ↑
          </button>

          <button
            class="btn"
            type="button"
            onclick="moverDisciplina(${d.id}, 1)"
          >
            ↓
          </button>
          </div>
        </div>
      </div>
    `).join("");
  }

  function rolarParaSecao(secao, contexto) {
    // Aguarda o layout da seção atualizada e invalida rolagens de outro curso.
    requestAnimationFrame(() => {
      if (contexto !== contextoCurso || secao.style.display === "none") return;
      secao.scrollIntoView({behavior: "smooth", block: "start"});
    });
  }

  async function carregarCursosExistentes(selecionarId) {
    return GestaoCursos.carregar(selecionarId);
  }

    btnUsarCursoExistente.addEventListener("click", async () => {
    const cursoId = cursoExistenteSelect.value;

    if (!cursoId) {
        alert("Selecione um curso existente.");
        return;
    }

    const nomeCurso = cursoExistenteSelect.options[cursoExistenteSelect.selectedIndex].text;

    const contexto = ativarCurso({id: Number(cursoId), nome: nomeCurso, ativo: true});

    msgCurso.textContent = `Curso selecionado: ${nomeCurso}`;
    msgCurso.style.color = "#2f5e46";

    cursoNome.disabled = false;
    cursoNome.value = "";
    boxDisciplinas.style.display = "block";
    boxConteudo.style.display = "block";

    await carregarDisciplinasDoCurso();

    if (contexto !== contextoCurso) return;
    await carregarConfigPublicaCurso();
    if (contexto !== contextoCurso) return;

    rolarParaSecao(boxConfigPublicaCurso, contexto);

    });

    async function carregarDisciplinasDoCurso() {
    if (!cursoAtual) return;

    try {
        const disciplinas = await apiGetAuth(`/cursos/${cursoAtual.id}/disciplinas-proprias`);

        disciplinasDoCurso = disciplinas || [];

        renderizarDisciplinas();

    } catch (err) {
      if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao carregar disciplinas do curso.");
    }
    }

    window.editarDisciplinaPropria = async function (disciplinaId, nomeAtual) {
      const novoNome = prompt("Editar nome da disciplina:", nomeAtual);

      if (!novoNome || !novoNome.trim()) return;

      try {
        const atualizada = await apiPutAuth(`/disciplinas-proprias/${disciplinaId}`, {
          nome: novoNome.trim(),
          ativo: true
        });

        disciplinasDoCurso = disciplinasDoCurso.map(d =>
          d.id === disciplinaId ? atualizada : d
        );

        renderizarDisciplinas();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao editar disciplina.");
      }
    };

    const dialogCopiaDisciplina = document.getElementById("dialogCopiarDisciplina");
    const pesquisaDestinoDisciplina = document.getElementById("pesquisaDestinoDisciplina");
    const listaDestinoDisciplina = document.getElementById("listaDestinoDisciplina");
    const resultadoDestinoDisciplina = document.getElementById("resultadoDestinoDisciplina");
    const mensagemCopiaDisciplina = document.getElementById("mensagemCopiaDisciplina");
    const confirmarCopiaDisciplina = document.getElementById("confirmarCopiaDisciplina");
    const cancelarCopiaDisciplina = document.getElementById("cancelarCopiaDisciplina");
    let copiaDisciplina = null;
    let carregamentoCopiaDisciplina = 0;
    let copiandoDisciplina = false;

    function normalizarPesquisaCurso(texto) {
      return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
    }

    function renderizarDestinosDisciplina() {
      if (!copiaDisciplina) return;
      const termos = normalizarPesquisaCurso(pesquisaDestinoDisciplina.value).trim().split(/\s+/).filter(Boolean);
      const visiveis = copiaDisciplina.cursos.filter(c => {
        const nome = normalizarPesquisaCurso(c.nome);
        return termos.every(termo => nome.includes(termo));
      });
      if (!visiveis.some(c => c.id === copiaDisciplina.destinoId)) copiaDisciplina.destinoId = null;
      listaDestinoDisciplina.replaceChildren();
      for (const curso of visiveis) {
        const label = document.createElement("label");
        const radio = document.createElement("input");
        const nome = document.createElement("span");
        radio.type = "radio";
        radio.name = "destinoCopiaDisciplina";
        radio.value = String(curso.id);
        radio.checked = curso.id === copiaDisciplina.destinoId;
        radio.disabled = copiandoDisciplina;
        nome.textContent = curso.nome;
        radio.addEventListener("change", () => {
          copiaDisciplina.destinoId = curso.id;
          confirmarCopiaDisciplina.disabled = false;
          mensagemCopiaDisciplina.textContent = "";
        });
        label.append(radio, nome);
        listaDestinoDisciplina.appendChild(label);
      }
      resultadoDestinoDisciplina.textContent = visiveis.length
        ? `${visiveis.length} ${visiveis.length === 1 ? "curso encontrado" : "cursos encontrados"}.`
        : "Nenhum curso encontrado.";
      confirmarCopiaDisciplina.disabled = copiandoDisciplina || copiaDisciplina.destinoId == null;
    }

    function fecharCopiaDisciplina() {
      carregamentoCopiaDisciplina++;
      if (dialogCopiaDisciplina.open) dialogCopiaDisciplina.close();
      copiaDisciplina = null;
    }
    pesquisaDestinoDisciplina.addEventListener("input", renderizarDestinosDisciplina);
    cancelarCopiaDisciplina.addEventListener("click", () => { if (!copiandoDisciplina) fecharCopiaDisciplina(); });
    dialogCopiaDisciplina.addEventListener("cancel", event => { if (copiandoDisciplina) event.preventDefault(); });
    dialogCopiaDisciplina.addEventListener("close", () => { copiaDisciplina = null; });

    window.copiarDisciplinaParaOutroCurso = async function (disciplinaId, nomeDisciplina) {
      if (copiandoDisciplina) return;
      const solicitacao = ++carregamentoCopiaDisciplina;
      const contextoInicial = contextoCurso;
      const origemId = Number(cursoAtual?.id);
      let todosCursos;
      try { todosCursos = await apiGetAuth("/cursos"); }
      catch (err) {
        if (err === respostaAntiga || solicitacao !== carregamentoCopiaDisciplina) return;
        console.error(err);
        alert("Erro ao carregar cursos de destino.");
        return;
      }
      if (contextoInicial !== contextoCurso || solicitacao !== carregamentoCopiaDisciplina) return;
      const cursos = (todosCursos || []).filter(c => c.ativo === true && c.id !== origemId);
      if (!cursos.length) {
        alert("Não há outro curso disponível para receber esta disciplina.");
        return;
      }
      copiaDisciplina = { disciplinaId, nomeDisciplina, origemId, contexto: contextoInicial, cursos, destinoId: null };
      document.getElementById("descricaoCopiarDisciplina").textContent = `Selecione o curso de destino para a disciplina ${nomeDisciplina}.`;
      pesquisaDestinoDisciplina.value = "";
      mensagemCopiaDisciplina.textContent = "";
      renderizarDestinosDisciplina();
      if (!dialogCopiaDisciplina.open) dialogCopiaDisciplina.showModal();
      pesquisaDestinoDisciplina.focus();
    };

    confirmarCopiaDisciplina.addEventListener("click", async () => {
      const estado = copiaDisciplina;
      if (!estado || copiandoDisciplina || estado.contexto !== contextoCurso || estado.origemId !== Number(cursoAtual?.id)) return;
      const destino = estado.cursos.find(c => c.id === estado.destinoId);
      if (!destino) return;
      const ok = confirm("Deseja copiar esta disciplina?\n\n" +
        `Disciplina: ${estado.nomeDisciplina}\nCurso de destino: ${destino.nome}\n\n` +
        "Todo o conteúdo da disciplina será duplicado.");
      if (!ok) return;
      copiandoDisciplina = true;
      pesquisaDestinoDisciplina.disabled = true;
      cancelarCopiaDisciplina.disabled = true;
      renderizarDestinosDisciplina();
      mensagemCopiaDisciplina.textContent = "Copiando disciplina. Aguarde...";
      try {
        const resultado = await apiPostAuth(`/admin/disciplinas/${estado.disciplinaId}/copiar`, { curso_destino_id: destino.id });
        fecharCopiaDisciplina();
        alert("Disciplina copiada com sucesso!\n\n" +
          `Disciplina: ${resultado.nova_disciplina_nome}\nCurso de destino: ${resultado.curso_destino_nome}`);
      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        mensagemCopiaDisciplina.textContent = "Erro ao copiar disciplina: " + mensagemErroAula(err);
      } finally {
        copiandoDisciplina = false;
        pesquisaDestinoDisciplina.disabled = false;
        cancelarCopiaDisciplina.disabled = false;
        renderizarDestinosDisciplina();
      }
    });

    window.excluirDisciplinaPropria = async function (disciplinaId) {
      const ok = confirm("Excluir esta disciplina deste curso?");

      if (!ok) return;

      try {
        await apiDeleteAuth(`/disciplinas-proprias/${disciplinaId}`);

        disciplinasDoCurso = disciplinasDoCurso.filter(d => d.id !== disciplinaId);

        renderizarDisciplinas();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao excluir disciplina.");
      }
    };

    function renderizarAssuntos() {

      if (assuntosDaDisciplina.length === 0) {
        listaAssuntos.innerHTML = "Nenhum assunto criado ainda.";
        return;
      }

      listaAssuntos.innerHTML = assuntosDaDisciplina.map(a => `
        <div class="assunto">

          <div style="
            display:flex;
            justify-content:space-between;
            align-items:center;
            gap:0.625rem;
            flex-wrap:wrap;
          ">

            <div>
              <b>${a.nome}</b>
              ${
                a.descricao
                  ? `<div style="opacity:.8; margin-top:0.25rem;">${a.descricao}</div>`
                  : ""
              }
            </div>

            <div style="display:flex; gap:0.625rem; flex-wrap:wrap;">

              <button
                class="btn"
                type="button"
                onclick="abrirAulasDoAssunto(${a.id})"
              >
                Aulas
              </button>

              <button
                class="btn"
                type="button"
                onclick="editarAssuntoProprio(${a.id}, '${a.nome.replace(/'/g, "\\'")}', \`${(a.descricao || "").replace(/`/g, "\\`")}\`)"
              >
                Editar nome do assunto
              </button>

              <button
                class="btn"
                type="button"
                onclick="abrirCopiaAssunto(
                  ${a.id},
                  '${a.nome.replace(/'/g, "\\'")}'
                )"
              >
                Copiar assunto
              </button>

              <button
                class="btn"
                type="button"
                onclick="excluirAssuntoProprio(${a.id})"
              >
                Excluir
              </button>

              <button
                class="btn"
                type="button"
                onclick="moverAssunto(${a.id}, -1)"
              >
                ↑
              </button>

              <button
                class="btn"
                type="button"
                onclick="moverAssunto(${a.id}, 1)"
              >
                ↓
              </button>

            </div>

          </div>

        </div>
      `).join("");
    }

    async function carregarAssuntosDaDisciplina(disciplinaId) {

      try {

        const assuntos = await apiGetAuth(
          `/disciplinas-proprias/${disciplinaId}/assuntos-proprios`
        );

        assuntosDaDisciplina = assuntos || [];

        renderizarAssuntos();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao carregar assuntos.");
      }
    }

    btnAdicionarAssunto.addEventListener("click", async () => {

      const disciplinaId = disciplinaAtualId;

      if (!disciplinaId) {
        alert("Selecione uma disciplina.");
        return;
      }

      const nome = assuntoNome.value.trim();

      if (!nome) {
        alert("Informe o nome do assunto.");
        return;
      }

      try {

        const proximaOrdem = assuntosDaDisciplina.length + 1;

        const assunto = await apiPostAuth(
          `/disciplinas-proprias/${disciplinaId}/assuntos-proprios`,
          {
            curso_disciplina_propria_id: Number(disciplinaId),
            nome,
            descricao: null,
            ativo: true,
            ordem: proximaOrdem
          }
        );

        assuntosDaDisciplina.push(assunto);

        assuntoNome.value = "";

        renderizarAssuntos();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao adicionar assunto.");
      }
    });

    window.editarAssuntoProprio = async function (
      assuntoId,
      nomeAtual,
      descricaoAtual
    ) {

      const novoNome = prompt(
        "Editar nome do assunto:",
        nomeAtual
      );

      if (!novoNome || !novoNome.trim()) return;

      try {

        const atualizado = await apiPutAuth(
          `/assuntos-proprios/${assuntoId}`,
          {
            nome: novoNome.trim(),
            descricao: descricaoAtual,
            ativo: true
          }
        );

        assuntosDaDisciplina = assuntosDaDisciplina.map(a =>
          a.id === assuntoId ? atualizado : a
        );

        renderizarAssuntos();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao editar assunto.");
      }
    };

    function limparAreaCopiaAssunto() {
      assuntoCopiandoId = null;
      assuntoCopiandoNome = "";

      if (cursoDestinoAssuntoSelect) {
        cursoDestinoAssuntoSelect.value = "";
      }

      if (disciplinaDestinoAssuntoSelect) {
        disciplinaDestinoAssuntoSelect.innerHTML =
          `<option value="">Selecione primeiro o curso</option>`;

        disciplinaDestinoAssuntoSelect.disabled = true;
      }

      if (msgCopiarAssunto) {
        msgCopiarAssunto.textContent = "";
      }

      if (boxCopiarAssunto) {
        boxCopiarAssunto.style.display = "none";
      }
    }

    window.abrirCopiaAssunto = async function (
      assuntoId,
      nomeAssunto
    ) {
      assuntoCopiandoId = assuntoId;
      assuntoCopiandoNome = nomeAssunto;

      boxCopiarAssunto.style.display = "block";

      msgCopiarAssunto.textContent =
        `Assunto selecionado: ${nomeAssunto}`;

      msgCopiarAssunto.style.color = "#2f5e46";

      cursoDestinoAssuntoSelect.innerHTML =
        `<option value="">Carregando cursos...</option>`;

      disciplinaDestinoAssuntoSelect.innerHTML =
        `<option value="">Selecione primeiro o curso</option>`;

      disciplinaDestinoAssuntoSelect.disabled = true;

      try {
        const cursos = await apiGetAuth("/cursos");

        const cursosAtivos = (cursos || []).filter(
          curso => curso.ativo === true
        );

        cursoDestinoAssuntoSelect.innerHTML =
          `<option value="">Selecione o curso de destino</option>`;

        cursosAtivos.forEach(curso => {
          const option = document.createElement("option");

          option.value = curso.id;
          option.textContent = curso.nome;

          cursoDestinoAssuntoSelect.appendChild(option);
        });

        boxCopiarAssunto.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);

        msgCopiarAssunto.textContent =
          "Erro ao carregar os cursos.";

        msgCopiarAssunto.style.color = "#8a1f1f";
      }
    };

    cursoDestinoAssuntoSelect.addEventListener(
      "change",
      async () => {
        const cursoDestinoId =
          cursoDestinoAssuntoSelect.value;

        disciplinaDestinoAssuntoSelect.innerHTML = "";

        if (!cursoDestinoId) {
          disciplinaDestinoAssuntoSelect.disabled = true;

          disciplinaDestinoAssuntoSelect.innerHTML =
            `<option value="">Selecione primeiro o curso</option>`;

          return;
        }

        disciplinaDestinoAssuntoSelect.disabled = true;

        disciplinaDestinoAssuntoSelect.innerHTML =
          `<option value="">Carregando disciplinas...</option>`;

        try {
          const disciplinas = await apiGetAuth(
            `/cursos/${cursoDestinoId}/disciplinas-proprias`
          );

          disciplinaDestinoAssuntoSelect.innerHTML =
            `<option value="">Selecione a disciplina de destino</option>`;

          const disciplinasDisponiveis =
            (disciplinas || []).filter(
              disciplina =>
                disciplina.id !== Number(disciplinaAtualId)
            );

          disciplinasDisponiveis.forEach(disciplina => {
            const option =
              document.createElement("option");

            option.value = disciplina.id;
            option.textContent = disciplina.nome;

            disciplinaDestinoAssuntoSelect.appendChild(
              option
            );
          });

          disciplinaDestinoAssuntoSelect.disabled = false;

        } catch (err) {
          if (err === respostaAntiga) return;
          console.error(err);

          disciplinaDestinoAssuntoSelect.innerHTML =
            `<option value="">Erro ao carregar disciplinas</option>`;
        }
      }
    );

    window.excluirAssuntoProprio = async function (assuntoId) {

      const ok = confirm("Excluir este assunto?");

      if (!ok) return;

      try {

        await apiDeleteAuth(`/assuntos-proprios/${assuntoId}`);

        assuntosDaDisciplina = assuntosDaDisciplina.filter(
          a => a.id !== assuntoId
        );

        renderizarAssuntos();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao excluir assunto.");
      }
    };

    function renderizarAulas() {
      if (aulasDoAssunto.length === 0) {
        listaAulas.innerHTML = "Nenhuma aula criada ainda.";
        return;
      }

      listaAulas.innerHTML = aulasDoAssunto.map(a => `
        <div class="assunto">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:0.625rem; flex-wrap:wrap;">
            <b>${a.titulo}</b>

            <div style="display:flex; gap:0.625rem; flex-wrap:wrap;">

              <button
                class="btn"
                type="button"
                onclick="abrirTeoriaAula(${a.id}, '${a.titulo.replace(/'/g, "\\'")}')"
              >
                📄 Teoria em Texto
              </button>

              <button
                class="btn"
                type="button"
                onclick="abrirVideoAula(${a.id}, '${a.titulo.replace(/'/g, "\\'")}')"
              >
                🎥 Resumo em Vídeo
              </button>

              <button
                class="btn"
                type="button"
                onclick="abrirQuestoesAula(${a.id}, '${a.titulo.replace(/'/g, "\\'")}')"
              >
                🏁 Questões
              </button>

              <button class="btn" type="button" onclick="editarAula(${a.id}, '${a.titulo.replace(/'/g, "\\'")}')">
                Editar
              </button>

              <button class="btn" type="button" onclick="excluirAula(${a.id})">
                Excluir
              </button>
            </div>
          </div>
        </div>
      `).join("");
    }

    window.abrirAulasDoAssunto = async function (assuntoId) {
      try {
        pastaTeoriaAtual = await apiGetAuth(`/assuntos-proprios/${assuntoId}/pasta-teoria`);

        const assunto = assuntosDaDisciplina.find(a => a.id === assuntoId);

        if (assunto) {
          document.getElementById("tituloAreaAulas").textContent = assunto.nome;
        }

        let aulas = await apiGetAuth(`/pastas/${pastaTeoriaAtual.id}/aulas`);

        if (!aulas || aulas.length === 0) {
          const aulaCriada = await apiPostAuth(`/pastas/${pastaTeoriaAtual.id}/aulas`, {
            pasta_id: pastaTeoriaAtual.id,
            titulo: "Aula principal",
            descricao: null,
            ordem: 1,
            ativo: true
          });

          aulas = [aulaCriada];
        }

        aulasDoAssunto = aulas;

        const aula = aulasDoAssunto[0];

        aulaAtual = {
          id: aula.id,
          titulo: aula.titulo
        };

        areaAulas.style.display = "block";

        setTimeout(() => {
          areaAulas.scrollIntoView({
            behavior: "smooth",
            block: "start"
          });
        }, 100);

        document.getElementById("boxCriacaoAula").style.display = "none";

        listaAulas.innerHTML = `
          <div class="assunto">
            <div style="display:flex; gap:0.625rem; flex-wrap:wrap;">

              <button
                class="btn"
                type="button"
                onclick="abrirTeoriaAula(${aula.id}, '${aula.titulo.replace(/'/g, "\\'")}')"
              >
                📄 Teoria em Texto
              </button>

              <button
                class="btn"
                type="button"
                onclick="abrirVideoAula(${aula.id}, '${aula.titulo.replace(/'/g, "\\'")}')"
              >
                🎥 Resumo em Vídeo
              </button>

              <button
                class="btn"
                type="button"
                onclick="abrirQuestoesAula(${aula.id}, '${aula.titulo.replace(/'/g, "\\'")}')"
              >
                🏁 Questões
              </button>

            </div>
          </div>
        `;

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao carregar área de aulas do assunto.");
      }
    };

    btnAdicionarAula.addEventListener("click", async () => {
      if (!pastaTeoriaAtual) {
        alert("Selecione um assunto e clique em Aulas.");
        return;
      }

      const titulo = aulaTitulo.value.trim();

      if (!titulo) {
        alert("Informe o título da aula.");
        return;
      }

      try {
        const proximaOrdem = aulasDoAssunto.length + 1;

        const aula = await apiPostAuth(`/pastas/${pastaTeoriaAtual.id}/aulas`, {
          pasta_id: pastaTeoriaAtual.id,
          titulo,
          descricao: null,
          ordem: proximaOrdem,
          ativo: true
        });

        aulasDoAssunto.push(aula);
        aulaTitulo.value = "";
        renderizarAulas();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao adicionar aula.");
      }
    });

    window.editarAula = async function (aulaId, tituloAtual) {
      const novoTitulo = prompt("Editar título da aula:", tituloAtual);

      if (!novoTitulo || !novoTitulo.trim()) return;

      try {
        const atualizada = await apiPutAuth(`/aulas/${aulaId}`, {
          titulo: novoTitulo.trim(),
          ativo: true
        });

        aulasDoAssunto = aulasDoAssunto.map(a =>
          a.id === aulaId ? atualizada : a
        );

        renderizarAulas();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao editar aula.");
      }
    };

    window.excluirAula = async function (aulaId) {
      const ok = confirm("Excluir esta aula?");

      if (!ok) return;

      try {
        await apiDeleteAuth(`/aulas/${aulaId}`);

        aulasDoAssunto = aulasDoAssunto.filter(a => a.id !== aulaId);

        renderizarAulas();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao excluir aula.");
      }
    };

    let aulaAtual = null;

    const areaConteudoAula = document.getElementById("areaConteudoAula");
    const tituloAulaSelecionada = document.getElementById("tituloAulaSelecionada");
    const boxConteudoAula = document.getElementById("boxConteudoAula");

    window.abrirConteudoAula = function (aulaId, titulo) {

      aulaAtual = {
        id: aulaId,
        titulo
      };

      areaConteudoAula.style.display = "block";

      setTimeout(() => {
        areaConteudoAula.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }, 100);

      boxConteudoAula.innerHTML = `
        Selecione uma opção da aula.
      `;
    };

    window.salvarTeoriaTexto = async function () {
      if (!aulaAtual) {
        alert("Selecione uma aula.");
        return;
      }

      const texto = document.getElementById("textoTeoriaAula").value.trim();

      if (!texto.trim()) {
        alert("Digite a teoria da aula.");
        return;
      }

      try {
        await apiPostAuth("/materiais", {
          aula_id: aulaAtual.id,
          tipo: "TEXTO",
          titulo: "Teoria em Texto",
          conteudo: texto,
          url: null,
          ordem: 1,
          ativo: true
        });

        alert("Teoria salva com sucesso.");

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao salvar teoria: " + err.message);
      }
    };

    window.salvarResumoVideo = async function () {

      if (!aulaAtual) {
        alert("Selecione uma aula.");
        return;
      }

      const url = document.getElementById("urlVideoAula").value.trim();

      if (!url) {
        alert("Informe a URL do vídeo.");
        return;
      }

      try {

        await apiPostAuth("/videos", {
          aula_id: aulaAtual.id,
          titulo: "Resumo em Vídeo",
          url: url,
          duracao_segundos: 0,
          transcricao: null,
          ordem: 1,
          ativo: true
        });

        alert("Vídeo salvo com sucesso.");

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao salvar vídeo: " + err.message);
      }
    };

    let bateriasDaAula = [];

    window.criarBateriaQuestoes = async function () {
      const contextoInicial = contextoCurso;
      if (!aulaAtual) {
        alert("Selecione uma aula.");
        return;
      }

      const titulo = prompt("Informe o título da bateria de questões:");

      if (!titulo || !titulo.trim()) {
        alert("Informe o título da bateria.");
        return;
      }

      try {
        const bateria = await apiPostAuth("/baterias", {
          aula_id: aulaAtual.id,
          titulo: titulo.trim(),
          ativo: true
        });

        if (bateria.erro) {
          alert(bateria.erro);
          await carregarBateriasDaAula();
          if (contextoInicial !== contextoCurso) return;
          return;
        }

        bateriasDaAula.push(bateria);
        renderizarBaterias();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao criar bateria: " + mensagemErroAula(err));
      }
    };

    window.importarBateriaQuestoes = async function (input) {
      const arquivo = input.files[0], aulaId = aulaAtual?.id, contexto = contextoCurso;
      const status = document.getElementById('statusImportacaoBateria');
      if (!arquivo || !aulaId) return;
      input.disabled = true;
      let campo, editor, area;
      try {
        const zip = /\.zip$/i.test(arquivo.name);
        if (!zip && !/\.json$/i.test(arquivo.name)) throw Error('Selecione um arquivo JSON ou ZIP.');
        if (arquivo.size > (zip ? 64 : 40) * 1024 * 1024) throw Error('Arquivo excede o limite permitido.');
        status.textContent = 'Lendo e convertendo o arquivo…';
        let original, imagens = {};
        if (zip) {
          const form = new FormData(); form.append('arquivo', arquivo);
          const resposta = await TeoriaImagens.api('/admin/importacoes/baterias/pacote/preparar', form);
          original = resposta.original; imagens = resposta.imagens;
        } else original = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(await arquivo.arrayBuffer()).replace(/^\uFEFF/, ''));
        const convertido = structuredClone(original);
        if (!Array.isArray(convertido.questoes)) throw Error('Informe a lista de questões.');
        area = document.createElement('div'); area.style.cssText = 'position:fixed;left:-10000px;top:0;width:600px;visibility:hidden';
        area.setAttribute('aria-hidden', 'true'); campo = document.createElement('textarea'); area.appendChild(campo); document.body.appendChild(area);
        editor = await TeoriaEditor.iniciar(campo, '', {semImagens:!zip});
        const avisos = new Set();
        function converter(obj, chave) {
          if (typeof obj?.[chave] !== 'string') throw Error('Campo obrigatório: ' + chave);
          const analise = TeoriaMarkdown.converter(obj[chave], {coletar:true, sublinhado:true});
          if (!zip && (/!\s*\[|<\s*img\b|&(?:lt|#0*60|#x0*3c);\s*img\b/i.test(obj[chave]) || analise.referencias.length)) throw Error('Imagens exigem um ZIP.');
          const resultado = zip ? TeoriaMarkdown.converter(obj[chave], {sublinhado:true, resolver: src => imagens[src] ? {src:'/midias/imagens/' + imagens[src]} : null}) : analise;
          resultado.avisos.forEach(a => avisos.add(a));
          obj[chave] = editor.data.stringify(editor.data.parse(resultado.html));
        }
        for (const q of convertido.questoes) {
          for (const chave of ['referencia_markdown','enunciado_markdown','comentario_markdown']) converter(q, chave);
          if (!q.alternativas || Array.isArray(q.alternativas) || typeof q.alternativas !== 'object') throw Error('Alternativas inválidas.');
          for (const letra of Object.keys(q.alternativas)) converter(q.alternativas, letra);
        }
        if (contexto !== contextoCurso || aulaAtual?.id !== aulaId) throw Error('O assunto foi alterado; selecione o arquivo novamente.');
        status.textContent = 'Validando e gravando a bateria…';
        const form = new FormData(); form.append('arquivo', arquivo);
        form.append('convertido', new Blob([JSON.stringify(convertido)], {type:'application/json'}), 'convertido.json');
        const resultado = await TeoriaImagens.api(`/admin/importacoes/baterias/${aulaId}`, form);
        if (contexto === contextoCurso && aulaAtual?.id === aulaId) {
          await carregarBateriasDaAula();
          status.textContent = resultado.titulo + ' importada com sucesso.' + (avisos.size ? '\nAvisos: ' + [...avisos].join(' | ') : '');
        }
      } catch (erro) {
        if (status.isConnected) status.textContent = 'Falha ao importar: ' + (Array.isArray(erro?.detail) ? erro.detail.map(e => (e.local || 'arquivo') + ': ' + (e.mensagem || e.msg)).join('\n') : (erro.message || String(erro)));
      } finally {
        try { if (editor) await TeoriaEditor.destruir(campo); } catch (e) { console.warn(e); }
        area?.remove(); input.disabled = false; input.value = '';
      }
    };

    async function carregarBateriasDaAula() {
      if (!aulaAtual) return;

      try {
        bateriasDaAula = await apiGetAuth(`/aulas/${aulaAtual.id}/baterias`);
        renderizarBaterias();
      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao carregar baterias: " + mensagemErroAula(err));
      }
    }

    function renderizarBaterias() {
      const lista = document.getElementById("listaBateriasAula");

      console.log("Baterias renderizadas:", bateriasDaAula);

      if (!lista) return;

      if (!bateriasDaAula || bateriasDaAula.length === 0) {
        lista.innerHTML = "Nenhuma bateria criada ainda.";
        return;
      }

      lista.innerHTML = bateriasDaAula.map(b => {
        const qtd = b.questoes_count ?? b.total_questoes ?? b.questoes?.length ?? 0;

        let status = "";

        if (b.status === "CONCLUIDA") {
          status = `
            <span
              style="
                padding:0.25rem 0.625rem;
                border:0.0625rem solid #2f5e46;
                border-radius:62.4375rem;
              "
            >
              Concluída
            </span>
          `;
        }
        else if (qtd > 0) {
          status = `
            <span
              style="
                padding:0.25rem 0.625rem;
                border:0.0625rem solid #8a5a00;
                border-radius:62.4375rem;
              "
            >
              Em andamento
            </span>
          `;
        }

        return `
          <div class="assunto">
            <div style="display:flex; justify-content:space-between; gap:0.625rem; align-items:center; flex-wrap:wrap;">
              <div style="display:flex; gap:0.625rem; align-items:center; flex-wrap:wrap;">
                <b>${b.titulo || `Bateria ${b.id}`}</b>
                ${status}
              </div>

              <div style="display:flex; gap:0.625rem; flex-wrap:wrap;">
                <button class="btn" type="button" onclick="abrirQuestoesDaBateria(${b.id})">
                  Abrir / editar questões
                </button>

                <button
                  class="btn"
                  type="button"
                  onclick="editarTituloBateria(${b.id}, '${(b.titulo || "").replace(/'/g, "\\'")}', ${b.ordem})"
                >
                  Editar título
                </button>

                <button
                  class="btn"
                  type="button"
                  onclick="excluirBateria(${b.id})"
                >
                  Excluir
                </button>
              </div>
            </div>
          </div>
        `;
      }).join("");
      }

    window.abrirQuestoesDaBateria = async function (bateriaId) {
      const contextoInicial = contextoCurso;
      bateriaAtualId = bateriaId;

      const bateria = bateriasDaAula.find(b => b.id === bateriaId);
      const tituloBateria = bateria ? bateria.titulo : "Questões";

      document.querySelector("#areaConteudoAula h3").textContent = tituloBateria;

      boxConteudoAula.innerHTML = `
        <div class="assunto">

          <div style="display:flex; gap:0.75rem; align-items:center; flex-wrap:wrap; margin-bottom:0.9375rem;">
            <button class="btn" type="button" onclick="voltarParaBaterias()">
              Voltar
            </button>

            <strong id="contadorQuestoesTopo">0/10 questões</strong>
          </div>

          <div id="boxFormularioQuestao">

            <label><b>Tipo da questão</b></label><br/>
            <select
              id="questaoTipoQuestao"
              onchange="renderizarCamposQuestaoCompleta(null, true)"
              style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem;"
            >
              <option value="MULTIPLA_5">Múltipla-escolha com 5 alternativas</option>
              <option value="MULTIPLA_4">Múltipla-escolha com 4 alternativas</option>
              <option value="CERTO_ERRADO">CERTO ou ERRADO</option>
            </select>

            <div id="camposQuestaoCompleta" style="margin-top:0.9375rem;"></div>

            <div style="margin-top:0.75rem; display:flex; gap:0.625rem; flex-wrap:wrap;">

              <button class="btn" type="button" onclick="criarQuestaoManual()">
                <span id="textoBotaoSalvarQuestao">Salvar questão</span>
              </button>

              <button
                id="btnConcluirBateria"
                class="btn"
                type="button"
                onclick="concluirBateriaQuestoes()"
                style="display:none;"
              >
                Concluir bateria de questões
              </button>

            </div>

          </div>

          <div id="listaQuestoesBateria" style="margin-top:0.9375rem;">
            Carregando questões...
          </div>
        </div>
      `;

      await carregarQuestoesDaBateria();
      if (contextoInicial !== contextoCurso) return;
      renderizarCamposQuestaoCompleta();
    };

    async function carregarQuestoesDaBateria() {
      if (!bateriaAtualId) return;

      try {
        questoesDaBateria = await apiGetAuth(`/baterias/${bateriaAtualId}/questoes`);
        renderizarQuestoes();
      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao carregar questões: " + mensagemErroAula(err));
      }
    }

    window.excluirBateria = async function (bateriaId) {
      const contextoInicial = contextoCurso;
      const ok = confirm(
        "Deseja realmente excluir esta bateria?\n\n" +
        "Todas as questões vinculadas a ela também serão removidas."
      );

      if (!ok) return;

      try {
        await apiDeleteAuth(`/baterias/${bateriaId}`);

        alert("Bateria excluída com sucesso!");

        await carregarBateriasDaAula();
        if (contextoInicial !== contextoCurso) return;

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao excluir bateria: " + mensagemErroAula(err));
      }
    };

    function valorMonetarioParaCents(valor) {
      const limpo = String(valor || "")
        .replace(/\./g, "")
        .replace(",", ".")
        .trim();

      const numero = Number(limpo);

      if (!numero || numero <= 0) {
        return 0;
      }

      return Math.round(numero * 100);
    }

    function centsParaValorMonetario(cents) {
      return (Number(cents || 0) / 100)
        .toFixed(2)
        .replace(".", ",");
    }

    function atualizarConfirmacaoPrecos() {
      if (!confirmarPrecosDefinitivos) return;
      if (!cursoAtual || cursoAtual.precos_provisorios !== true) {
        confirmarPrecosDefinitivos.checked = false;
        confirmarPrecosDefinitivos.disabled = true;
        return;
      }
      const valores = [
        [4, valorMonetarioParaCents(valor4Meses.value)],
        [8, valorMonetarioParaCents(valor8Meses.value)],
        [12, valorMonetarioParaCents(valor12Meses.value)]
      ];
      const substituidos = valores.every(([meses, valor]) => {
        const original = precosProvisoriosOriginais.get(meses);
        return Number.isInteger(valor) && valor > 0
          && Number.isInteger(original) && valor !== original;
      });
      if (!substituidos) confirmarPrecosDefinitivos.checked = false;
      confirmarPrecosDefinitivos.disabled = !substituidos;
    }

    function atualizarBotoesPublicacaoCurso() {
      if (!btnPublicarCurso || !btnRetirarCursoVenda) {
        console.error("Botões de publicação não encontrados no HTML.");
        return;
      }

      if (!cursoAtual || !cursoAtual.id) {
        btnPublicarCurso.style.display = "none";
        btnRetirarCursoVenda.style.display = "none";
        return;
      }

      if (cursoAtual.publicado === true) {
        btnPublicarCurso.style.display = "none";
        btnRetirarCursoVenda.style.display = "inline-block";
      } else {
        btnPublicarCurso.style.display = "inline-block";
        btnRetirarCursoVenda.style.display = "none";
      }
    }

    async function carregarConfigPublicaCurso() {
      const contexto = contextoCurso;
      if (!cursoAtual || !cursoAtual.id) return;

      boxConfigPublicaCurso.style.display = "none";
      msgConfigPublicaCurso.textContent =
        "Carregando descrição e valores...";
      msgConfigPublicaCurso.style.color = "";

      try {
        const dados = await apiGetAuth(
          `/admin/cursos/${cursoAtual.id}/config-publica`
        );

        cursoAtual.publicado = dados.publicado === true;
        cursoAtual.precos_provisorios = dados.precos_provisorios === true;
        document.getElementById("avisoPrecosProvisorios").hidden = !cursoAtual.precos_provisorios;
        document.getElementById("rotuloConfirmarPrecos").hidden = !cursoAtual.precos_provisorios;
        confirmarPrecosDefinitivos.checked = false;
        confirmarPrecosDefinitivos.disabled = true;

        await DescricaoPublicaEditor.carregar(cursoDescricaoPublica, dados.descricao_publica || "");

        if (contexto !== contextoCurso) return;
        const tempos = dados.tempos_acesso || [];

        const t4 = tempos.find(t => t.meses === 4);
        const t8 = tempos.find(t => t.meses === 8);
        const t12 = tempos.find(t => t.meses === 12);
        precosProvisoriosOriginais = new Map(tempos.map(t => [
          Number(t.meses),
          t.valor_provisorio_original_cents == null
            ? null
            : Number(t.valor_provisorio_original_cents)
        ]));

        valor4Meses.value = t4
          ? centsParaValorMonetario(t4.valor_cents)
          : "";

        valor8Meses.value = t8
          ? centsParaValorMonetario(t8.valor_cents)
          : "";

        valor12Meses.value = t12
          ? centsParaValorMonetario(t12.valor_cents)
          : "";
        atualizarConfirmacaoPrecos();

        msgConfigPublicaCurso.textContent = "";

        bloquearConfigPublicaCurso();
        boxConfigPublicaCurso.style.display = "block";
        atualizarBotoesPublicacaoCurso();

      } catch (err) {
        if (err === respostaAntiga || contexto !== contextoCurso) return;
        console.error("Erro em carregarConfigPublicaCurso:", err);

        boxConfigPublicaCurso.style.display = "block";
        msgConfigPublicaCurso.textContent =
          "Erro ao carregar descrição e valores.";

        msgConfigPublicaCurso.style.color = "#8a1f1f";
      }

    }

    btnEditarConfigPublicaCurso.addEventListener("click", () => {
      liberarEdicaoConfigPublicaCurso();
      msgConfigPublicaCurso.textContent = "";
    });

    btnSalvarConfigPublicaCurso.addEventListener("click", async () => {
      const contexto = contextoCurso;
      if (!cursoAtual || !cursoAtual.id) {
        alert("Selecione ou crie um curso primeiro.");
        return;
      }

      const v4 = valorMonetarioParaCents(valor4Meses.value);
      const v8 = valorMonetarioParaCents(valor8Meses.value);
      const v12 = valorMonetarioParaCents(valor12Meses.value);

      if (!v4 || !v8 || !v12) {
        alert("Informe valores válidos para 4, 8 e 12 meses.");
        return;
      }

      try {
        msgConfigPublicaCurso.textContent = "Salvando...";
        msgConfigPublicaCurso.style.color = "";

        await apiPutAuth(`/admin/cursos/${cursoAtual.id}/config-publica`, {
          ...DescricaoPublicaEditor.conteudo(cursoDescricaoPublica),
          confirmar_precos_definitivos: document.getElementById("confirmarPrecosDefinitivos").checked,
          tempos_acesso: [
            { meses: 4, valor_cents: v4 },
            { meses: 8, valor_cents: v8 },
            { meses: 12, valor_cents: v12 }
          ]
        });

        await carregarConfigPublicaCurso();
        msgConfigPublicaCurso.textContent = "Descrição e valores salvos com sucesso.";

        msgConfigPublicaCurso.style.color = "#2f5e46";

        bloquearConfigPublicaCurso();
        rolarParaSecao(boxDisciplinas, contexto);

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        msgConfigPublicaCurso.textContent = mensagemErroAula(err)
          || "Erro ao salvar descrição e valores.";
        msgConfigPublicaCurso.style.color = "#8a1f1f";
      }
    });

    btnPublicarCurso.addEventListener("click", async () => {
      if (!cursoAtual || !cursoAtual.id) {
        alert("Selecione um curso primeiro.");
        return;
      }

      const ok = confirm(
        "Deseja ativar a venda deste curso?\n\n" +
        "Ele passará a aparecer na área de cursos disponíveis."
      );

      if (!ok) return;

      try {
        await apiPutAuth(
          `/admin/cursos/${cursoAtual.id}/publicar`,
          {}
        );

        cursoAtual.publicado = true;
        atualizarBotoesPublicacaoCurso();

        alert("Venda do curso ativada com sucesso.");

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);

        alert(
          "Erro ao ativar a venda: " +
          mensagemErroAula(err)
        );
      }
    });

    btnRetirarCursoVenda.addEventListener("click", async () => {
      if (!cursoAtual || !cursoAtual.id) {
        alert("Selecione um curso primeiro.");
        return;
      }

      const ok = confirm(
        "Deseja desativar a venda deste curso?\n\n" +
        "Ele deixará de aparecer para novos alunos, " +
        "e os acessos vigentes, pagamentos já iniciados e históricos serão preservados."
      );

      if (!ok) return;

      try {
        await apiPutAuth(
          `/admin/cursos/${cursoAtual.id}/retirar-venda`,
          {}
        );

        cursoAtual.publicado = false;
        atualizarBotoesPublicacaoCurso();

        alert("Venda desativada. Os direitos dos alunos foram preservados.");

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);

        alert(
          "Erro ao desativar a venda: " +
          mensagemErroAula(err)
        );
      }
    });

    btnConfirmarCopiaAssunto.addEventListener(
      "click",
      async () => {
        if (!assuntoCopiandoId) {
          alert("Nenhum assunto foi selecionado.");
          return;
        }

        const cursoDestinoId =
          cursoDestinoAssuntoSelect.value;

        const disciplinaDestinoId =
          disciplinaDestinoAssuntoSelect.value;

        if (!cursoDestinoId) {
          alert("Selecione o curso de destino.");
          return;
        }

        if (!disciplinaDestinoId) {
          alert("Selecione a disciplina de destino.");
          return;
        }

        const nomeCursoDestino =
          cursoDestinoAssuntoSelect.options[
            cursoDestinoAssuntoSelect.selectedIndex
          ].text;

        const nomeDisciplinaDestino =
          disciplinaDestinoAssuntoSelect.options[
            disciplinaDestinoAssuntoSelect.selectedIndex
          ].text;

        const ok = confirm(
          "Deseja copiar este assunto?\n\n" +
          `Assunto: ${assuntoCopiandoNome}\n` +
          `Curso de destino: ${nomeCursoDestino}\n` +
          `Disciplina de destino: ${nomeDisciplinaDestino}\n\n` +
          "Todo o conteúdo do assunto será duplicado."
        );

        if (!ok) return;

        try {
          msgCopiarAssunto.textContent =
            "Copiando assunto. Aguarde...";

          msgCopiarAssunto.style.color = "";

          const resultado = await apiPostAuth(
            `/admin/assuntos/${assuntoCopiandoId}/copiar`,
            {
              disciplina_destino_id:
                Number(disciplinaDestinoId)
            }
          );

          msgCopiarAssunto.textContent =
            `Assunto "${resultado.novo_assunto_nome}" copiado com sucesso.`;

          msgCopiarAssunto.style.color = "#2f5e46";

          alert(
            "Assunto copiado com sucesso!\n\n" +
            `Assunto: ${resultado.novo_assunto_nome}\n` +
            `Disciplina de destino: ${resultado.disciplina_destino_nome}`
          );

        } catch (err) {
          if (err === respostaAntiga) return;
          console.error(err);

          msgCopiarAssunto.textContent =
            "Erro ao copiar assunto: " + mensagemErroAula(err);

          msgCopiarAssunto.style.color = "#8a1f1f";
        }
      }
    );

    btnCancelarCopiaAssunto.addEventListener(
      "click",
      () => {
        assuntoCopiandoId = null;
        assuntoCopiandoNome = "";

        cursoDestinoAssuntoSelect.value = "";

        disciplinaDestinoAssuntoSelect.innerHTML =
          `<option value="">Selecione primeiro o curso</option>`;

        disciplinaDestinoAssuntoSelect.disabled = true;

        msgCopiarAssunto.textContent = "";

        boxCopiarAssunto.style.display = "none";
      }
    );

    function renderizarQuestoes() {
      const lista = document.getElementById("listaQuestoesBateria");
      if (!lista) return;

      const total = questoesDaBateria ? questoesDaBateria.length : 0;
      const contadorTopo = document.getElementById("contadorQuestoesTopo");

      if (contadorTopo) {
        contadorTopo.textContent = `${total}/10 questões`;
      }

      let html = "";

      if (!questoesDaBateria || questoesDaBateria.length === 0) {
        html += "Nenhuma questão criada ainda.";
        lista.innerHTML = html;
        return;
      }

      html += questoesDaBateria.map(q => {
        const tipoFormatado =
          q.tipo_questao === "MULTIPLA_5"
            ? "Múltipla escolha - 5 alternativas"
            : q.tipo_questao === "MULTIPLA_4"
              ? "Múltipla escolha - 4 alternativas"
              : q.tipo_questao === "CERTO_ERRADO"
                ? "Certo/Errado"
                : q.tipo;

        const alternativasHtml = (q.alternativas || []).length > 0
          ? `
            <div style="margin-top:0.625rem;">
              ${(q.alternativas || []).map(a => `
                <div style="margin-top:0.375rem;">
                  <b>${a.letra})</b> ${QuestaoConteudo.renderizar(a.texto, a.texto_formato, bateriaAtualId, true)}
                </div>
              `).join("")}
            </div>
          `
          : "";

        const comentarioCompleto = q.comentario || "Nenhum comentário cadastrado.";
        const moldeComentario = document.createElement("template");
        if (q.comentario_formato === "html_v1") moldeComentario.innerHTML = DOMPurify.sanitize(comentarioCompleto);
        const textoComentario = q.comentario_formato === "html_v1" ? moldeComentario.content.textContent : comentarioCompleto;
        const longo = textoComentario.length > 250;

        return `
          <div class="assunto" id="cardQuestao_${q.id}">

            <b>Questão ${q.ordem}</b>

            <div style="white-space:pre-wrap; margin-top:0.625rem;">
              ${QuestaoConteudo.renderizar(q.enunciado, q.enunciado_formato, bateriaAtualId, true)}
            </div>

            ${alternativasHtml}

            <div style="margin-top:0.625rem;">
              <b>Gabarito:</b> ${q.gabarito || "-"}
            </div>

            <div style="margin-top:0.625rem;">
              <b>Comentário:</b>

              <div id="comentarioQuestao_${q.id}" data-aberto="false">
                ${longo ? QuestaoConteudo.escapar(textoComentario.slice(0,250) + "...") : QuestaoConteudo.renderizar(comentarioCompleto, q.comentario_formato, bateriaAtualId, true)}
              </div>
              ${longo ? `<button class="btn" type="button" id="btnComentarioQuestao_${q.id}" onclick="alternarComentarioQuestao(${q.id})">Visualizar comentário</button>` : ""}
            </div>

            <div style="margin-top:0.625rem; display:flex; gap:0.625rem; flex-wrap:wrap;">
              <button
                class="btn"
                type="button"
                onclick="editarQuestao(${q.id})"
              >
                Editar
              </button>

              <button
                class="btn"
                type="button"
                onclick="excluirQuestao(${q.id})"
              >
                Excluir
              </button>
            </div>

          </div>
        `;
      }).join("");

      const btnConcluir = document.getElementById("btnConcluirBateria");

      if (btnConcluir) {
        btnConcluir.style.display = total >= 10 ? "inline-block" : "none";
      }

      lista.innerHTML = html;
    }

    window.renderizarCamposQuestaoCompleta = async function (dados = null, preservar = false) {
      const contextoInicial = contextoCurso;
      if (preservar) {
        try { dados = QuestaoEditores.dados(); }
        catch (erro) { document.getElementById("questaoTipoQuestao").value = tipoQuestaoAtual; alert(erro.message); return; }
      }
      const tipo = document.getElementById("questaoTipoQuestao").value;
      tipoQuestaoAtual = tipo;
      const box = document.getElementById("camposQuestaoCompleta");

      let letras = ["A", "B", "C", "D", "E"];

      if (tipo === "MULTIPLA_4") {
        letras = ["A", "B", "C", "D"];
      }

      if (tipo === "CERTO_ERRADO") {
        letras = ["C", "E"];
      }

      const questaoOriginal = questaoEditandoId
        ? questoesDaBateria.find(q => q.id === questaoEditandoId)
        : null;

      const numeroQuestao = questaoOriginal
        ? questaoOriginal.ordem
        : (questoesDaBateria?.length || 0) + 1;

      if (!questaoEditandoId && (questoesDaBateria?.length || 0) >= 10) {
        const boxFormulario = document.getElementById("boxFormularioQuestao");

        if (boxFormulario) {
          boxFormulario.innerHTML = `
            <div class="assunto">
              <div class="assunto" id="boxConcluirBateriaAdmin">
              </div>
            </div>
          `;
        }

        return;
      }

      box.innerHTML = `
        <label><b>Questão ${numeroQuestao}</b></label><br/>
        <textarea
          id="questaoEnunciado"
          placeholder="Enunciado"
          style="width:100%; min-height:7.5rem; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem;"
        ></textarea>

        ${
          tipo === "CERTO_ERRADO"
            ? `
              <div style="margin-top:0.9375rem;">
                <label style="display:block; margin-top:0.625rem; cursor:pointer;">
                  <input
                    type="radio"
                    name="gabarito_certo_errado"
                    value="C"
                    onchange="document.getElementById('questaoGabarito').value = 'C'"
                    style="margin-right:0.625rem;"
                  />
                  <b>CERTO</b>
                </label>

                <label style="display:block; margin-top:0.75rem; cursor:pointer;">
                  <input
                    type="radio"
                    name="gabarito_certo_errado"
                    value="E"
                    onchange="document.getElementById('questaoGabarito').value = 'E'"
                    style="margin-right:0.625rem;"
                  />
                  <b>ERRADO</b>
                </label>

                <input
                  id="questaoGabarito"
                  type="hidden"
                  value="C"
                />
              </div>
            `
            : `
              <div class="questao-editor-alternativas">

                ${letras.map(letra => `
                  <div class="questao-editor-alternativa">
                    <label><b>${letra})</b></label>

                    <textarea
                      id="alternativa_${letra}"
                      aria-label="Alternativa ${letra}"
                      placeholder="Alternativa ${letra}"
                      style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem;"
                    ></textarea>
                  </div>
                `).join("")}
              </div>

              <div class="questao-gabarito">
                <label><b>Gabarito</b></label><br/>
                <select
                  id="questaoGabarito"
                  style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem;"
                >
                  ${letras.map(letra => `
                    <option value="${letra}">${letra}</option>
                  `).join("")}
                </select>
              </div>
            `
        }

        <div class="questao-comentario">
          <label><b>Comentário</b></label><br/>
          <textarea
            id="questaoComentario"
            placeholder="Comentário"
            style="width:100%; min-height:8.75rem; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem;"
          ></textarea>
        </div>
      `;
      await QuestaoEditores.iniciar(box, dados || {});
      if (contextoInicial !== contextoCurso) return;
    };

    window.criarQuestaoManual = async function () {
      const contextoInicial = contextoCurso;
      if (!bateriaAtualId) {
        alert("Selecione uma bateria.");
        return;
      }

      if (!questaoEditandoId && questoesDaBateria.length >= 10) {
        alert("Esta bateria já possui 10 questões.");
        return;
      }

      const tipoQuestao = document.getElementById("questaoTipoQuestao").value;
      let conteudos;
      try { conteudos = QuestaoEditores.dados(); }
      catch (erro) { alert(erro.message); return; }
      const enunciado = conteudos.enunciado.trim();
      const gabarito = document.getElementById("questaoGabarito").value;
      const comentario = conteudos.comentario.trim();

      if (!enunciado) {
        alert("Digite o enunciado da questão.");
        return;
      }

      if (!comentario) {
        alert("Digite o comentário da questão.");
        return;
      }

      let letras = ["A", "B", "C", "D", "E"];

      if (tipoQuestao === "MULTIPLA_4") {
        letras = ["A", "B", "C", "D"];
      }

      if (tipoQuestao === "CERTO_ERRADO") {
        letras = ["C", "E"];
      }

      if (tipoQuestao !== "CERTO_ERRADO") {
        for (const letra of letras) {
          const textoAlt = conteudos.alternativas.find(a => a.letra === letra)?.texto.trim();

          if (!textoAlt) {
            alert(`Preencha a alternativa ${letra}.`);
            return;
          }
        }
      }

      try {
        const questaoOriginal = questaoEditandoId
          ? questoesDaBateria.find(q => q.id === questaoEditandoId)
          : null;

        let ordem = questaoOriginal
          ? questaoOriginal.ordem
          : questoesDaBateria.length + 1;

        const payloadQuestao = {
          bateria_id: bateriaAtualId,
          enunciado,
          enunciado_formato: conteudos.enunciado_formato,
          comentario_formato: conteudos.comentario_formato,
          tipo: tipoQuestao === "CERTO_ERRADO" ? "CERTO_ERRADO" : "MULTIPLA",
          tipo_questao: tipoQuestao,
          quantidade_alternativas: letras.length,
          gabarito,
          comentario,
          ...(questaoOriginal ? { ordem } : {}),
          ...(questaoOriginal ? {} : { ativo: true }),
          alternativas: tipoQuestao === "CERTO_ERRADO" ? [] : conteudos.alternativas
        };

        const questao = questaoEditandoId
          ? await apiPutAuth(`/questoes/${questaoEditandoId}`, payloadQuestao)
          : await apiPostAuth("/questoes", payloadQuestao);

        if (questao.erro) {
          alert(questao.erro);
          return;
        }

        ordem = questao.ordem;

        const estavaEditando = !!questaoEditandoId;
        const questaoEditadaId = questaoEditandoId;

        await carregarQuestoesDaBateria();
        if (contextoInicial !== contextoCurso) return;

        alert(
          estavaEditando
            ? `Questão ${ordem} atualizada com sucesso!`
            : `Questão ${ordem} salva com sucesso.`
        );

        questaoEditandoId = null;

        if (estavaEditando) {
          const boxFormulario = document.getElementById("boxFormularioQuestao");

          if (questoesDaBateria.length >= 10) {
            if (boxFormulario) {
              boxFormulario.innerHTML = `
                <div class="assunto">
                  Bateria concluída.
                </div>
              `;
            }

            const destino = document.getElementById(`cardQuestao_${questaoEditadaId}`);

            if (destino) {
              destino.scrollIntoView({
                behavior: "smooth",
                block: "start"
              });
            }

          } else {
            if (boxFormulario) {
              boxFormulario.innerHTML = `
                <label><b>Tipo da questão</b></label><br/>
                <select
                  id="questaoTipoQuestao"
                  onchange="renderizarCamposQuestaoCompleta(null, true)"
                  style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem;"
                >
                  <option value="MULTIPLA_5">Múltipla-escolha com 5 alternativas</option>
                  <option value="MULTIPLA_4">Múltipla-escolha com 4 alternativas</option>
                  <option value="CERTO_ERRADO">CERTO ou ERRADO</option>
                </select>

                <div id="camposQuestaoCompleta" style="margin-top:0.9375rem;"></div>

                <div style="margin-top:0.75rem; display:flex; gap:0.625rem; flex-wrap:wrap;">
                  <button class="btn" type="button" onclick="criarQuestaoManual()">
                    <span id="textoBotaoSalvarQuestao">Salvar questão</span>
                  </button>

                  <button
                    id="btnConcluirBateria"
                    class="btn"
                    type="button"
                    onclick="concluirBateriaQuestoes()"
                    style="display:none;"
                  >
                    Concluir bateria de questões
                  </button>
                </div>
              `;

              document.getElementById("questaoTipoQuestao").value = tipoQuestao;
              renderizarCamposQuestaoCompleta();

              const campoTipo = document.getElementById("questaoTipoQuestao");

              if (campoTipo) {
                campoTipo.scrollIntoView({
                  behavior: "smooth",
                  block: "start"
                });
              }
            }
          }

          return;
        }

        if (questoesDaBateria.length >= 10) {

          await apiPutAuth(`/baterias/${bateriaAtualId}/concluir`, {});
          await carregarBateriasDaAula();
          if (contextoInicial !== contextoCurso) return;

          const lista = document.getElementById("listaQuestoesBateria");

          if (lista) {
            lista.insertAdjacentHTML("beforeend", `
              <div
                class="assunto"
                id="boxBateriaConcluida"
                style="margin-top:1.25rem;"
              >
                <h3 style="margin-bottom:0.9375rem;">
                  Bateria concluída!
                </h3>

                <button
                  class="btn"
                  type="button"
                  onclick="voltarParaBaterias()"
                >
                  Fechar
                </button>
              </div>
            `);
          }

          setTimeout(() => {
            const boxFinal = document.getElementById("boxBateriaConcluida");

            if (boxFinal) {
              boxFinal.scrollIntoView({
                behavior: "smooth",
                block: "end"
              });
            }
          }, 100);

        } else {
          renderizarCamposQuestaoCompleta();

          document.getElementById("questaoTipoQuestao").scrollIntoView({
            behavior: "smooth",
            block: "start"
          });
        }

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao salvar questão: " + mensagemErroAula(err));
      }
    };

    window.concluirBateriaQuestoes = async function () {
      const contextoInicial = contextoCurso;
      if (!bateriaAtualId) {
        alert("Selecione uma bateria.");
        return;
      }

      try {
        const resposta = await apiPutAuth(`/baterias/${bateriaAtualId}/concluir`, {});

        if (resposta.erro) {
          alert(resposta.erro);
          return;
        }

        alert("Bateria concluída com sucesso!");

        await carregarBateriasDaAula();
        if (contextoInicial !== contextoCurso) return;

        boxConteudoAula.innerHTML = `
          <div class="assunto">
            Bateria concluída.

            <div style="margin-top:0.9375rem;">
              <button class="btn" type="button" onclick="voltarParaBaterias()">
                Voltar
              </button>
            </div>
          </div>
        `;

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao concluir bateria: " + mensagemErroAula(err));
      }
    };

    window.novaBateriaQuestoes = function () {
      btnQuestoes.click();
    };

    window.voltarParaBaterias = async function () {
      const contextoInicial = contextoCurso;
      boxConteudoAula.innerHTML = `
        <div class="assunto">

          <div style="margin-top:0.75rem;">
            <button class="btn" type="button" onclick="criarBateriaQuestoes()">
              Criar bateria de questões
            </button>
            <label class="btn" style="display:inline-block;cursor:pointer">
              Importar bateria de questões
              <input type="file" accept=".json,.zip,application/json,application/zip" style="position:absolute;width:1px;height:1px;opacity:0" onchange="importarBateriaQuestoes(this)">
            </label>
            <div id="statusImportacaoBateria" role="status" style="white-space:pre-wrap"></div>
          </div>

          <div id="listaBateriasAula" style="margin-top:0.9375rem;">
            Carregando baterias...
          </div>
        </div>
      `;

      await carregarBateriasDaAula();
      if (contextoInicial !== contextoCurso) return;
    };

    window.abrirTeoriaAula = async function (aulaId, titulo) {
      encerrarEditorTeoria();
      abrirConteudoAula(aulaId, titulo);
      document.querySelector("#areaConteudoAula h3").textContent = "Teoria em Texto";

      if (!aulaAtual) return;

      try {

        const materiais = await apiGetAuth(`/aulas/${aulaId}/materiais`);

        const textos = (materiais || []).filter(
          m => m.tipo === "TEXTO"
        );

        boxConteudoAula.innerHTML = `
          <div class="assunto">

            <div style="margin-top:0.75rem;">
              <button
                class="btn"
                type="button"
                onclick="novoTextoTeoria()"
              >
                Novo texto
              </button>

              <button
                class="btn"
                type="button"
                onclick="voltarAreaAssunto()"
                style="margin-left:0.625rem;"
              >
                Voltar
              </button>
            </div>

            <div id="listaTextosTeoria" style="margin-top:1.25rem;">
              ${
                textos.length === 0
                  ? "Nenhum texto criado ainda."
                  : textos.map(t => `
                      <div class="assunto">

                        <div style="
                          display:flex;
                          justify-content:space-between;
                          align-items:center;
                          gap:0.625rem;
                          flex-wrap:wrap;
                        ">

                          <div>
                            <b>${esc(t.titulo || "Texto sem título")}</b>
                          </div>

                          <button
                            class="btn"
                            type="button"
                            onclick="abrirEditarTexto(${t.id})"
                          >
                            Abrir / editar
                          </button>
                          <button class="btn" type="button" onclick="excluirTextoTeoria(${t.id})">
                            Excluir
                          </button>

                        </div>

                      </div>
                    `).join("")
              }
            </div>

          </div>
        `;

        setTimeout(() => {
          areaConteudoAula.scrollIntoView({
            behavior: "smooth",
            block: "start"
          });
        }, 100);

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao carregar textos: " + mensagemErroAula(err));
      }
    };

    window.abrirVideoAula = async function (aulaId, titulo) {

      abrirConteudoAula(aulaId, titulo);
      document.querySelector("#areaConteudoAula h3").textContent = "Resumo em Vídeo";

      if (!aulaAtual) return;

      try {
        const videos = await apiGetAuth(`/aulas/${aulaId}/videos`);

        boxConteudoAula.innerHTML = `
          <div class="assunto">

            <div style="margin-top:0.75rem;">
              <button class="btn" type="button" onclick="novoResumoVideo()">
                Novo vídeo
              </button>

              <button class="btn" type="button" onclick="voltarAreaAssunto()" style="margin-left:0.625rem;">
                Voltar
              </button>
            </div>

            <div id="listaVideosAula" style="margin-top:1.25rem;">
              ${
                !videos || videos.length === 0
                  ? "Nenhum vídeo criado ainda."
                  : videos.map(v => `
                      <div class="assunto">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.625rem; flex-wrap:wrap;">
                          <div>
                            <b>${v.titulo || "Vídeo sem título"}</b><br/>

                            <span style="opacity:.8;">
                              ${
                                String(v.provedor || "YOUTUBE").toUpperCase() === "CLOUDFLARE"
                                  ? `Cloudflare Stream — UID: ${v.cloudflare_uid || "Não informado"}`
                                  : `YouTube — ${v.url || "URL não informada"}`
                              }
                            </span>
                          </div>
                          <button class="btn" type="button" onclick="abrirEditarVideo(${v.id})">
                            Abrir / editar
                          </button>
                          <button class="btn" type="button" onclick="excluirResumoVideo(${v.id})">
                            Excluir
                          </button>
                        </div>
                      </div>
                    `).join("")
              }
            </div>

          </div>
        `;

        setTimeout(() => {
          areaConteudoAula.scrollIntoView({
            behavior: "smooth",
            block: "start"
          });
        }, 100);

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao carregar vídeos: " + mensagemErroAula(err));
      }
    };

    window.abrirQuestoesAula = async function (aulaId, titulo) {
      const contextoInicial = contextoCurso;
      abrirConteudoAula(aulaId, titulo);
      document.querySelector("#areaConteudoAula h3").textContent = "Questões";

      if (!aulaAtual) return;

      boxConteudoAula.innerHTML = `
        <div class="assunto">

          <div style="margin-top:0.75rem; display:flex; gap:0.625rem; flex-wrap:wrap;">
            <button class="btn" type="button" onclick="criarBateriaQuestoes()">
              Criar bateria de questões
            </button>
            <label class="btn" style="display:inline-block;cursor:pointer">
              Importar bateria de questões
              <input type="file" accept=".json,.zip,application/json,application/zip" style="position:absolute;width:1px;height:1px;opacity:0" onchange="importarBateriaQuestoes(this)">
            </label>
            <div id="statusImportacaoBateria" role="status" style="white-space:pre-wrap"></div>

            <button class="btn" type="button" onclick="voltarAreaAssunto()">
              Voltar
            </button>
          </div>

          <div id="listaBateriasAula" style="margin-top:0.9375rem;">
            Nenhuma bateria carregada.
          </div>
        </div>
      `;

      await carregarBateriasDaAula();
      if (contextoInicial !== contextoCurso) return;

      setTimeout(() => {
        areaConteudoAula.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }, 100);
    };

    window.excluirTextoTeoria = async function (materialId) {
      const contextoInicial = contextoCurso;
      if (!confirm("Deseja realmente excluir este texto?")) return;
      try {
        await apiDeleteAuth(`/materiais/${materialId}`);
        await abrirTeoriaAula(aulaAtual.id, aulaAtual.titulo);
        if (contextoInicial !== contextoCurso) return;
      } catch (err) {
        if (err === respostaAntiga) return;
        alert("Erro ao excluir texto: " + mensagemErroAula(err));
      }
    };

    window.excluirResumoVideo = async function (videoId) {
      const contextoInicial = contextoCurso;
      if (!confirm("Deseja realmente excluir este vídeo?")) return;
      try {
        await apiDeleteAuth(`/videos/${videoId}`);
        await abrirVideoAula(aulaAtual.id, aulaAtual.titulo);
        if (contextoInicial !== contextoCurso) return;
      } catch (err) {
        if (err === respostaAntiga) return;
        alert("Erro ao excluir vídeo: " + mensagemErroAula(err));
      }
    };

    window.novoTextoTeoria = function () {
      encerrarEditorTeoria();
      boxConteudoAula.innerHTML = `
        <div class="assunto">

          <input
            id="tituloTextoTeoria"
            type="text"
            placeholder="Título do texto"
            style="
              width:100%;
              padding:0.75rem;
              border:0.0625rem solid #ddd;
              border-radius:0.375rem;
              margin-bottom:0.75rem;
            "
          />

          <textarea
            id="textoTeoriaAula"
            placeholder="Digite a teoria..."
            style="
              width:100%;
              min-height:16.25rem;
              padding:0.75rem;
              border:0.0625rem solid #ddd;
              border-radius:0.375rem;
            "
          ></textarea>

          <div id="avisoEditorTeoria" role="status" style="margin-top:0.375rem;"></div>

          <div style="
            margin-top:0.9375rem;
            display:flex;
            gap:0.625rem;
            flex-wrap:wrap;
          ">

            <button
              class="btn"
              type="button"
              onclick="salvarNovoTextoTeoria()"
            >
              Concluir texto
            </button>

            <button
              class="btn"
              type="button"
              onclick="voltarParaListaTextos()"
            >
              Descartar e voltar
            </button>

          </div>

        </div>
      `;
      const campo = document.getElementById("textoTeoriaAula");
      const botaoSalvar = boxConteudoAula.querySelector("button[onclick='salvarNovoTextoTeoria()']");
      if (botaoSalvar) botaoSalvar.disabled = true;
      const contexto = contextoCurso;
      TeoriaEditor.iniciar(campo, "")
        .catch(erro => {
          if (contexto !== contextoCurso) return;
          document.getElementById("avisoEditorTeoria").textContent =
            `${erro.message} O cadastro em texto simples continua disponível.`;
        })
        .finally(() => { if (botaoSalvar) botaoSalvar.disabled = false; });
    };

    window.salvarNovoTextoTeoria = async function () {

      const titulo = document.getElementById("tituloTextoTeoria").value.trim();

      if (!TeoriaEditor.pronto(document.getElementById("textoTeoriaAula"))) { alert("Aguarde a importação das imagens."); return; }
      const { conteudo: texto, conteudo_formato } = TeoriaEditor.conteudo(
        document.getElementById("textoTeoriaAula")
      );

      if (!titulo) {
        alert("Informe o título do texto.");
        return;
      }

      if (!texto.trim()) {
        alert("Digite o conteúdo do texto.");
        return;
      }

      try {

        const resposta = await apiPostAuth("/materiais", {
          aula_id: aulaAtual.id,
          tipo: "TEXTO",
          titulo,
          conteudo: texto,
          conteudo_formato,
          url: null,
          ativo: true
        });

        if (resposta.erro) {
          alert(resposta.erro);
          return;
        }

        alert("Texto salvo com sucesso.");

        abrirTeoriaAula(aulaAtual.id, aulaAtual.titulo);

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao salvar texto: " + mensagemErroAula(err));
      }
    };

    window.abrirEditarTexto = async function (materialId) {
      const contextoInicial = contextoCurso;

      try {

        const materiais = await apiGetAuth(`/aulas/${aulaAtual.id}/materiais`);

        const material = materiais.find(m => m.id === materialId);

        if (!material) {
          alert("Texto não encontrado.");
          return;
        }

        encerrarEditorTeoria();
        boxConteudoAula.innerHTML = `
          <div class="assunto">

            <h4>📄 Editar Texto</h4>

            <input
              id="tituloTextoTeoria"
              type="text"
              style="
                width:100%;
                padding:0.75rem;
                border:0.0625rem solid #ddd;
                border-radius:0.375rem;
                margin-bottom:0.75rem;
              "
            />

            <textarea
              id="textoTeoriaAula"
              style="
                width:100%;
                min-height:16.25rem;
                padding:0.75rem;
                border:0.0625rem solid #ddd;
                border-radius:0.375rem;
              "
            ></textarea>

            <div id="avisoEditorTeoria" role="status" style="margin-top:0.375rem;"></div>
            ${material.conteudo_formato === "html_v1" ? "" : `
              <button class="btn" type="button" onclick="converterTextoLegadoParaHtml()">
                Converter explicitamente para editor visual
              </button>`}

            <div style="
              margin-top:0.9375rem;
              display:flex;
              gap:0.625rem;
              flex-wrap:wrap;
            ">

              <button
                class="btn"
                type="button"
                onclick="salvarEdicaoTexto(${material.id}, ${material.ordem})"
              >
                Concluir edição de texto
              </button>

              <button
                class="btn"
                type="button"
                onclick="voltarParaListaTextos()"
              >
                Descartar alterações e voltar
              </button>

            </div>

          </div>
        `;

        document.getElementById("tituloTextoTeoria").value = material.titulo || "";
        const campo = document.getElementById("textoTeoriaAula");
        campo.value = material.conteudo || "";
        if (material.conteudo_formato === "html_v1") {
          campo.readOnly = true;
          const botaoSalvar = boxConteudoAula.querySelector("button[onclick^='salvarEdicaoTexto']");
          if (botaoSalvar) botaoSalvar.disabled = true;
          try {
            await TeoriaEditor.iniciar(campo, material.conteudo);
            if (contextoInicial !== contextoCurso) return;
            campo.readOnly = false;
            if (botaoSalvar) botaoSalvar.disabled = false;
          } catch (erro) {
            if (contextoInicial !== contextoCurso) return;
            document.getElementById("avisoEditorTeoria").textContent =
              `${erro.message} A edição deste HTML permanece bloqueada para evitar perda de formatação.`;
          }
        }

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao abrir texto.");
      }
    };

    window.converterTextoLegadoParaHtml = async function () {
      const contextoInicial = contextoCurso;
      const campo = document.getElementById("textoTeoriaAula");
      if (!campo || !confirm("Converter este texto puro para HTML? A alteração só será salva ao concluir a edição.")) return;
      const botaoSalvar = boxConteudoAula.querySelector("button[onclick^='salvarEdicaoTexto']");
      campo.readOnly = true;
      if (botaoSalvar) botaoSalvar.disabled = true;
      try {
        await TeoriaEditor.iniciar(campo, TeoriaEditor.legadoParaHtml(campo.value));
        if (contextoInicial !== contextoCurso) return;
        const botao = boxConteudoAula.querySelector("button[onclick='converterTextoLegadoParaHtml()']");
        if (botao) botao.remove();
      } catch (erro) {
        if (contextoInicial !== contextoCurso) return;
        document.getElementById("avisoEditorTeoria").textContent = erro.message;
      } finally {
        campo.readOnly = false;
        if (botaoSalvar) botaoSalvar.disabled = false;
      }
    };

    window.salvarEdicaoTexto = async function (materialId, ordem) {

      const titulo = document.getElementById("tituloTextoTeoria").value.trim();

      const campo = document.getElementById("textoTeoriaAula");
      if (campo.readOnly) return;
      if (!TeoriaEditor.pronto(campo)) { alert("Aguarde a importação das imagens."); return; }
      const { conteudo: texto, conteudo_formato } = TeoriaEditor.conteudo(campo);

      if (!titulo) {
        alert("Informe o título do texto.");
        return;
      }

      if (!texto) {
        alert("Digite o conteúdo.");
        return;
      }

      try {

        await apiPutAuth(`/materiais/${materialId}`, {
          aula_id: aulaAtual.id,
          tipo: "TEXTO",
          titulo,
          conteudo: texto,
          conteudo_formato,
          url: null,
          ordem
        });

        alert("Texto atualizado com sucesso.");

        abrirTeoriaAula(aulaAtual.id, aulaAtual.titulo);

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao atualizar texto: " + mensagemErroAula(err));
      }
    };

    window.voltarAreaAssunto = function () {
      encerrarEditorTeoria();
      areaConteudoAula.style.display = "none";
    };

    window.voltarParaListaTextos = function () {

      if (!aulaAtual) return;

      abrirTeoriaAula(aulaAtual.id, aulaAtual.titulo);
    };


    window.novoResumoVideo = function () {
      boxConteudoAula.innerHTML = `
        <div class="assunto">

          <input
            id="tituloVideoAula"
            type="text"
            placeholder="Título do vídeo"
            style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem; margin-bottom:0.75rem;"
          />

          <label for="provedorVideoAula" style="display:block; margin-bottom:0.375rem;">
            Provedor do vídeo
          </label>

          <select
            id="provedorVideoAula"
            onchange="alternarCamposVideo()"
            style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem; margin-bottom:0.75rem;"
          >
            <option value="YOUTUBE">YouTube</option>
            <option value="CLOUDFLARE">Cloudflare Stream</option>
          </select>

          <div id="campoUrlVideoAula">
            <input
              id="urlVideoAula"
              type="text"
              placeholder="URL do vídeo do YouTube"
              style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem;"
            />
          </div>

          <div id="campoCloudflareVideoAula" style="display:none;">
            <input
              id="uidCloudflareVideoAula"
              type="text"
              placeholder="UID do vídeo no Cloudflare Stream"
              style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem;"
            />
          </div>

          <div style="margin-top:0.9375rem; display:flex; gap:0.625rem; flex-wrap:wrap;">
            <button class="btn" type="button" onclick="salvarNovoResumoVideo()">
              Concluir vídeo
            </button>

            <button class="btn" type="button" onclick="voltarParaListaVideos()">
              Descartar e voltar
            </button>
          </div>
        </div>
      `;
    };


    window.alternarCamposVideo = function () {
      const provedor = document.getElementById("provedorVideoAula").value;

      document.getElementById("campoUrlVideoAula").style.display =
        provedor === "YOUTUBE" ? "block" : "none";

      document.getElementById("campoCloudflareVideoAula").style.display =
        provedor === "CLOUDFLARE" ? "block" : "none";
    };


    window.salvarNovoResumoVideo = async function () {
      const titulo = document.getElementById("tituloVideoAula").value.trim();
      const provedor = document.getElementById("provedorVideoAula").value;

      const url = provedor === "YOUTUBE"
        ? document.getElementById("urlVideoAula").value.trim()
        : "";

      const cloudflare_uid = provedor === "CLOUDFLARE"
        ? document.getElementById("uidCloudflareVideoAula").value.trim()
        : null;

      if (!titulo) {
        alert("Informe o título do vídeo.");
        return;
      }

      if (provedor === "YOUTUBE" && !url) {
        alert("Informe a URL do vídeo do YouTube.");
        return;
      }

      if (provedor === "CLOUDFLARE" && !cloudflare_uid) {
        alert("Informe o UID do vídeo no Cloudflare Stream.");
        return;
      }

      try {
        const resposta = await apiPostAuth("/videos", {
          aula_id: aulaAtual.id,
          titulo,
          url,
          provedor,
          cloudflare_uid,
          duracao_segundos: 0,
          transcricao: null,
          ativo: true
        });

        if (resposta.erro) {
          alert(resposta.erro);
          return;
        }

        alert("Vídeo salvo com sucesso.");
        abrirVideoAula(aulaAtual.id, aulaAtual.titulo);

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao salvar vídeo: " + mensagemErroAula(err));
      }
    };


    window.abrirEditarVideo = async function (videoId) {
      try {
        const videos = await apiGetAuth(`/aulas/${aulaAtual.id}/videos`);
        const video = videos.find(v => v.id === videoId);

        if (!video) {
          alert("Vídeo não encontrado.");
          return;
        }

        const provedor = String(video.provedor || "YOUTUBE").toUpperCase();

        boxConteudoAula.innerHTML = `
          <div class="assunto">
            <h4>🎥 Editar Vídeo</h4>

            <input
              id="tituloVideoAula"
              type="text"
              style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem; margin-bottom:0.75rem;"
            />

            <label for="provedorVideoAula" style="display:block; margin-bottom:0.375rem;">
              Provedor do vídeo
            </label>

            <select
              id="provedorVideoAula"
              onchange="alternarCamposVideo()"
              style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem; margin-bottom:0.75rem;"
            >
              <option value="YOUTUBE">YouTube</option>
              <option value="CLOUDFLARE">Cloudflare Stream</option>
            </select>

            <div id="campoUrlVideoAula">
              <input
                id="urlVideoAula"
                type="text"
                placeholder="URL do vídeo do YouTube"
                style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem;"
              />
            </div>

            <div id="campoCloudflareVideoAula" style="display:none;">
              <input
                id="uidCloudflareVideoAula"
                type="text"
                placeholder="UID do vídeo no Cloudflare Stream"
                style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem;"
              />
            </div>

            <div style="margin-top:0.9375rem; display:flex; gap:0.625rem; flex-wrap:wrap;">
              <button
                class="btn"
                type="button"
                onclick="salvarEdicaoVideo(${video.id}, ${video.ordem})"
              >
                Concluir edição de vídeo
              </button>

              <button
                class="btn"
                type="button"
                onclick="voltarParaListaVideos()"
              >
                Descartar alterações e voltar
              </button>
            </div>
          </div>
        `;

        document.getElementById("tituloVideoAula").value = video.titulo || "";
        document.getElementById("provedorVideoAula").value = provedor;
        document.getElementById("urlVideoAula").value = video.url || "";
        document.getElementById("uidCloudflareVideoAula").value =
          video.cloudflare_uid || "";

        alternarCamposVideo();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao abrir vídeo.");
      }
    };


    window.salvarEdicaoVideo = async function (videoId, ordem) {
      const titulo = document.getElementById("tituloVideoAula").value.trim();
      const provedor = document.getElementById("provedorVideoAula").value;

      const url = provedor === "YOUTUBE"
        ? document.getElementById("urlVideoAula").value.trim()
        : "";

      const cloudflare_uid = provedor === "CLOUDFLARE"
        ? document.getElementById("uidCloudflareVideoAula").value.trim()
        : null;

      if (!titulo) {
        alert("Informe o título do vídeo.");
        return;
      }

      if (provedor === "YOUTUBE" && !url) {
        alert("Informe a URL do vídeo do YouTube.");
        return;
      }

      if (provedor === "CLOUDFLARE" && !cloudflare_uid) {
        alert("Informe o UID do vídeo no Cloudflare Stream.");
        return;
      }

      try {
        const resposta = await apiPutAuth(`/videos/${videoId}`, {
          aula_id: aulaAtual.id,
          titulo,
          url,
          provedor,
          cloudflare_uid,
          ordem
        });

        if (resposta.erro) {
          alert(resposta.erro);
          return;
        }

        alert("Vídeo atualizado com sucesso.");
        abrirVideoAula(aulaAtual.id, aulaAtual.titulo);

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao atualizar vídeo: " + mensagemErroAula(err));
      }
    };

    window.voltarParaListaVideos = function () {
      if (!aulaAtual) return;
      abrirVideoAula(aulaAtual.id, aulaAtual.titulo);
    };

    btnEditarCurso.addEventListener("click", () => {
      if (!cursoAtual) { alert("Ative um curso antes de editar."); return; }
      GestaoCursos.editar(cursoAtual.id, curso => {
        if (cursoAtual?.id === curso.id) cursoAtual.nome = curso.nome;
      });
    });

    btnDuplicarCurso.addEventListener("click", async () => {
      const cursoId = cursoExistenteSelect.value;

      if (!cursoId) {
        alert("Selecione um curso para duplicar.");
        return;
      }

      const nomeCurso =
        cursoExistenteSelect.options[
          cursoExistenteSelect.selectedIndex
        ].text;

      const novoNome = prompt(
        "Informe o nome do novo curso:",
        `Cópia de ${nomeCurso}`
      );

      if (!novoNome || !novoNome.trim()) {
        return;
      }

      const ok = confirm(
        "Deseja duplicar este curso?\n\n" +
        `Curso de origem: ${nomeCurso}\n` +
        `Novo curso: ${novoNome.trim()}\n\n` +
        "Todo o conteúdo será copiado para um novo curso independente."
      );

      if (!ok) return;

      try {
        msgCurso.textContent =
          "Duplicando curso. Aguarde...";

        msgCurso.style.color = "";

        const resultado = await apiPostAuth(
          `/admin/cursos/${cursoId}/duplicar`,
          {
            novo_nome: novoNome.trim()
          }
        );

        const contexto = ativarCurso({id: resultado.novo_curso_id, nome: resultado.novo_curso_nome, ativo: true});
        await carregarDisciplinasDoCurso();
        if (contexto !== contextoCurso) return;
        await carregarConfigPublicaCurso();
        if (contexto !== contextoCurso) return;
        try {
          await carregarCursosExistentes(resultado.novo_curso_id);
          if (contexto !== contextoCurso) return;
          cursoExistenteSelect.value = String(resultado.novo_curso_id);
        } catch (err) {
          if (err === respostaAntiga) return;
          console.error(err);
          msgCurso.textContent = `Curso duplicado com sucesso: ${resultado.novo_curso_nome} (ID ${resultado.novo_curso_id}). Não foi possível atualizar a lista; recarregue a página. Não repita a duplicação.`;
          msgCurso.style.color = "#8a1f1f";
          return;
        }

        msgCurso.textContent =
          `Curso duplicado com sucesso: ${resultado.novo_curso_nome}`;

        msgCurso.style.color = "#2f5e46";

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);

        const mensagem =
          String(err?.message || "");

        if (
          mensagem.includes(
            "Já existe um curso com este nome"
          )
        ) {
          msgCurso.textContent =
            "Já existe um curso com este nome.";
        } else {
          let detalhe = mensagem;
          try { detalhe = JSON.parse(mensagem).detail || mensagem; } catch (_) {}
          msgCurso.textContent = "Erro ao duplicar curso: " + (typeof detalhe === "string" ? detalhe : "Verifique os dados enviados.");
        }

        msgCurso.style.color = "#8a1f1f";
      }
    });

    btnExcluirCurso.addEventListener("click", async () => {
      const cursoId = cursoExistenteSelect.value;

      if (!cursoId) {
        alert("Selecione um curso para excluir.");
        return;
      }

      const nomeCurso =
        cursoExistenteSelect.options[
          cursoExistenteSelect.selectedIndex
        ].text;

      const ok = confirm(
        `Tem certeza que deseja excluir o curso?\n\n` +
        `${nomeCurso}\n\n` +
        `A exclusão apenas retira o curso do painel, sem apagar seu conteúdo. Cursos com vínculos acadêmicos ou financeiros não podem ser excluídos; utilize Desativar venda.`
      );

      if (!ok) return;

      try {
        await apiDeleteAuth(`/cursos/${cursoId}`);

        ativarCurso(null);
        msgCurso.textContent = "Curso excluído do painel. Seu conteúdo foi preservado.";
        msgCurso.style.color = "#2f5e46";
        disciplinasDoCurso = [];

        renderizarDisciplinas();

        boxDisciplinas.style.display = "none";
        boxConteudo.style.display = "none";
        boxConfigPublicaCurso.style.display = "none";

        btnPublicarCurso.style.display = "none";
        btnRetirarCursoVenda.style.display = "none";

        cursoDescricaoPublica.value = "";
        valor4Meses.value = "";
        valor8Meses.value = "";
        valor12Meses.value = "";
        msgConfigPublicaCurso.textContent = "";

        cursoNome.disabled = false;
        cursoNome.value = "";

        cursoExistenteSelect.value = "";

        await carregarCursosExistentes();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);

        alert(
          "Erro ao excluir curso: " +
          mensagemErroAula(err)
        );
      }
    });

    window.trabalharNestaDisciplina = async function (disciplinaId) {
      const contextoInicial = contextoCurso;

      limparAreaCopiaAssunto();

      disciplinaAtualId = disciplinaId;

      const disciplina = disciplinasDoCurso.find(
        d => d.id === disciplinaId
      );

      if (disciplina) {
        tituloDisciplinaSelecionada.textContent = disciplina.nome;
      }

      areaAssuntos.style.display = "block";

      areaAulas.style.display = "none";
      areaConteudoAula.style.display = "none";
      listaAulas.innerHTML = "";
      boxConteudoAula.innerHTML = "";

      await carregarAssuntosDaDisciplina(disciplinaId);
      if (contextoInicial !== contextoCurso) return;

      areaAssuntos.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });

    };

    window.moverDisciplina = async function (disciplinaId, direcao) {
      const index = disciplinasDoCurso.findIndex(d => d.id === disciplinaId);

      if (index === -1) return;

      const novoIndex = index + direcao;

      if (novoIndex < 0 || novoIndex >= disciplinasDoCurso.length) return;

      const novaLista = [...disciplinasDoCurso];

      const [itemMovido] = novaLista.splice(index, 1);
      novaLista.splice(novoIndex, 0, itemMovido);

      try {
        for (let i = 0; i < novaLista.length; i++) {
          const d = novaLista[i];

          await apiPutAuth(`/disciplinas-proprias/${d.id}`, {
            nome: d.nome,
            ativo: d.ativo,
            ordem: i + 1
          });
        }

        disciplinasDoCurso = novaLista.map((d, i) => ({
          ...d,
          ordem: i + 1
        }));

        renderizarDisciplinas();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao alterar a ordem da disciplina.");
      }
    };

    window.moverAssunto = async function (assuntoId, direcao) {
      const index = assuntosDaDisciplina.findIndex(a => a.id === assuntoId);

      if (index === -1) return;

      const novoIndex = index + direcao;

      if (novoIndex < 0 || novoIndex >= assuntosDaDisciplina.length) return;

      const novaLista = [...assuntosDaDisciplina];

      const [itemMovido] = novaLista.splice(index, 1);
      novaLista.splice(novoIndex, 0, itemMovido);

      try {
        for (let i = 0; i < novaLista.length; i++) {
          const a = novaLista[i];

          await apiPutAuth(`/assuntos-proprios/${a.id}`, {
            nome: a.nome,
            descricao: a.descricao || null,
            ativo: a.ativo,
            ordem: i + 1
          });
        }

        assuntosDaDisciplina = novaLista.map((a, i) => ({
          ...a,
          ordem: i + 1
        }));

        renderizarAssuntos();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao alterar a ordem do assunto.");
      }
    };

    window.editarTituloBateria = async function (bateriaId, tituloAtual, ordem) {
      const novoTitulo = prompt("Editar título da bateria:", tituloAtual);

      if (!novoTitulo || !novoTitulo.trim()) return;

      try {
        const atualizada = await apiPutAuth(`/baterias/${bateriaId}`, {
          aula_id: aulaAtual.id,
          titulo: novoTitulo.trim(),
          ordem
        });

        bateriasDaAula = bateriasDaAula.map(b =>
          b.id === bateriaId ? { ...b, titulo: atualizada.titulo } : b
        );

        renderizarBaterias();

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao editar título da bateria: " + mensagemErroAula(err));
      }
    };

    window.editarQuestao = async function (questaoId) {
      const contextoInicial = contextoCurso;
      const questao = questoesDaBateria.find(q => q.id === questaoId);

      if (!questao) {
        alert("Questão não encontrada.");
        return;
      }

      questaoEditandoId = questao.id;

      const boxFormulario = document.getElementById("boxFormularioQuestao");

      boxFormulario.innerHTML = `
        <label><b>Tipo da questão</b></label><br/>
        <select
          id="questaoTipoQuestao"
          onchange="renderizarCamposQuestaoCompleta(null, true)"
          style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem;"
        >
          <option value="MULTIPLA_5">Múltipla-escolha com 5 alternativas</option>
          <option value="MULTIPLA_4">Múltipla-escolha com 4 alternativas</option>
          <option value="CERTO_ERRADO">CERTO ou ERRADO</option>
        </select>

        <div id="camposQuestaoCompleta" style="margin-top:0.9375rem;"></div>

        <div style="margin-top:0.75rem; display:flex; gap:0.625rem; flex-wrap:wrap;">
          <button class="btn" type="button" onclick="criarQuestaoManual()">
            <span id="textoBotaoSalvarQuestao">Salvar edição</span>
          </button>

          <button
            class="btn"
            type="button"
            onclick="descartarEdicaoQuestao(${questao.id})"
          >
            Descartar e fechar edição
          </button>

        </div>
      `;

      document.getElementById("questaoTipoQuestao").value = questao.tipo_questao || "MULTIPLA_5";

      const abertura = renderizarCamposQuestaoCompleta(questao);

      document.getElementById("questaoGabarito").value = questao.gabarito || "A";

      const radio = document.querySelector(`input[name="gabarito_certo_errado"][value="${questao.gabarito}"]`);
      if (radio) radio.checked = true;
      await abertura;
      if (contextoInicial !== contextoCurso) return;

      document.getElementById("questaoTipoQuestao").scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    };

    window.excluirQuestao = async function (questaoId) {
      const contextoInicial = contextoCurso;
      const ok = confirm("Deseja realmente excluir esta questão?");

      if (!ok) return;

      try {
        await apiDeleteAuth(`/questoes/${questaoId}`);

        alert("Questão excluída com sucesso!");

        questaoEditandoId = null;

        await carregarQuestoesDaBateria();
        if (contextoInicial !== contextoCurso) return;

        const boxFormulario = document.getElementById("boxFormularioQuestao");

        if (boxFormulario && questoesDaBateria.length < 10) {
          boxFormulario.innerHTML = `
            <label><b>Tipo da questão</b></label><br/>
            <select
              id="questaoTipoQuestao"
              onchange="renderizarCamposQuestaoCompleta(null, true)"
              style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem;"
            >
              <option value="MULTIPLA_5">Múltipla-escolha com 5 alternativas</option>
              <option value="MULTIPLA_4">Múltipla-escolha com 4 alternativas</option>
              <option value="CERTO_ERRADO">CERTO ou ERRADO</option>
            </select>

            <div id="camposQuestaoCompleta" style="margin-top:0.9375rem;"></div>

            <div style="margin-top:0.75rem; display:flex; gap:0.625rem; flex-wrap:wrap;">
              <button class="btn" type="button" onclick="criarQuestaoManual()">
                <span id="textoBotaoSalvarQuestao">Salvar questão</span>
              </button>
            </div>
          `;

          document.getElementById("questaoTipoQuestao").value =
            tipoQuestaoAtual || "MULTIPLA_5";

          renderizarCamposQuestaoCompleta();

          document.getElementById("questaoTipoQuestao").scrollIntoView({
            behavior: "smooth",
            block: "start"
          });
        }

      } catch (err) {
        if (err === respostaAntiga) return;
        console.error(err);
        alert("Erro ao excluir questão: " + mensagemErroAula(err));
      }
    };

    window.alternarComentarioQuestao = function (questaoId) {
      const box = document.getElementById(`comentarioQuestao_${questaoId}`);
      const btn = document.getElementById(`btnComentarioQuestao_${questaoId}`);
      const questao = questoesDaBateria.find(q => q.id === questaoId);
      if (!box || !btn || !questao) return;
      if (box.dataset.aberto === "true") {
        const molde = document.createElement("template");
        if (questao.comentario_formato === "html_v1") molde.innerHTML = DOMPurify.sanitize(questao.comentario);
        const texto = questao.comentario_formato === "html_v1" ? molde.content.textContent : questao.comentario;
        box.textContent = texto.slice(0,250) + "...";
        box.dataset.aberto = "false";
        btn.textContent = "Visualizar comentário";
      } else {
        box.innerHTML = QuestaoConteudo.renderizar(questao.comentario, questao.comentario_formato, bateriaAtualId, true);
        box.dataset.aberto = "true";
        btn.textContent = "Ocultar comentário";
      }
    };

    window.descartarEdicaoQuestao = function (questaoId) {
      questaoEditandoId = null;

      const boxFormulario = document.getElementById("boxFormularioQuestao");

      if (!boxFormulario) return;

      if (questoesDaBateria.length >= 10) {
        boxFormulario.innerHTML = `
          <div class="assunto">
            Bateria concluída.
          </div>
        `;

        const card = document.getElementById(`cardQuestao_${questaoId}`);

        if (card) {
          card.scrollIntoView({
            behavior: "smooth",
            block: "start"
          });
        }

        return;
      }

      boxFormulario.innerHTML = `
        <label><b>Tipo da questão</b></label><br/>
        <select
          id="questaoTipoQuestao"
          onchange="renderizarCamposQuestaoCompleta(null, true)"
          style="width:100%; padding:0.75rem; border:0.0625rem solid #ddd; border-radius:0.375rem;"
        >
          <option value="MULTIPLA_5">Múltipla-escolha com 5 alternativas</option>
          <option value="MULTIPLA_4">Múltipla-escolha com 4 alternativas</option>
          <option value="CERTO_ERRADO">CERTO ou ERRADO</option>
        </select>

        <div id="camposQuestaoCompleta" style="margin-top:0.9375rem;"></div>

        <div style="margin-top:0.75rem; display:flex; gap:0.625rem; flex-wrap:wrap;">
          <button class="btn" type="button" onclick="criarQuestaoManual()">
            <span id="textoBotaoSalvarQuestao">Salvar questão</span>
          </button>
        </div>
      `;

      document.getElementById("questaoTipoQuestao").value =
        tipoQuestaoAtual || "MULTIPLA_5";

      renderizarCamposQuestaoCompleta();
      const campoTipo = document.getElementById("questaoTipoQuestao");

      if (campoTipo) {
        campoTipo.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }
    };


    function bloquearConfigPublicaCurso() {
      cursoDescricaoPublica.disabled = true;
      DescricaoPublicaEditor.bloquear(true);
      valor4Meses.disabled = true;
      valor8Meses.disabled = true;
      valor12Meses.disabled = true;

      btnEditarConfigPublicaCurso.disabled = false;
      btnEditarConfigPublicaCurso.style.opacity = "1";

      btnSalvarConfigPublicaCurso.disabled = true;
      btnSalvarConfigPublicaCurso.style.opacity = ".45";
    }

    function liberarEdicaoConfigPublicaCurso() {
      cursoDescricaoPublica.disabled = false;
      DescricaoPublicaEditor.bloquear(false);
      valor4Meses.disabled = false;
      valor8Meses.disabled = false;
      valor12Meses.disabled = false;

      btnEditarConfigPublicaCurso.disabled = true;
      btnEditarConfigPublicaCurso.style.opacity = ".45";

      btnSalvarConfigPublicaCurso.disabled = false;
      btnSalvarConfigPublicaCurso.style.opacity = "1";
      atualizarConfirmacaoPrecos();
    }

    [valor4Meses, valor8Meses, valor12Meses].forEach(campo => {
      campo.addEventListener("input", atualizarConfirmacaoPrecos);
    });

    window.addEventListener("curso-importado", async event => {
      await carregarCursosExistentes(event.detail.curso_id);
      cursoExistenteSelect.value = String(event.detail.curso_id);
      btnUsarCursoExistente.click();
    });
    carregarCursosExistentes().catch(console.error);

})();
