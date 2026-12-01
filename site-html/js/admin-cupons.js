(async function () {

  if (!(await requireAdmin())) return;

  const quantidadeCupons =
    document.getElementById(
      "quantidadeCupons"
    );

  const btnGerarCupons =
    document.getElementById(
      "btnGerarCupons"
    );

  const msgGerarCupons =
    document.getElementById(
      "msgGerarCupons"
    );

  const tituloCuponsDisponiveis =
    document.getElementById(
        "tituloCuponsDisponiveis"
    );

  const listaResultadoBuscaCupom =
    document.getElementById(
        "listaResultadoBuscaCupom"
    );

  const areaCuponsDisponiveis =
    document.getElementById(
        "areaCuponsDisponiveis"
    );

  const btnLocalizarCupom =
    document.getElementById(
      "btnLocalizarCupom"
    );

  const boxBuscaCupom =
    document.getElementById(
      "boxBuscaCupom"
    );

  const buscaCupom =
    document.getElementById(
      "buscaCupom"
    );

  const listaCuponsDisponiveis =
    document.getElementById(
        "listaCuponsDisponiveis"
    );

  const tituloCuponsAtribuidos =
    document.getElementById(
      "tituloCuponsAtribuidos"
    );

  const areaCuponsAtribuidos =
    document.getElementById(
      "areaCuponsAtribuidos"
    );

  const listaCuponsAtribuidos =
    document.getElementById(
      "listaCuponsAtribuidos"
    );

  let cuponsCarregados = [];
  let vendedoresCarregados = [];
  let estadoDados = "carregando";
  let sequenciaCarga = 0;

  function mensagemErro(err) {
    const texto = String(err?.message || "Falha de comunicação. Tente novamente.");
    const inicio = texto.indexOf("{");
    if (inicio >= 0) {
      try {
        const detalhe = JSON.parse(texto.slice(inicio)).detail;
        if (typeof detalhe === "string") return detalhe;
      } catch (_) {}
    }
    return texto;
  }

  async function comPrazo(promise) {
    let timer;
    try {
      return await Promise.race([promise, new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("O carregamento demorou demais. Tente novamente.")), 30000);
      })]);
    } finally { clearTimeout(timer); }
  }

  function renderizarPesquisa() {
    buscaCupom.value = buscaCupom.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
    const termo = buscaCupom.value.trim();
    if (!termo) { listaResultadoBuscaCupom.innerHTML = ""; return; }
    if (estadoDados !== "pronto") {
      listaResultadoBuscaCupom.innerHTML = estadoDados === "carregando"
        ? "<p>Carregando cupons...</p>" : "<p>Não foi possível carregar os cupons. Tente novamente.</p>";
      return;
    }
    const filtrados = cuponsCarregados.filter(c => String(c.codigo || "").toUpperCase().includes(termo));
    listaResultadoBuscaCupom.innerHTML = filtrados.length
      ? filtrados.map(montarHtmlCupom).join("") : "<p>Nenhum cupom encontrado.</p>";
  }


  async function carregarDados() {
    const sequencia = ++sequenciaCarga;
    estadoDados = "carregando";
    listaCuponsDisponiveis.innerHTML = listaCuponsAtribuidos.innerHTML = "<p>Carregando cupons...</p>";
    renderizarPesquisa();
    try {
      const [
        cupons,
        vendedores
      ] = await comPrazo(Promise.all([
        apiGetAuth(
          "/admin/cupons-desconto"
        ),
        apiGetAuth(
          "/admin/vendedores"
        )
      ]));
      if (sequencia !== sequenciaCarga) return false;
      if (!Array.isArray(cupons) || !Array.isArray(vendedores)) throw new Error("Resposta inválida ao carregar cupons.");

      cuponsCarregados =
        [...(cupons || [])];

      vendedoresCarregados =
        [...(vendedores || [])]
          .sort(
            (a, b) =>
              String(a.nome || "")
                .localeCompare(
                  String(b.nome || ""),
                  "pt-BR",
                  {
                    sensitivity: "base"
                  }
                )
          );

      estadoDados = "pronto";
      renderizarCupons(cuponsCarregados);
      renderizarPesquisa();
      if (modalBuscaAtribuidos.open) renderizarBuscaAtribuidos();
      return true;

    } catch (err) {
      if (sequencia !== sequenciaCarga) return false;
      console.error(err);
      estadoDados = "erro";
      cuponsCarregados = []; vendedoresCarregados = [];
      const mensagem = `<div class="assunto">Erro ao carregar cupons: ${escapeHtml(mensagemErro(err))}</div>`;
      listaCuponsDisponiveis.innerHTML = listaCuponsAtribuidos.innerHTML = mensagem;
      renderizarPesquisa();
      if (modalBuscaAtribuidos.open) renderizarBuscaAtribuidos();
      return false;
    }
  }


  function obterNomeVendedor(
    vendedorId
  ) {
    if (!vendedorId) {
      return "Sem vínculo";
    }

    const vendedor =
      vendedoresCarregados.find(
        v => v.id === vendedorId
      );

    return vendedor
      ? vendedor.nome
      : "Vendedor não encontrado";
  }


  function montarHtmlCupom(cupom) {
    const vinculado =
        cupom.vendedor_id !== null;

    const nomeVendedor =
        obterNomeVendedor(
        cupom.vendedor_id
        );

    return `
        <div
        class="assunto"
        style="
            ${vinculado ? "opacity:.60;" : ""}
            ${!cupom.ativo ? "filter:grayscale(1);" : ""}
        "
        >

        <div
            style="
            display:flex;
            justify-content:space-between;
            align-items:center;
            gap:0.75rem;
            flex-wrap:wrap;
            "
        >

            <div>
            <b>
                ${escapeHtml(cupom.codigo)}
            </b>

            <br/>

            <span style="opacity:.85;">
                Desconto:
                ${cupom.percentual_desconto}%
                <br/>

                Parceiro/vendedor:
                ${escapeHtml(nomeVendedor)}
                <br/>

                Status:
                ${
                cupom.ativo
                    ? "Ativo"
                    : "Inativo"
                }
            </span>
            </div>

            <div
            style="
                display:flex;
                gap:0.5rem;
                flex-wrap:wrap;
            "
            >

            <button
                class="btn"
                type="button"
                onclick="
                gerenciarVinculoCupom(
                    ${cupom.id}
                )
                "
            >
                ${
                vinculado
                    ? "Trocar / remover vínculo"
                    : "Vincular vendedor"
                }
            </button>

            <button
                class="btn"
                type="button"
                onclick="
                alterarStatusCupom(
                    ${cupom.id},
                    ${cupom.ativo ? "false" : "true"}
                )
                "
            >
                ${
                cupom.ativo
                    ? "Desativar"
                    : "Reativar"
                }
            </button>

            </div>

        </div>

        </div>
    `;
  }


  function renderizarCupons(lista) {
    const cupons =
        lista || [];

    const disponiveis =
        cupons.filter(
        cupom =>
            cupom.vendedor_id === null
        );

    const atribuidos =
        cupons.filter(
        cupom =>
            cupom.vendedor_id !== null
        );

    if (disponiveis.length === 0) {
        listaCuponsDisponiveis.innerHTML =
        "<p>Nenhum cupom disponível.</p>";
    } else {
        listaCuponsDisponiveis.innerHTML =
        disponiveis
            .map(montarHtmlCupom)
            .join("");
    }

    if (atribuidos.length === 0) {
        listaCuponsAtribuidos.innerHTML =
        "<p>Nenhum cupom atribuído.</p>";
    } else {
        listaCuponsAtribuidos.innerHTML =
        atribuidos
            .map(montarHtmlCupom)
            .join("");
    }
  }

  tituloCuponsAtribuidos.addEventListener(
    "click",
    () => {
        const estaAberto =
        areaCuponsAtribuidos.style.display
        !== "none";

        areaCuponsAtribuidos.style.display =
        estaAberto
            ? "none"
            : "block";
        if (!estaAberto) areaCuponsDisponiveis.style.display = "none";
    }
    );


  btnGerarCupons.addEventListener(
    "click",
    async () => {

      const quantidade =
        Number(
          quantidadeCupons.value
        );

      if (
        !Number.isInteger(quantidade) ||
        quantidade < 1 ||
        quantidade > 100
      ) {
        msgGerarCupons.textContent =
          "Informe uma quantidade entre 1 e 100.";

        msgGerarCupons.style.color =
          "#8a1f1f";

        return;
      }

      const ok = confirm(
        `Deseja gerar ${quantidade} ` +
        `${
          quantidade === 1
            ? "cupom"
            : "cupons"
        }?`
      );

      if (!ok) return;

      if (btnGerarCupons.disabled) return;
      btnGerarCupons.disabled = true;
      try {
        msgGerarCupons.textContent =
          "Gerando cupons...";

        msgGerarCupons.style.color =
          "";

        await apiPostAuth(
          "/admin/cupons-desconto/gerar",
          {
            quantidade
          }
        );

        msgGerarCupons.textContent =
          "Cupons gerados com sucesso!";

        msgGerarCupons.style.color =
          "#2f5e46";

        if (!(await carregarDados())) msgGerarCupons.textContent += " Não foi possível atualizar as listagens.";

      } catch (err) {
        console.error(err);

        msgGerarCupons.textContent =
          "Erro ao gerar cupons: " + mensagemErro(err);

        msgGerarCupons.style.color =
          "#8a1f1f";
      }
      finally { btnGerarCupons.disabled = false; }
    }
  );


  const modalVendedor = document.getElementById("modalVincularVendedor");
  const buscaVendedor = document.getElementById("buscaVendedor");
  const listaModalVendedores = document.getElementById("listaModalVendedores");
  const msgModalVendedor = document.getElementById("msgModalVendedor");
  const confirmarVinculo = document.getElementById("confirmarVinculo");
  let cupomModal = null;
  let vendedorSelecionado = null;
  let salvandoVinculo = false;

  function normalizarBusca(valor) {
    return String(valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
  }

  function correspondeVendedor(vendedor, termo) {
    const digitos = termo.replace(/\D/g, "");
    const buscaCpf = digitos && /^[\d.\-\/\s]+$/.test(termo);
    return !termo || normalizarBusca(vendedor.nome).includes(termo) ||
      normalizarBusca(vendedor.email).includes(termo) ||
      (buscaCpf && String(vendedor.cpf_cnpj || "").replace(/\D/g, "").includes(digitos));
  }

  function renderizarVendedoresModal() {
    const termo = normalizarBusca(buscaVendedor.value);
    const vendedores = vendedoresCarregados.filter(v => v.ativo && correspondeVendedor(v, termo));
    listaModalVendedores.replaceChildren();
    if (!vendedores.length) {
      const vazio = document.createElement("p");
      vazio.textContent = termo ? "Nenhum vendedor encontrado." : "Não há vendedores ativos cadastrados.";
      listaModalVendedores.append(vazio);
    }
    vendedores.forEach(v => {
      const label = document.createElement("label");
      label.className = "modal-vendedor-opcao";
      const radio = document.createElement("input");
      radio.type = "radio"; radio.name = "vendedorModal"; radio.value = v.id;
      radio.checked = vendedorSelecionado === v.id;
      radio.addEventListener("change", () => {
        vendedorSelecionado = v.id;
        confirmarVinculo.disabled = false;
        msgModalVendedor.textContent = "";
      });
      const nome = document.createElement("span");
      nome.textContent = v.nome;
      label.append(radio, nome);
      listaModalVendedores.append(label);
    });
  }

  buscaVendedor.addEventListener("input", renderizarVendedoresModal);
  document.getElementById("cancelarVinculo").addEventListener("click", () => {
    if (!salvandoVinculo) modalVendedor.close();
  });
  modalVendedor.addEventListener("cancel", event => {
    if (salvandoVinculo) event.preventDefault();
  });
  modalVendedor.addEventListener("close", () => {
    buscaVendedor.value = ""; listaModalVendedores.replaceChildren();
    msgModalVendedor.textContent = ""; cupomModal = null; vendedorSelecionado = null;
  });
  document.getElementById("formVincularVendedor").addEventListener("submit", async event => {
    event.preventDefault();
    if (salvandoVinculo || !cupomModal || !vendedoresCarregados.some(v => v.ativo && v.id === vendedorSelecionado)) return;
    salvandoVinculo = true; confirmarVinculo.disabled = true;
    document.getElementById("cancelarVinculo").disabled = true;
    try {
      await apiPutAuth(`/admin/cupons-desconto/${cupomModal.id}/vendedor`, { vendedor_id: vendedorSelecionado });
      const atualizou = await carregarDados();
      modalVendedor.close();
      alert("Vínculo efetuado com sucesso." + (atualizou ? "" : " Não foi possível atualizar as listagens."));
    } catch (err) {
      msgModalVendedor.textContent = "Erro ao vincular vendedor: " + mensagemErro(err);
    } finally {
      salvandoVinculo = false; confirmarVinculo.disabled = false;
      document.getElementById("cancelarVinculo").disabled = false;
    }
  });

  const modalBuscaAtribuidos = document.getElementById("modalBuscarAtribuidos");
  const buscaAtribuido = document.getElementById("buscaAtribuido");
  const listaVendedoresBusca = document.getElementById("vendedoresBuscaAtribuido");
  const resultadosAtribuidos = document.getElementById("resultadosBuscaAtribuido");
  const tiposBusca = document.querySelectorAll('input[name="tipoBuscaAtribuido"]');
  let tipoBuscaAtribuido = "codigo";
  let vendedorBuscaId = null;

  function mostrarCuponsAtribuidos(cupons) {
    resultadosAtribuidos.replaceChildren();
    if (!cupons.length) {
      resultadosAtribuidos.textContent = "Nenhum cupom atribuído encontrado.";
      return;
    }
    cupons.forEach(cupom => {
      const item = document.createElement("div");
      item.className = "assunto";
      const codigo = document.createElement("b");
      codigo.textContent = cupom.codigo;
      const detalhes = document.createElement("div");
      detalhes.textContent = `Desconto: ${cupom.percentual_desconto}% | Vendedor: ${obterNomeVendedor(cupom.vendedor_id)} | Status: ${cupom.ativo ? "Ativo" : "Inativo"}`;
      item.append(codigo, detalhes);
      resultadosAtribuidos.append(item);
    });
  }

  function renderizarBuscaAtribuidos() {
    listaVendedoresBusca.replaceChildren();
    resultadosAtribuidos.replaceChildren();
    listaVendedoresBusca.hidden = tipoBuscaAtribuido !== "vendedor";
    if (estadoDados !== "pronto") {
      resultadosAtribuidos.textContent = estadoDados === "carregando" ? "Carregando cupons..." : "Não foi possível carregar os dados. Feche e tente novamente.";
      return;
    }
    const termo = normalizarBusca(buscaAtribuido.value);
    const atribuidos = cuponsCarregados.filter(c => c.vendedor_id !== null);
    if (tipoBuscaAtribuido === "codigo") {
      if (termo) mostrarCuponsAtribuidos(atribuidos.filter(c => normalizarBusca(c.codigo).includes(termo)));
      return;
    }
    const ids = new Set(atribuidos.map(c => c.vendedor_id));
    const vendedores = vendedoresCarregados.filter(v => ids.has(v.id) && correspondeVendedor(v, termo));
    if (!vendedores.length) {
      const vazio = document.createElement("p");
      vazio.textContent = "Nenhum vendedor encontrado.";
      listaVendedoresBusca.append(vazio);
    }
    vendedores.forEach(vendedor => {
      const label = document.createElement("label");
      label.className = "modal-vendedor-opcao";
      const radio = document.createElement("input");
      radio.type = "radio"; radio.name = "vendedorBuscaAtribuido"; radio.value = vendedor.id;
      radio.checked = vendedorBuscaId === vendedor.id;
      radio.addEventListener("change", () => {
        vendedorBuscaId = vendedor.id;
        mostrarCuponsAtribuidos(atribuidos.filter(c => c.vendedor_id === vendedor.id));
      });
      const nome = document.createElement("span");
      nome.textContent = vendedor.nome;
      label.append(radio, nome);
      listaVendedoresBusca.append(label);
    });
    if (vendedores.some(v => v.id === vendedorBuscaId)) {
      mostrarCuponsAtribuidos(atribuidos.filter(c => c.vendedor_id === vendedorBuscaId));
    } else {
      vendedorBuscaId = null;
    }
  }

  tiposBusca.forEach(radio => radio.addEventListener("change", () => {
    if (!radio.checked) return;
    tipoBuscaAtribuido = radio.value; vendedorBuscaId = null; buscaAtribuido.value = "";
    document.getElementById("rotuloBuscaAtribuido").textContent = tipoBuscaAtribuido === "codigo" ? "Código do cupom" : "Nome, CPF ou e-mail do vendedor";
    buscaAtribuido.placeholder = tipoBuscaAtribuido === "codigo" ? "Digite o código do cupom" : "Nome, CPF ou e-mail";
    renderizarBuscaAtribuidos(); buscaAtribuido.focus();
  }));
  buscaAtribuido.addEventListener("input", renderizarBuscaAtribuidos);
  document.getElementById("btnLocalizarAtribuido").addEventListener("click", async () => {
    modalBuscaAtribuidos.showModal();
    buscaAtribuido.focus();
    if (estadoDados === "erro") {
      const carga = carregarDados(); renderizarBuscaAtribuidos(); await carga;
    }
    if (modalBuscaAtribuidos.open) renderizarBuscaAtribuidos();
  });
  document.getElementById("fecharBuscaAtribuido").addEventListener("click", () => modalBuscaAtribuidos.close());
  modalBuscaAtribuidos.addEventListener("close", () => {
    tipoBuscaAtribuido = "codigo"; vendedorBuscaId = null; buscaAtribuido.value = "";
    tiposBusca.forEach(radio => { radio.checked = radio.value === "codigo"; });
    document.getElementById("rotuloBuscaAtribuido").textContent = "Código do cupom";
    buscaAtribuido.placeholder = "Digite o código do cupom";
    listaVendedoresBusca.replaceChildren(); resultadosAtribuidos.replaceChildren();
  });

  window.gerenciarVinculoCupom =
    async function (cupomId) {

      const cupom =
        cuponsCarregados.find(
          c => c.id === cupomId
        );

      if (!cupom) {
        alert(
          "Cupom não encontrado."
        );

        return;
      }

      if (cupom.vendedor_id === null) {
        cupomModal = cupom;
        vendedorSelecionado = null;
        confirmarVinculo.disabled = true;
        document.getElementById("cupomModalVendedor").textContent = `Cupom: ${cupom.codigo}`;
        renderizarVendedoresModal();
        modalVendedor.showModal();
        buscaVendedor.focus();
        return;
      }

      const vendedoresAtivos =
        vendedoresCarregados.filter(
          v => v.ativo
        );

      if (
        vendedoresAtivos.length === 0 && !cupom.vendedor_id
      ) {
        alert(
          "Não há parceiros/vendedores ativos cadastrados."
        );

        return;
      }

      const opcoes =
        vendedoresAtivos
          .map(
            v =>
              `${v.id} - ${v.nome}`
          )
          .join("\n");

      const mensagem =
        (
          cupom.vendedor_id
            ? (
                "Informe o ID do novo parceiro/vendedor.\n\n" +
                "Digite 0 para remover o vínculo.\n\n"
              )
            : (
                "Informe o ID do parceiro/vendedor.\n\n"
              )
        ) +
        opcoes;

      const resposta =
        prompt(
          mensagem,
          cupom.vendedor_id || ""
        );

      if (resposta === null) {
        return;
      }

      const valor =
        resposta.trim();

      if (
        cupom.vendedor_id &&
        valor === "0"
      ) {
        const ok = confirm(
          "Deseja remover o vínculo deste cupom?"
        );

        if (!ok) return;

        try {
          await apiPutAuth(
            `/admin/cupons-desconto/${cupomId}/vendedor`,
            {
              vendedor_id: null
            }
          );

          const atualizou = await carregarDados();
          alert("Vínculo removido com sucesso." + (atualizou ? "" : " Não foi possível atualizar as listagens."));

        } catch (err) {
          console.error(err);

          alert(
            "Erro ao remover vínculo: " + mensagemErro(err)
          );
        }

        return;
      }

      const vendedorId =
        Number(valor);

      if (
        !Number.isInteger(vendedorId) ||
        vendedorId <= 0
      ) {
        alert(
          "Informe um parceiro/vendedor válido."
        );

        return;
      }

      const vendedorExiste =
        vendedoresAtivos.some(
          v => v.id === vendedorId
        );

      if (!vendedorExiste) {
        alert(
          "Parceiro/vendedor não encontrado."
        );

        return;
      }

      try {
        await apiPutAuth(
            `/admin/cupons-desconto/${cupomId}/vendedor`,
            {
            vendedor_id: vendedorId
            }
        );

        const vendedorSelecionado =
            vendedoresAtivos.find(
            v => v.id === vendedorId
            );

        const atualizou = await carregarDados();

        alert(
            "Atribuição efetuada com sucesso para o parceiro/vendedor " +
            `${vendedorSelecionado?.nome || ""}!` + (atualizou ? "" : " Não foi possível atualizar as listagens.")
        );

        } catch (err) {
        console.error(err);

        alert(
          "Erro ao alterar vínculo do cupom: " + mensagemErro(err)
        );
      }
    };


  window.alterarStatusCupom =
    async function (
      cupomId,
      novoStatus
    ) {

      const texto =
        novoStatus
          ? "reativar"
          : "desativar";

      const ok =
        confirm(
          `Deseja realmente ${texto} este cupom?`
        );

      if (!ok) return;

      try {
        await apiPutAuth(
          `/admin/cupons-desconto/${cupomId}/status?ativo=${novoStatus}`,
          {}
        );

        const atualizou = await carregarDados();
        alert("Status alterado com sucesso." + (atualizou ? "" : " Não foi possível atualizar as listagens."));

      } catch (err) {
        console.error(err);

        alert(
          "Erro ao alterar status do cupom: " + mensagemErro(err)
        );
      }
    };


  tituloCuponsDisponiveis.addEventListener(
    "click",
    () => {
        const estaAberto =
        areaCuponsDisponiveis.style.display
        !== "none";

        areaCuponsDisponiveis.style.display =
        estaAberto
            ? "none"
            : "block";
        if (!estaAberto) areaCuponsAtribuidos.style.display = "none";
    }
    );


  btnLocalizarCupom.addEventListener(
    "click",
    () => {
        const buscaAberta =
        boxBuscaCupom.style.display
        !== "none";

        if (buscaAberta) {
        boxBuscaCupom.style.display =
            "none";

        buscaCupom.value = "";

        listaResultadoBuscaCupom.innerHTML =
            "";

        return;
        }

        boxBuscaCupom.style.display =
        "block";

        buscaCupom.focus();
        if (estadoDados === "erro") carregarDados();
    }
    );


  buscaCupom.addEventListener("input", renderizarPesquisa);

  await carregarDados();

})();