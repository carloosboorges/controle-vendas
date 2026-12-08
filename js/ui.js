// ========================================================
// MÓDULO PRINCIPAL DE INTERFACE (Renderização Global)
// ========================================================

const TIKTOK_SVG = '<svg width="14" height="14" viewBox="0 0 448 512" fill="currentColor" style="vertical-align: middle; margin-top: -2px; margin-right: 2px;"><path d="M448 209.9a210.1 210.1 0 0 1 -122.8-39.3V349.4A162.6 162.6 0 1 1 185 188.3V278.2a74.6 74.6 0 1 0 52.2 71.2V0l88 0a121.2 121.2 0 0 0 1.9 22.2h0A122.2 122.2 0 0 0 381 102.4a121.4 121.4 0 0 0 67 20.1z"/></svg>';

let abaHistoricoAtiva = 'vendas';
const ITENS_POR_PAGINA = 8;
let balancoAberto = false;
let valoresOcultos = false;
let clienteContextoEdicao = null;

function toggleOcultarValores() {
  valoresOcultos = !valoresOcultos;
  if (typeof render === 'function') render();
}

function maskMoney(valueText) {
  if (!valueText) return "R$ *****";
  return valoresOcultos ? "R$ *****" : valueText;
}

// 🚀 GARANTE QUE A ABA BANCOS CHAMA A TELA CORRETA AO SER CLICADA
function mudarAbaHistorico(aba) {
  abaHistoricoAtiva = aba;
  
  ["Vendas", "Agendamentos", "Apoiador", "Clientes", "Itens", "Bancos"].forEach(id => {
    const btn = document.getElementById(`tabBtn${id}`);
    const div = document.getElementById(`conteudoAba${id}`);
    if (btn) btn.classList.remove("active");
    if (div) div.style.display = "none";
  });
  
  const abaFormatada = aba.charAt(0).toUpperCase() + aba.slice(1);
  const btnAtivo = document.getElementById(`tabBtn${abaFormatada}`);
  const divAtivo = document.getElementById(`conteudoAba${abaFormatada}`);
  
  if (btnAtivo) btnAtivo.classList.add("active");
  if (divAtivo) divAtivo.style.display = "block";
  
  if (aba === 'agendamentos' && typeof renderizarAgendamentos === 'function') renderizarAgendamentos();
  else if (aba === 'apoiador' && typeof renderizarHistoricoApoiadorCompleto === 'function') renderizarHistoricoApoiadorCompleto();
  else if (aba === 'clientes' && typeof renderizarHistoricoClientesCompleto === 'function') renderizarHistoricoClientesCompleto();
  else if (aba === 'itens' && typeof renderizarHistoricoItensCompleto === 'function') renderizarHistoricoItensCompleto();
  else if (aba === 'bancos' && typeof renderizarAbaBancos === 'function') renderizarAbaBancos();
}

function alterarQtdItens(delta) {
  const input = document.getElementById("quantidadeInput");
  if (!input) return;
  let atual = parseInt(input.value, 10) || 1;
  let novo = atual + delta;
  if (novo < 1) novo = 1;
  input.value = novo;
  atualizarCamposItens(true); 
}

function removerItemEspecifico(indexParaRemover) {
  const container = document.getElementById("itensGroupContainer");
  const inputQtd = document.getElementById("quantidadeInput");
  if (!container || !inputQtd) return;

  if (container.children.length <= 1) {
    mostrarNotificacao("A venda precisa ter pelo menos um item.", "erro");
    return;
  }

  const valoresSalvos = [];
  for (let i = 0; i < container.children.length; i++) {
    if (i !== indexParaRemover) {
      valoresSalvos.push({
        tipo: document.getElementById(`itemTypeSelect_${i}`)?.value || "Traje",
        nome: document.getElementById(`itemNameInput_${i}`)?.value || "",
        vbucks: document.getElementById(`itemVbucksInput_${i}`)?.value || "",
        presente: document.getElementById(`itemPresenteInput_${i}`)?.value || "",
        enviadoAvulso: document.getElementById(`itemEnviadoAvulso_${i}`)?.value === "true",
        contaEnvio: document.getElementById(`itemContaSelect_${i}`)?.value || "" 
      });
    }
  }

  inputQtd.value = Math.max(1, valoresSalvos.length);
  atualizarCamposItensComDados(valoresSalvos);
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    let fechouAlgumModal = false;

    const modaisIds = [
      "authModal", "clienteDetalhesModal", "editClienteModal", "leituraObsModal",
      "apoiadorModal", "valorBaseModal", "addContaModal", "editContaModal",
      "editSaleModal", "editItemModal", "itemDetalhesModal", "trashModal",
      "genericConfirmModal", "modalAntiDuplicacao", "modalMesclarClientes",
      "modalAdicionarClienteRetroativo", "modalFecharCaixaBancos",
      "modalFecharCaixaAgendamentos", "modalEditarBancoCustom"
    ];

    modaisIds.forEach(id => {
      const modal = document.getElementById(id);
      if (modal && modal.style.display === "flex") {
        modal.style.display = "none";
        fechouAlgumModal = true;
      }
    });

    if (typeof calPopoverAberto !== 'undefined') calPopoverAberto = false;
    if (typeof mesPopoverAberto !== 'undefined') mesPopoverAberto = false;
    if (typeof anoPopoverAberto !== 'undefined') anoPopoverAberto = false;
    if (typeof apoiadorPopoverAberto !== 'undefined') apoiadorPopoverAberto = false;
    if (typeof agendaPopoverAberto !== 'undefined') agendaPopoverAberto = false;
    if (typeof editAgendaPopoverAberto !== 'undefined') editAgendaPopoverAberto = false;

    ["clienteSuggestions", "nickSuggestions", "whatsappSuggestions", "tiktokSuggestions", "mesclarSuggestions"].forEach(id => {
      const el = document.getElementById(id);
      if (el && el.style.display === "block") {
        el.style.display = "none";
        fechouAlgumModal = true;
      }
    });

    if (fechouAlgumModal && typeof render === 'function') render();
  }
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".period-card-calendar-container") &&
      !e.target.closest(".period-card-mes-container") &&
      !e.target.closest(".period-card-ano-container") &&
      !e.target.closest(".apoiador-popover-container") &&
      !e.target.closest(".autocomplete-wrapper") &&
      !e.target.closest("#boxAgendaCalendario") &&
      !e.target.closest("#editDataEnvioContainer") &&
      !e.target.closest("#eyeToggleValoresHeader") &&
      !e.target.closest("#eyeToggleValoresSessao") &&
      !e.target.closest("#eyeToggleValores")) {
    
    let fechouAlgo = false;
    if (typeof calPopoverAberto !== 'undefined' && (calPopoverAberto || typeof mesPopoverAberto !== 'undefined' && mesPopoverAberto || typeof anoPopoverAberto !== 'undefined' && anoPopoverAberto)) {
      if (typeof calPopoverAberto !== 'undefined') calPopoverAberto = false;
      if (typeof mesPopoverAberto !== 'undefined') mesPopoverAberto = false;
      if (typeof anoPopoverAberto !== 'undefined') anoPopoverAberto = false;
      fechouAlgo = true;
    }
    
    if (typeof apoiadorPopoverAberto !== 'undefined' && apoiadorPopoverAberto) {
      apoiadorPopoverAberto = false;
      fechouAlgo = true;
    }
    
    if (typeof agendaPopoverAberto !== 'undefined' && agendaPopoverAberto) {
      agendaPopoverAberto = false;
      if (typeof renderAgendaCalendario === 'function') renderAgendaCalendario();
      fechouAlgo = true;
    }
    
    if (typeof editAgendaPopoverAberto !== 'undefined' && editAgendaPopoverAberto) {
      editAgendaPopoverAberto = false;
      if (typeof renderEditAgendaCalendario === 'function') renderEditAgendaCalendario();
      fechouAlgo = true;
    }
    
    ["clienteSuggestions", "nickSuggestions", "whatsappSuggestions", "tiktokSuggestions"].forEach(id => {
      const el = document.getElementById(id);
      if (el && el.style.display === "block") {
        el.style.display = "none";
        fechouAlgo = true;
      }
    });
    
    if (fechouAlgo && typeof render === 'function') render();
  }
});

function lerObservacaoCliente(nome) {
  const info = (state.clientesInfo || {})[String(nome).trim()] || {};
  if (info.observacao) {
    document.getElementById('leituraObsNome').textContent = "👤 Cliente: " + nome;
    document.getElementById('leituraObsTexto').textContent = info.observacao;
    document.getElementById('leituraObsModal').style.display = 'flex';
  }
}

function verificarObservacaoCliente(nome) {
  const avisoEl = document.getElementById("clienteObsAviso");
  if (!avisoEl) return;
  if (!nome) {
    avisoEl.style.display = "none";
    return;
  }
  const info = (state.clientesInfo || {})[String(nome).trim()] || {};
  if (info.observacao) {
    avisoEl.innerHTML = `⚠️ ATENÇÃO: CLIENTE COM OBSERVAÇÃO (CLIQUE AQUI)`;
    avisoEl.onclick = () => lerObservacaoCliente(nome);
    avisoEl.style.display = "block";
  } else {
    avisoEl.style.display = "none";
  }
}

function preencherNovaVenda(nome, nick) {
  document.getElementById("clienteInput").value = nome || "";
  document.getElementById("nickClienteInput").value = nick || "";
  let wpp = "", tk = "";
  const ultimaVenda = [...(state.historicoVendas || [])].reverse().find(v => String(v.cliente || "").trim() === nome);
  if (ultimaVenda) {
    wpp = ultimaVenda.whatsapp || "";
    tk = ultimaVenda.tiktok || "";
  }
  if (document.getElementById("whatsappInput")) document.getElementById("whatsappInput").value = wpp;
  if (document.getElementById("tiktokInput")) document.getElementById("tiktokInput").value = tk;
  
  window.scrollTo({ top: 0, behavior: 'smooth' });
  mostrarNotificacao(`Formulário preenchido com ${nome}!`, "info");
  verificarObservacaoCliente(nome);
}

function preencherNovaVendaModal(nome, nick) {
  if (typeof fecharModalDetalhesCliente === 'function') fecharModalDetalhesCliente();
  mudarAbaHistorico('vendas');
  preencherNovaVenda(nome, nick);
}

function renderizarListaItensHtml(itens, vObj = null) {
  if (!Array.isArray(itens) || itens.length === 0) return "🎁 —";

  const contaPrincipal = typeof vObj === "string" ? vObj : (vObj && vObj.conta ? vObj.conta : "");
  
  return itens.map((itemObj, n) => {
    let itemText = "", presenteText = "", copyText = "", priceText = "", linhaSubordinada = "";
    
    if (typeof itemObj === "string") {
      itemText = itemObj; copyText = typeof extrairApenasNomeItem === 'function' ? extrairApenasNomeItem(itemObj) : itemObj;
    } else if (itemObj) {
      itemText = typeof formatItemString === 'function' ? formatItemString(itemObj.tipo, itemObj.nome) : itemObj.nome;
      copyText = itemObj.nome;
      
      if (itemObj.presente) {
        presenteText = `<span style="color:var(--accent-light); font-size:12px; margin-left:8px; background: rgba(142,68,255,0.15); padding: 2px 6px; border-radius: 6px; display:inline-flex; align-items:center; white-space:nowrap;">➡️ 🎁 Para: <span class="copyable-text" onclick="copiarTexto('${esc(itemObj.presente)}', 'Nick Presente', event)" style="margin:0 0 0 4px; padding:0; white-space:nowrap;">${esc(itemObj.presente)}</span></span>`;
      }
      
      let itemVb = Number(itemObj.vbucks) || 0;
      if (itemVb > 0) {
         priceText = `<span style="color:#ffb74d; font-size:11px; margin-left:6px; background: rgba(255, 183, 77, 0.15); padding: 2px 6px; border-radius: 6px; font-weight:700; white-space:nowrap;">🪙 ${formatVBucks(itemVb)} VB</span>`;
      }

      if (itemObj.contaEnvio && itemObj.contaEnvio !== "" && itemObj.contaEnvio !== contaPrincipal) {
          linhaSubordinada = `<div style="font-size: 11.5px; color: var(--muted); margin-top: 3px; margin-left: 20px; font-style: italic;">↳ Enviado por: <span style="font-weight: 700; color: var(--accent-light);">${esc(itemObj.contaEnvio)}</span></div>`;
      }
    }
    
    return `
      <div style="margin-bottom: 8px; display: flex; flex-direction: column; line-height: 1.4;">
        <div style="display: flex; align-items: center; flex-wrap: wrap;">
          <span style="white-space: nowrap;">🎁 ${n + 1}. </span>
          <span class="copyable-text" onclick="copiarTexto('${esc(copyText)}', 'Item', event)" style="margin-left: 4px; white-space: nowrap; font-weight: 600;">${esc(itemText)}</span>
          ${priceText}${presenteText}
        </div>
        ${linhaSubordinada}
      </div>`;
  }).join("");
}

function toggleBalancoFinanceiro() {
  balancoAberto = !balancoAberto;
  const content = document.getElementById("financialBalanceContent");
  const arrow = document.getElementById("financialToggleArrow");
  const btn = document.getElementById("btnFinancialToggle");
  
  if (content && arrow) {
    content.style.display = balancoAberto ? "block" : "none";
    arrow.textContent = balancoAberto ? "▴" : "▾";
    if (btn) btn.style.borderRadius = balancoAberto ? "12px 12px 0 0" : "12px";
  }
}

function atualizarPreviewVBucks() {
  const badge = document.getElementById("valorVbucksPreview");
  if (!badge) return;

  const inputQtd = document.getElementById("quantidadeInput");
  const qtd = inputQtd ? (parseInt(inputQtd.value, 10) || 1) : 1;
  
  let somaVb = 0;
  for (let i = 0; i < qtd; i++) {
    const itemVbInput = document.getElementById(`itemVbucksInput_${i}`);
    if (itemVbInput && itemVbInput.value !== "") {
      somaVb += parseInt(itemVbInput.value, 10) || 0;
    }
  }

  if (somaVb > 0) {
    badge.textContent = `🪙 ${somaVb.toLocaleString("pt-BR")} V-Bucks`;
    return;
  }

  const input = document.getElementById("valorInput");
  let val = 0;
  if (input && input.value) {
      let limpo = String(input.value).replace('R$', '').trim();
      if (limpo.includes(',')) {
          limpo = limpo.replace(/\./g, '').replace(',', '.');
      }
      val = parseFloat(limpo) || 0;
  }
  
  const vb = val > 0 && typeof valorParaVBucks === 'function' ? valorParaVBucks(val) : 0;
  badge.textContent = `🪙 ${vb.toLocaleString("pt-BR")} V-Bucks`;
}

function atualizarPreviewVBucksEdicao() {
  const input = document.getElementById("editValorInput");
  const badge = document.getElementById("editVbucksPreview");
  if (!badge) return;
  
  let val = 0;
  if (input && input.value) {
      let limpo = String(input.value).replace('R$', '').trim();
      if (limpo.includes(',')) {
          limpo = limpo.replace(/\./g, '').replace(',', '.');
      }
      val = parseFloat(limpo) || 0;
  }
  
  const vb = val > 0 && typeof valorParaVBucks === 'function' ? valorParaVBucks(val) : 0;
  badge.textContent = `🪙 ${vb.toLocaleString("pt-BR")} V-Bucks`;
}

let pendingConfirmCallback = null;

function abrirModalConfirmacao(titulo, descricao, onConfirm) {
  const modal = document.getElementById("genericConfirmModal");
  const titleEl = document.getElementById("genericConfirmTitle");
  const descEl = document.getElementById("genericConfirmDesc");
  const okBtn = document.getElementById("genericConfirmOkBtn");
  
  if (titleEl) titleEl.innerHTML = titulo;
  if (descEl) {
      descEl.innerHTML = descricao; 
      descEl.style.whiteSpace = "pre-wrap"; 
  }
  
  pendingConfirmCallback = onConfirm;
  
  okBtn.onclick = () => {
    const cb = pendingConfirmCallback;
    fecharModalConfirmacao();
    if (typeof cb === "function") cb();
  };
  
  if (modal) modal.style.display = "flex";
}

function fecharModalConfirmacao() {
  if (document.getElementById("genericConfirmModal")) document.getElementById("genericConfirmModal").style.display = "none";
  pendingConfirmCallback = null;
}

function abrirModalValorBase() {
  const modal = document.getElementById("valorBaseModal");
  const input = document.getElementById("novoValorBaseInput");
  if (input) input.value = Number(state?.valorBase100 || 2.5).toFixed(2);
  if (modal) modal.style.display = "flex";
}

function fecharModalValorBase() {
  if (document.getElementById("valorBaseModal")) document.getElementById("valorBaseModal").style.display = "none";
}

function salvarValorBaseModal() {
  const input = document.getElementById("novoValorBaseInput");
  const valor = parseFloat(input?.value);
  if (!Number.isFinite(valor) || valor <= 0) {
    mostrarNotificacao("Digite um valor válido.", "erro");
    return;
  }
  state.valorBase100 = Math.round(valor * 100) / 100;
  if (typeof save === 'function') save();
  fecharModalValorBase();
  mostrarNotificacao(`Valor base alterado!`, "sucesso");
}

function recalcularValorSugeridoPorItem() {
  const inputQtd = document.getElementById("quantidadeInput");
  const qtd = inputQtd ? (parseInt(inputQtd.value, 10) || 1) : 1;
  let somaVb = 0;
  for (let i = 0; i < qtd; i++) {
    const vbInput = document.getElementById(`itemVbucksInput_${i}`);
    if (vbInput && vbInput.value !== "") {
      somaVb += Number(vbInput.value) || 0;
    }
  }

  const valorInput = document.getElementById("valorInput");

  if (somaVb > 0) {
    const valorSugerido = typeof calcularPrecoInteligente === "function"
      ? calcularPrecoInteligente(somaVb)
      : (typeof calcularPrecoPorVbucks === "function"
        ? calcularPrecoPorVbucks(somaVb)
        : (somaVb / 100) * Number(state?.valorBase100 || 2.5));

    if (valorInput) {
      valorInput.value = Number(valorSugerido).toFixed(2).replace(".", ",");
      if (typeof ultimoValorSugeridoAuto !== "undefined") {
        ultimoValorSugeridoAuto = Number(valorSugerido);
      }
      valorInput.dispatchEvent(new Event("input", { bubbles: true }));
      valorInput.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (typeof atualizarPreviewVBucks === "function") atualizarPreviewVBucks();
  } else if (valorInput) {
    valorInput.value = "";
    if (typeof ultimoValorSugeridoAuto !== "undefined") ultimoValorSugeridoAuto = 0;
    valorInput.dispatchEvent(new Event("input", { bubbles: true }));
    valorInput.dispatchEvent(new Event("change", { bubbles: true }));
    if (typeof atualizarPreviewVBucks === "function") atualizarPreviewVBucks();
  }
}

function atualizarCamposItens(preserveValues = false) {
  const inputQtd = document.getElementById("quantidadeInput");
  const qtd = inputQtd ? (parseInt(inputQtd.value, 10) || 1) : 1;
  const container = document.getElementById("itensGroupContainer");
  if (!container) return;
  
  const valoresSalvos = [];
  
  if (preserveValues) {
    for (let i = 0; i < container.children.length; i++) {
      valoresSalvos.push({
        tipo: document.getElementById(`itemTypeSelect_${i}`)?.value || "Traje",
        nome: document.getElementById(`itemNameInput_${i}`)?.value || "",
        vbucks: document.getElementById(`itemVbucksInput_${i}`)?.value || "",
        presente: document.getElementById(`itemPresenteInput_${i}`)?.value || "",
        enviadoAvulso: document.getElementById(`itemEnviadoAvulso_${i}`)?.value === "true",
        contaEnvio: document.getElementById(`itemContaSelect_${i}`)?.value || "" 
      });
    }
  }
  
  while (valoresSalvos.length < qtd) {
    valoresSalvos.push({ tipo: "Traje", nome: "", vbucks: "", presente: "", enviadoAvulso: false, contaEnvio: "" });
  }
  
  if (valoresSalvos.length > qtd) {
    valoresSalvos.length = qtd;
  }
  
  atualizarCamposItensComDados(valoresSalvos);
}

function atualizarCamposItensComDados(valoresSalvos) {
  const container = document.getElementById("itensGroupContainer");
  const inputQtd = document.getElementById("quantidadeInput");
  if (!container || !inputQtd) return;
  
  const qtd = valoresSalvos.length;
  inputQtd.value = qtd;

  const categoriasArray = typeof CATEGORIAS_ITENS !== 'undefined' ? CATEGORIAS_ITENS : ["Traje", "Gesto", "Picareta", "Música", "Pacote", "Pacotão", "Asa-delta", "Envelopamento", "Calçado", "Acessório", "Carro", "Mascote", "Outro"];
  
  container.innerHTML = Array.from({ length: qtd }, (_, i) => {
    const saved = valoresSalvos[i] || { tipo: "Traje", nome: "", vbucks: "", presente: "", enviadoAvulso: false, contaEnvio: "" };
    const optionsHtml = categoriasArray.map(c => `<option value="${c}" ${c === saved.tipo ? "selected" : ""}>${c}</option>`).join("");
    
    const contasOptions = (state?.contas || []).filter(c => c.ativa).map(c => `<option value="${esc(c.nome)}" ${c.nome === saved.contaEnvio ? "selected" : ""}>${esc(c.nome)}</option>`).join("");
    const seletorContaHtml = qtd >= 2 
      ? `<select id="itemContaSelect_${i}" style="padding: 4px 8px; font-size: 11px; border-radius: 6px; background: rgba(0,0,0,0.2); color: var(--accent-light); border: 1px solid rgba(142,68,255,0.3); outline: none; cursor: pointer; margin-left: 8px;" title="Selecione se este item for enviado de uma conta diferente">
           <option value="">Seguir Conta Principal</option>
           ${contasOptions}
         </select>`
      : `<input type="hidden" id="itemContaSelect_${i}" value="">`;

    const botaoExcluirHtml = qtd > 1 
      ? `<button type="button" class="btn-danger" style="padding: 0; width: 42px; height: 42px; display: flex; align-items: center; justify-content: center; border-radius: 8px; flex-shrink: 0;" onclick="removerItemEspecifico(${i})" title="Remover este item">✕</button>` 
      : ``;

    const botaoEnvioHtml = qtd >= 2 
      ? `
        <input type="hidden" id="itemEnviadoAvulso_${i}" value="${saved.enviadoAvulso ? "true" : "false"}">
        <button type="button" class="btn-gray" id="btnEnvioAvulso_${i}" style="padding: 0 10px; height: 42px; font-size: 11px; font-weight: 700; border-radius: 8px; white-space: nowrap; flex-shrink: 0; ${saved.enviadoAvulso ? "background: var(--green); border-color: var(--green); color: #fff;" : "background: rgba(142,68,255,0.2); border-color: rgba(142,68,255,0.4); color: var(--accent-light);"}" onclick="typeof dispararEnvioItemAvulso === 'function' ? dispararEnvioItemAvulso(${i}) : null" ${saved.enviadoAvulso ? "disabled" : ""} title="Disparar timer apenas deste item agora">${saved.enviadoAvulso ? "🚀 Enviado!" : "🚀 Enviar"}</button>
      ` 
      : `<input type="hidden" id="itemEnviadoAvulso_${i}" value="false">`;
    
    return `
    <div class="item-picker-box" style="margin-bottom: 8px; width: 100%;">
      
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
        <div style="display:flex; align-items:center;">
          <label style="font-size:12px; font-weight:bold; margin:0;">Item ${i + 1}</label>
          ${seletorContaHtml}
        </div>
      </div>

      <div class="item-picker-row" style="display: flex; gap: 8px; align-items: center; flex-wrap: nowrap;">
        <select class="item-type-select" id="itemTypeSelect_${i}" style="flex: 1.1; min-width: 90px; padding: 10px;">${optionsHtml}</select>
        
        <div style="position: relative; flex: 2.2; min-width: 130px;">
          <input class="item-name-input" id="itemNameInput_${i}" type="text" maxlength="120" placeholder="Item Vendido" style="width: 100%; padding: 10px;" oninput="typeof buscarSugestoesItem === 'function' ? buscarSugestoesItem(this.value, ${i}) : null" autocomplete="off" value="${saved.nome.replace(/"/g, '&quot;')}">
          <div id="itemSuggestions_${i}" class="autocomplete-dropdown"></div>
        </div>

        <div style="flex: 0.9; min-width: 80px;">
          <input class="item-vbucks-input" id="itemVbucksInput_${i}" type="number" step="50" min="0" placeholder="V-Bucks" style="width: 100%; padding: 10px; text-align: center;" oninput="recalcularValorSugeridoPorItem(); atualizarPreviewVBucks();" title="Digite o V-Bucks oficial deste item" value="${saved.vbucks.replace(/"/g, '&quot;')}">
        </div>

        <div style="position: relative; flex: 1.8; min-width: 110px;">
          <input class="item-name-input" id="itemPresenteInput_${i}" type="text" maxlength="80" placeholder="🎁 P/ Nick" style="width: 100%; padding: 10px;" oninput="typeof sugerirNickPresente === 'function' ? sugerirNickPresente(this.value, ${i}) : null" autocomplete="off" value="${saved.presente.replace(/"/g, '&quot;')}">
          <div id="nickPresenteSuggestions_${i}" class="autocomplete-dropdown"></div>
        </div>

        ${botaoEnvioHtml}
        ${botaoExcluirHtml}
      </div>
    </div>`;
  }).join("");

  recalcularValorSugeridoPorItem();
  atualizarPreviewVBucks();
}

let contaSendoArrastadaIndex = null;

function iniciarArrasteConta(e, index) {
  contaSendoArrastadaIndex = index;
  e.dataTransfer.effectAllowed = "move";
  setTimeout(() => {
    e.target.style.opacity = "0.4";
    e.target.style.border = "1px dashed var(--accent-light)";
  }, 0);
}

function permitirSoltarConta(e) {
  e.preventDefault(); 
  e.dataTransfer.dropEffect = "move";
  e.currentTarget.style.transform = "scale(1.01) translateY(-2px)";
  e.currentTarget.style.background = "rgba(142,68,255,0.15)";
}

function sairAreaSoltoConta(e) {
  e.currentTarget.style.transform = "";
  e.currentTarget.style.background = "";
}

function soltarConta(e, dropIndex) {
  e.preventDefault();
  e.currentTarget.style.transform = "";
  e.currentTarget.style.background = "";

  const dragIndex = contaSendoArrastadaIndex;
  if (dragIndex === null || dragIndex === dropIndex) return;

  const arr = state.contas;
  const [itemRemovido] = arr.splice(dragIndex, 1);
  arr.splice(dropIndex, 0, itemRemovido);

  if (typeof save === 'function') save();
  if (typeof render === 'function') render();
  mostrarNotificacao("Ordem das contas atualizada!", "sucesso");
}

function fimArrasteConta(e) {
  e.target.style.opacity = "1";
  e.target.style.border = "";
  contaSendoArrastadaIndex = null;
  if (typeof render === 'function') render(); 
}

function render() {
  if (!state) return;
  const baseEl = document.getElementById("valorBaseDisplay");
  if (baseEl) baseEl.textContent = money(state.valorBase100 || 2.5);
  if (typeof limparReservasExpiradas === 'function') limparReservasExpiradas();

  const modoAtual = state?.modoPrecificacao || 'padrao';
  const btnPadrao = document.getElementById("btnModoPadrao");
  const btnGlobal = document.getElementById("btnModoGlobal");
  const btnVolume = document.getElementById("btnModoVolume");

  if (btnPadrao && btnGlobal && btnVolume) {
    [btnPadrao, btnGlobal, btnVolume].forEach(b => {
      b.className = "btn-gray";
    });

    if (modoAtual === 'padrao') {
      btnPadrao.className = "btn-green";
    } else if (modoAtual === 'global_promo') {
      btnGlobal.className = "btn-green";
    } else if (modoAtual === 'volume_promo') {
      btnVolume.className = "btn-green";
    }
  }

  const configVolumeWrapper = document.getElementById("configVolumeWrapper");
  const inputValorNormal = document.getElementById("inputValorBaseNormal");
  const inputValorPromoVolume = document.getElementById("inputValorPromoVolume");
  const inputLimiteVolume = document.getElementById("inputLimiteVolume");
  const selectModoVolume = document.getElementById("selectModoVolumeRegra");
  
  if (configVolumeWrapper) {
    if (modoAtual === 'volume_promo') {
      configVolumeWrapper.style.display = "block";
      if (inputValorNormal && document.activeElement !== inputValorNormal) {
        inputValorNormal.value = Number(state.volumeBaseNormal ?? state.valorBase100 ?? 2.5).toFixed(2);
      }
      if (inputValorPromoVolume && document.activeElement !== inputValorPromoVolume) {
        inputValorPromoVolume.value = Number(state.volumeBasePromo ?? state.valorBasePromo ?? 2.00).toFixed(2);
      }
      if (inputLimiteVolume && document.activeElement !== inputLimiteVolume) {
        inputLimiteVolume.value = Number(state.volumeMeta ?? state.limiteVolumePromo ?? 1500);
      }
      if (selectModoVolume && document.activeElement !== selectModoVolume) {
        const modoDesc = state.modoAplicacaoDesconto || state.modoVolumeRegra || "individual";
        selectModoVolume.value = String(modoDesc).toLowerCase().includes("acum") ? "acumulado" : "individual";
      }
    } else {
      configVolumeWrapper.style.display = "none";
      const content = document.getElementById("configVolumeContent");
      const arrow = document.getElementById("volumeToggleArrow");
      if (content) content.style.display = "none";
      if (arrow) arrow.textContent = "▾";
    }
  }
  
  const tSessao = typeof totais === 'function' ? totais() : {};
  if (document.getElementById("totalGeral")) document.getElementById("totalGeral").textContent = maskMoney(money((state.vendas || []).reduce((a, v) => a + Number(v.valor || 0), 0)));
  
  const valorTotalPreVendas = (state.agendamentos || []).reduce((acc, a) => acc + Number(a.valor || 0), 0);
  const sessaoInicio = state.sessaoIniciadaEm || 0;
  const valorSessaoPreVendas = (state.agendamentos || [])
    .filter(a => (a.criadoEmMs || 0) >= sessaoInicio)
    .reduce((acc, a) => acc + Number(a.valor || 0), 0);

  const elTopo = document.getElementById("totalAgendamentosTopo");
  const elSessaoTopo = document.getElementById("totalAgendamentosSessaoTopo");
  if (elTopo) elTopo.textContent = maskMoney(money(valorTotalPreVendas));
  if (elSessaoTopo) elSessaoTopo.textContent = `Na sessão: ${maskMoney(money(valorSessaoPreVendas))}`;

  if (document.getElementById("qtdVendas")) document.getElementById("qtdVendas").textContent = `${(state.vendas || []).length} (${(state.vendas || []).reduce((a, v) => a + (Number(v.quantidade) || 1), 0)} itens)`;
  
  let top = "—", tv = 0;
  Object.entries(tSessao).forEach(([n, v]) => {
    if (v > tv) { top = n; tv = v; }
  });
  if (document.getElementById("topConta")) document.getElementById("topConta").textContent = tv ? `${top} — ${maskMoney(money(tv))}` : "—";
  
  const sel = document.getElementById("contaSelect");
  if (sel) {
    const old = sel.value;
    sel.innerHTML = (state.contas || []).filter(c => c.ativa).map(c => `<option value="${esc(c.nome)}">${esc(c.nome)}</option>`).join("");
    if ([...sel.options].some(o => o.value === old)) sel.value = old;
  }
  
  if (typeof renderContasCards === 'function') renderContasCards(tSessao);
  
  if (document.getElementById("contas")) {
    document.getElementById("contas").innerHTML = (state.contas || []).map((c, i) => {
      
      let htmlBancoDisplay = "";
      const bancoVinculado = (state.bancos || []).find(b => b.id === c.bancoId);
      if (bancoVinculado) {
          htmlBancoDisplay = `<div style="font-size: 11px; margin-top: 4px; color: var(--accent-light); font-weight: bold;">🏦 Recebe por: ${esc(bancoVinculado.nome)}</div>`;
      } else {
          htmlBancoDisplay = `<div style="font-size: 11px; margin-top: 4px; color: var(--danger); font-weight: bold;">⚠️ Sem Banco Vinculado</div>`;
      }

      return `
      <div class="account-row" 
           draggable="true" 
           ondragstart="iniciarArrasteConta(event, ${i})"
           ondragover="permitirSoltarConta(event)"
           ondragleave="sairAreaSoltoConta(event)"
           ondrop="soltarConta(event, ${i})"
           ondragend="fimArrasteConta(event)"
           style="display: flex; align-items: center; transition: all 0.2s ease;">
           
        <div style="cursor: grab; color: var(--muted); font-size: 22px; padding: 0 12px 0 4px; display: flex; align-items: center; user-select: none;" title="Pressione e arraste para reordenar a conta">⋮⋮</div>
        
        <div class="account-info" style="flex: 1;">
          <div class="account-header-line">
            <div class="account-name">${esc(c.nome)}</div>
            <span class="badge ${c.ativa ? "" : "off"}">${c.ativa ? "🟢 ATIVA" : "⚫ DESATIVADA"}</span>
          </div>
          <div class="small">${c.ativa ? `Saldo: ${formatVBucks(c.vbucks)} V-Bucks` : "Desativada"}</div>
          ${htmlBancoDisplay}
        </div>
        <div class="account-actions">
          <button type="button" class="btn-gray" onclick="typeof abrirModalEditConta === 'function' ? abrirModalEditConta(${i}) : null">✏️ Editar</button>
          <button type="button" class="${c.ativa ? "btn-gray" : "btn-green"}" onclick="typeof toggleConta === 'function' ? toggleConta(${i}) : null">${c.ativa ? "Desativar" : "Ativar"}</button>
          <button type="button" class="btn-danger" onclick="typeof removerConta === 'function' ? removerConta(${i}) : null">🗑️ Remover</button>
        </div>
      </div>`;
    }).join("");
  }
  
  const totalHistorico = (state.historicoVendas || []).reduce((s, v) => s + Number(v.valor || 0), 0);
  if (document.getElementById("historicoQtdTotal")) document.getElementById("historicoQtdTotal").textContent = `${(state.historicoVendas || []).length} pedidos · ${(state.historicoVendas || []).reduce((s, v) => s + (Number(v.quantidade) || 1), 0)} itens enviados`;
  
  const leftContainer = document.querySelector(".history-total-card > div:first-child");
  if (leftContainer) {
    leftContainer.style.textAlign = "center";
    leftContainer.style.display = "flex";
    leftContainer.style.flexDirection = "column";
    leftContainer.style.alignItems = "center";
  }

  const histTotalLabel = document.querySelector(".history-total-label");
  if (histTotalLabel) {
    histTotalLabel.style.cssText = "display: flex; flex-direction: row; align-items: center; justify-content: center; position: relative;";
    if (!document.getElementById("eyeToggleValoresWrapper")) {
      histTotalLabel.innerHTML = `
        <span style="position: relative; display: inline-flex; align-items: center; white-space: nowrap;" id="eyeToggleValoresWrapper">
          💰 TOTAL DO HISTÓRICO
          <button type="button" id="eyeToggleValores" style="position: absolute; left: 100%; margin-left: 8px; background:none; border:none; color:inherit; font-size:18px; cursor:pointer; padding:0; outline:none; display:flex; align-items:center; justify-content:center; width: 30px; height: 30px;" title="Ocultar/Mostrar Valores">👁️</button>
        </span>
      `;
      document.getElementById("eyeToggleValores").addEventListener("click", toggleOcultarValores);
    }
    const eyeTotalBtn = document.getElementById("eyeToggleValores");
    if (eyeTotalBtn) eyeTotalBtn.textContent = valoresOcultos ? "🙈" : "👁️";
  }

  const headerActions = document.querySelector(".header-actions-bar");
  if (headerActions) {
    headerActions.style.alignItems = "stretch"; 
    if (!document.getElementById("eyeToggleValoresHeader")) {
      const eyeBtnHeader = document.createElement("button");
      eyeBtnHeader.id = "eyeToggleValoresHeader";
      eyeBtnHeader.className = "btn-gray";
      eyeBtnHeader.style.cssText = "padding: 0; font-size: 18px; width: 44px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border-radius: 12px;";
      eyeBtnHeader.title = "Ocultar/Mostrar Valores Globalmente";
      eyeBtnHeader.onclick = toggleOcultarValores;
      headerActions.insertBefore(eyeBtnHeader, headerActions.firstChild);
    }
    const eyeHeaderBtn = document.getElementById("eyeToggleValoresHeader");
    if (eyeHeaderBtn) eyeHeaderBtn.textContent = valoresOcultos ? "🙈" : "👁️";
  }

  const btnNovaSessao = document.querySelector('button[onclick*="novaLive"]');
  if (btnNovaSessao && !document.getElementById("eyeToggleValoresSessao")) {
    const parent = btnNovaSessao.parentNode;
    const wrapper = document.createElement("div");
    wrapper.style.display = "flex";
    wrapper.style.gap = "8px";
    wrapper.style.alignItems = "stretch"; 
    btnNovaSessao.style.marginLeft = "0";
    wrapper.style.marginLeft = "auto";
    
    parent.insertBefore(wrapper, btnNovaSessao);
    
    const eyeBtnSessao = document.createElement("button");
    eyeBtnSessao.id = "eyeToggleValoresSessao";
    eyeBtnSessao.className = "btn-gray";
    eyeBtnSessao.style.cssText = "padding: 0; font-size: 16px; width: 40px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border-radius: 10px;";
    eyeBtnSessao.title = "Ocultar/Mostrar Valores Globalmente";
    eyeBtnSessao.onclick = toggleOcultarValores;
    
    wrapper.appendChild(eyeBtnSessao);
    wrapper.appendChild(btnNovaSessao);
  }
  const eyeSessaoBtn = document.getElementById("eyeToggleValoresSessao");
  if (eyeSessaoBtn) eyeSessaoBtn.textContent = valoresOcultos ? "🙈" : "👁️";

  if (document.getElementById("historicoTotal")) {
    document.getElementById("historicoTotal").textContent = maskMoney(money(totalHistorico));
  }

  if (document.getElementById("lixeiraBtn")) document.getElementById("lixeiraBtn").textContent = `🗑️ Lixeira (${(state.lixeiraVendas || []).length})`;
  
  if (typeof renderizarResumoPeriodos === 'function') renderizarResumoPeriodos();
  if (typeof renderizarListaHistorico === 'function') renderizarListaHistorico();
  if (abaHistoricoAtiva === 'agendamentos' && typeof renderizarAgendamentos === 'function') renderizarAgendamentos();

  // ========================================================
// INTEGRAÇÃO DIRETA: V-BUCKS DO ITEM -> VALOR EM R$
// ========================================================

function calcularValorVendaPorRegras(vbucksTotal, itensVbucks = []) {
  const vb = Number(vbucksTotal) || 0;
  if (vb <= 0) return 0;

  if (typeof calcularPrecoPorVbucks === "function") {
    return Number(calcularPrecoPorVbucks(vb, itensVbucks).toFixed(2));
  }

  const modo = state?.modoPrecificacao || "padrao";
  const basePadrao = Number(state?.valorBase100 || 2.5);
  const baseNormal = Number(state?.volumeBaseNormal ?? state?.valorBase100 ?? 2.5);
  const basePromo = Number(state?.volumeBasePromo ?? state?.valorBasePromo ?? 2.0);
  const limite = Number(state?.volumeMeta ?? state?.limiteVolumePromo ?? 1500);
  const regra = String(state?.modoAplicacaoDesconto || state?.modoVolumeRegra || "individual").toLowerCase();
  const isIndividual = regra.includes("indivi") || regra.includes("item");

  if (modo === "global_promo") {
    const baseGlobal = Number(state?.valorBaseGlobal || basePadrao);
    return Number(((vb / 100) * baseGlobal).toFixed(2));
  }

  if (modo === "volume_promo") {
    if (isIndividual && Array.isArray(itensVbucks) && itensVbucks.length > 0) {
      const total = itensVbucks.reduce((acc, itemVb) => {
        const vItem = Number(itemVb) || 0;
        const bItem = vItem >= limite ? basePromo : baseNormal;
        return acc + (vItem / 100) * bItem;
      }, 0);
      return Number(total.toFixed(2));
    }
    const baseAcum = vb >= limite ? basePromo : baseNormal;
    return Number(((vb / 100) * baseAcum).toFixed(2));
  }

  return Number(((vb / 100) * basePadrao).toFixed(2));
}

function recalcularValorSugeridoPorItem() {
  const container = document.getElementById("itensGroupContainer");
  const inputsVb = container
    ? Array.from(container.querySelectorAll('input[id^="itemVbucksInput_"]'))
    : [];

  const itensVbList = inputsVb
    .filter((inp) => inp.value !== "")
    .map((inp) => Number(inp.value) || 0);

  const somaVb = itensVbList.reduce((acc, v) => acc + v, 0);
  const valorInput = document.getElementById("valorInput");

  if (somaVb > 0) {
    const valorSugerido = calcularValorVendaPorRegras(somaVb, itensVbList);
    if (valorInput) {
      valorInput.value = valorSugerido.toFixed(2).replace(".", ",");
      if (typeof ultimoValorSugeridoAuto !== "undefined") {
        ultimoValorSugeridoAuto = valorSugerido;
      }
      valorInput.dispatchEvent(new Event("input", { bubbles: true }));
      valorInput.dispatchEvent(new Event("change", { bubbles: true }));
    }
  } else if (valorInput) {
    valorInput.value = "";
    if (typeof ultimoValorSugeridoAuto !== "undefined") {
      ultimoValorSugeridoAuto = 0;
    }
    valorInput.dispatchEvent(new Event("input", { bubbles: true }));
    valorInput.dispatchEvent(new Event("change", { bubbles: true }));
  }

  if (typeof atualizarPreviewVBucks === "function") {
    atualizarPreviewVBucks();
  }
}

document.addEventListener("input", (e) => {
  if (e.target && e.target.id && e.target.id.startsWith("itemVbucksInput_")) {
    recalcularValorSugeridoPorItem();
  }
});

document.addEventListener("change", (e) => {
  if (e.target && (e.target.id.startsWith("itemVbucksInput_") || e.target.id === "quantidadeInput")) {
    recalcularValorSugeridoPorItem();
  }
});
}