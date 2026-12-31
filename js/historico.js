// ========================================================
// MÓDULO DO HISTÓRICO DE VENDAS E RESUMOS FINANCEIROS
// ========================================================

let historicoPaginaAtual = 1;
let historicoTermoBusca = "";

function estaPrivacidadeAtiva() {
  return document.body.classList.contains('privacidade-ativa') || 
         (document.getElementById('historicoTotal') && document.getElementById('historicoTotal').textContent.includes('*'));
}

function pMoeda(val) {
  return estaPrivacidadeAtiva() ? 'R$ *****' : money(val);
}

function pVbHistorico(vb) {
  return estaPrivacidadeAtiva() ? '🪙 •••••• V-Bucks' : `🪙 ${formatVBucks(vb)} V-Bucks`;
}

function pVbTabela(vb) {
  return estaPrivacidadeAtiva() ? '🪙 •••••• VB' : `🪙 ${formatVBucks(vb)} VB`;
}

function filtrarHistoricoInput(val) {
  historicoTermoBusca = String(val || "").trim().toLowerCase();
  historicoPaginaAtual = 1;
  if (document.getElementById("clearSearchBtn")) {
    document.getElementById("clearSearchBtn").style.display = historicoTermoBusca ? "block" : "none";
  }
  render();
}

function limparBuscaHistorico() {
  historicoTermoBusca = "";
  historicoPaginaAtual = 1;
  if (document.getElementById("inputBuscaGeralHistorico")) document.getElementById("inputBuscaGeralHistorico").value = "";
  if (document.getElementById("clearSearchBtn")) document.getElementById("clearSearchBtn").style.display = "none";
  render();
}

function mudarPaginaHistorico(p) {
  historicoPaginaAtual = p;
  render();
  if (document.querySelector(".history-search-bar-box")) {
    document.querySelector(".history-search-bar-box").scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function renderizarResumoPeriodos() {
  const periodosEl = document.getElementById("historicoPeriodos");
  if (!periodosEl) return;

  const historico = state.historicoVendas || [];
  const agoraData = new Date();
  
  const chaveData = v => {
    const partes = String(v.data || "").split("/");
    if (partes.length !== 3) return null;
    const d = new Date(Number(partes[2]), Number(partes[1]) - 1, Number(partes[0]));
    return Number.isNaN(d.getTime()) ? null : d;
  };
  
  const inicioSemana = d => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const dia = x.getDay();
    const dif = dia === 0 ? -6 : 1 - dia;
    x.setDate(x.getDate() + dif);
    return x;
  };
  
  const somaFiltro = fn => historico.filter(fn).reduce((s, v) => s + Number(v.valor || 0), 0);
  const somaVbucksFiltro = fn => historico.filter(fn).reduce((s, v) => s + (v.vbucks !== undefined ? Number(v.vbucks) : valorParaVBucks(v.valor, v.valorBaseMomento)), 0);
  const qtdPedidosFiltro = fn => historico.filter(fn).length;
  const qtdItensFiltro = fn => historico.filter(fn).reduce((s, v) => s + (Number(v.quantidade) || 1), 0);
  
  const diaParaFiltrar = typeof diaFiltroSelecionado !== 'undefined' && diaFiltroSelecionado ? diaFiltroSelecionado : obterDataHojeFormatada();
  
  const diaTotal = somaFiltro(v => v.data === diaParaFiltrar);
  const diaVbucks = somaVbucksFiltro(v => v.data === diaParaFiltrar);
  const diaPedidos = qtdPedidosFiltro(v => v.data === diaParaFiltrar);
  const diaItens = qtdItensFiltro(v => v.data === diaParaFiltrar);
  
  const semInicio = inicioSemana(agoraData);
  const semFim = new Date(semInicio);
  semFim.setDate(semFim.getDate() + 7);
  
  const semanaTotal = somaFiltro(v => { const d = chaveData(v); return d && d >= semInicio && d < semFim; });
  const semanaVbucks = somaVbucksFiltro(v => { const d = chaveData(v); return d && d >= semInicio && d < semFim; });
  const semanaPedidos = qtdPedidosFiltro(v => { const d = chaveData(v); return d && d >= semInicio && d < semFim; });
  const semanaItens = qtdItensFiltro(v => { const d = chaveData(v); return d && d >= semInicio && d < semFim; });
  
  let mesLocal = typeof mesFiltroSelecionado !== 'undefined' && mesFiltroSelecionado ? mesFiltroSelecionado : `${String(agoraData.getMonth() + 1).padStart(2, "0")}/${agoraData.getFullYear()}`;
  const [selM, selA] = mesLocal.split("/").map(Number);
  const mesTotalVendas = somaFiltro(v => { const d = chaveData(v); return d && d.getMonth() === (selM - 1) && d.getFullYear() === selA; });
  const mesVbucks = somaVbucksFiltro(v => { const d = chaveData(v); return d && d.getMonth() === (selM - 1) && d.getFullYear() === selA; });
  const mesPedidos = qtdPedidosFiltro(v => { const d = chaveData(v); return d && d.getMonth() === (selM - 1) && d.getFullYear() === selA; });
  const mesItens = qtdItensFiltro(v => { const d = chaveData(v); return d && d.getMonth() === (selM - 1) && d.getFullYear() === selA; });
  
  const margemReal = typeof MARGEM_LUCRO !== 'undefined' ? MARGEM_LUCRO : 0.5;
  
  const lucroVendasMes = mesTotalVendas * margemReal;
  const lucroApoiadorMes = Number(((state.apoiadorRegistros || {})[mesLocal] || {}).liquidoBrl || 0);
  
  let anoLocal = typeof anoFiltroSelecionado !== 'undefined' && anoFiltroSelecionado ? anoFiltroSelecionado : String(agoraData.getFullYear());
  const selAnoNum = Number(anoLocal);
  
  const anoTotalVendas = somaFiltro(v => { const d = chaveData(v); return d && d.getFullYear() === selAnoNum; });
  const anoVbucks = somaVbucksFiltro(v => { const d = chaveData(v); return d && d.getFullYear() === selAnoNum; });
  const anoPedidos = qtdPedidosFiltro(v => { const d = chaveData(v); return d && d.getFullYear() === selAnoNum; });
  const anoItens = qtdItensFiltro(v => { const d = chaveData(v); return d && d.getFullYear() === selAnoNum; });
  
  const lucroVendasAno = anoTotalVendas * margemReal;
  let lucroApoiadorAno = 0;
  Object.entries(state.apoiadorRegistros || {}).forEach(([k, reg]) => {
    if (k.endsWith(`/${selAnoNum}`)) lucroApoiadorAno += Number(reg.liquidoBrl || 0);
  });
  
  let totalLiquidoApoiadorGlobal = 0;
  Object.values(state.apoiadorRegistros || {}).forEach(reg => {
    totalLiquidoApoiadorGlobal += Number(reg.liquidoBrl || 0);
  });
  
  const totalHistorico = historico.reduce((s, v) => s + Number(v.valor || 0), 0);
  const lucroContinuoGeralVendas = totalHistorico * margemReal;
  
  periodosEl.innerHTML = `
    <div class="period-card period-card-calendar-container" style="position:relative; cursor:pointer;" onclick="toggleCalendarioPopover(event)">
      <div class="period-header-select"><span>📅</span><strong style="font-size:12px; color:var(--accent-light);">${diaParaFiltrar} ▾</strong></div>
      <strong>${pMoeda(diaTotal)}</strong>
      <small>${diaPedidos} pedidos (${diaItens} itens)</small>
      <small class="period-vbucks-text">${pVbHistorico(diaVbucks)}</small>
      ${typeof calPopoverAberto !== 'undefined' && calPopoverAberto && typeof gerarHtmlCalendarioPopover === 'function' ? gerarHtmlCalendarioPopover() : ""}
    </div>
    <div class="period-card">
      <span>📅 Esta semana</span>
      <strong>${pMoeda(semanaTotal)}</strong>
      <small>${semanaPedidos} pedidos (${semanaItens} itens)</small>
      <small class="period-vbucks-text">${pVbHistorico(semanaVbucks)}</small>
    </div>
    <div class="period-card period-card-mes-container" style="position:relative; cursor:pointer;" onclick="toggleMesPopover(event)">
      <div class="period-header-select"><span>🗓️</span><strong style="font-size:12px; color:var(--accent-light);">Mês ▾</strong></div>
      <strong>${pMoeda(mesTotalVendas)}</strong>
      <small>${mesPedidos} pedidos (${mesItens} itens)</small>
      <small class="period-vbucks-text">${pVbHistorico(mesVbucks)}</small>
      <div style="font-size:10px; margin-top:4px; border-top:1px solid rgba(255,255,255,0.06); padding-top:4px; line-height:1.3;">
        <span style="color:var(--muted);">Vendas:</span> ${pMoeda(lucroVendasMes)}<br>
        <span style="color:var(--muted);">Apoiador:</span> ${pMoeda(lucroApoiadorMes)}<br>
        <strong style="color:var(--green);">Total: ${pMoeda(lucroVendasMes + lucroApoiadorMes)}</strong>
      </div>
      ${typeof mesPopoverAberto !== 'undefined' && mesPopoverAberto && typeof gerarHtmlMesPopover === 'function' ? gerarHtmlMesPopover() : ""}
    </div>
    <div class="period-card period-card-ano-container" style="position:relative; cursor:pointer;" onclick="toggleAnoPopover(event)">
      <div class="period-header-select"><span>📆</span><strong style="font-size:12px; color:var(--accent-light);">Ano ${anoLocal} ▾</strong></div>
      <strong>${pMoeda(anoTotalVendas)}</strong>
      <small>${anoPedidos} pedidos (${anoItens} itens)</small>
      <small class="period-vbucks-text">${pVbHistorico(anoVbucks)}</small>
      <div style="font-size:10px; margin-top:4px; border-top:1px solid rgba(255,255,255,0.06); padding-top:4px; line-height:1.3;">
        <span style="color:var(--muted);">Vendas:</span> ${pMoeda(lucroVendasAno)}<br>
        <span style="color:var(--muted);">Apoiador:</span> ${pMoeda(lucroApoiadorAno)}<br>
        <strong style="color:var(--green);">Total: ${pMoeda(lucroVendasAno + lucroApoiadorAno)}</strong>
      </div>
      ${typeof anoPopoverAberto !== 'undefined' && anoPopoverAberto && typeof gerarHtmlAnoPopover === 'function' ? gerarHtmlAnoPopover() : ""}
    </div>
    <div class="period-card profit-card">
      <span>📈 Lucro Global</span>
      <strong>${pMoeda(lucroContinuoGeralVendas + totalLiquidoApoiadorGlobal)}</strong>
      <small style="color:var(--green); font-weight:700;">Vendas: ${pMoeda(lucroContinuoGeralVendas)}</small>
      <small style="color:var(--accent-light); font-weight:700;">Apoiador: ${pMoeda(totalLiquidoApoiadorGlobal)}</small>
    </div>`;
}

function renderizarListaHistorico() {
  const historicoContainer = document.getElementById("historico");
  if (!historicoContainer) return;

  const historico = state.historicoVendas || [];
  const listaComIndices = historico.map((v, originalIdx) => ({ ...v, originalIdx, numeroPedido: `#${String(originalIdx + 1).padStart(2, "0")}` })).reverse();
  let listaFiltrada = listaComIndices;
  
  if (historicoTermoBusca) {
    listaFiltrada = listaComIndices.filter(v => JSON.stringify(v).toLowerCase().includes(historicoTermoBusca));
  }
  
  const totalItensFiltrados = listaFiltrada.length;
  const itensLimit = typeof ITENS_POR_PAGINA !== 'undefined' ? ITENS_POR_PAGINA : 8; 
  const totalPaginas = Math.ceil(totalItensFiltrados / itensLimit) || 1;
  
  if (historicoPaginaAtual > totalPaginas) historicoPaginaAtual = totalPaginas;
  if (historicoPaginaAtual < 1) historicoPaginaAtual = 1;
  
  const itensPagina = listaFiltrada.slice((historicoPaginaAtual - 1) * itensLimit, historicoPaginaAtual * itensLimit);
  
  if (itensPagina.length === 0) {
    historicoContainer.innerHTML = `<div class="empty">Nenhuma venda encontrada.</div>`;
  } else {
    historicoContainer.innerHTML = itensPagina.map(v => {
      const isBrinde = v.brinde === true || Number(v.valor || 0) === 0;
      let valorIdealSemDesconto = 0;
      let diferencaDesconto = 0;
      let vb = 0;
      const baseMomento = Number(v.valorBaseMomento || state.valorBase100 || 2.5);

      if (v.vbucks !== undefined && Number(v.vbucks) > 0) {
        vb = Number(v.vbucks);
        if (v.valorOriginal !== undefined && Number(v.valorOriginal) > 0) {
          valorIdealSemDesconto = Number(v.valorOriginal);
        } else if (typeof calcularPrecoPorVbucks === 'function') {
          const itensVbLista = Array.isArray(v.itens)
            ? v.itens.map(it => Number(it?.vbucks) || 0).filter(n => n > 0)
            : [];
          valorIdealSemDesconto = calcularPrecoPorVbucks(vb, itensVbLista);
        } else {
          valorIdealSemDesconto = (vb / 100) * baseMomento;
        }
        diferencaDesconto = valorIdealSemDesconto - Number(v.valor || 0);
      } else {
        vb = isBrinde
          ? 0
          : (typeof valorParaVBucks === 'function' ? valorParaVBucks(v.valor, baseMomento) : Math.round((Number(v.valor || 0) / baseMomento) * 100));
        valorIdealSemDesconto = isBrinde ? 0 : Number(v.valor || 0);
        diferencaDesconto = 0; 
      }

      if (Math.abs(diferencaDesconto) < 0.1) diferencaDesconto = 0;

      const brindeBadgeHtml = isBrinde
        ? `<div style="margin-top: 6px; font-size: 11px; color: #fff; background: linear-gradient(135deg, #8e44ff, #c0392b); padding: 2px 8px; border-radius: 6px; font-weight: 800; letter-spacing: 0.4px; display: inline-flex; align-items: center; gap: 4px;">🎁 BRINDE</div>`
        : "";

      const resumoDescontoHtml = (isBrinde && valorIdealSemDesconto > 0)
        ? `
          <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 2px; margin-bottom: 4px; padding-bottom: 4px; border-bottom: 1px dashed rgba(255,255,255,0.12); width: 100%; font-size: 11px;">
            <div style="color: var(--muted);">Valor: <span style="text-decoration: line-through; color: #ccc; font-weight: 600;">${money(valorIdealSemDesconto)}</span></div>
            <div style="color: #c084fc; font-weight: 700;">Desconto: -${money(valorIdealSemDesconto)}</div>
          </div>
          <div style="font-size: 10px; color: var(--muted); text-transform: uppercase; font-weight: 800; margin-bottom: 1px;">Total</div>
        `
        : (!isBrinde && diferencaDesconto > 0.01)
          ? `
            <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 2px; margin-bottom: 4px; padding-bottom: 4px; border-bottom: 1px dashed rgba(255,255,255,0.12); width: 100%; font-size: 11px;">
              <div style="color: var(--muted);">Valor: <span style="text-decoration: line-through; color: #ccc; font-weight: 600;">${money(valorIdealSemDesconto)}</span></div>
              <div style="color: #ffb74d; font-weight: 700;">🏷️ Desconto: -${money(diferencaDesconto)}</div>
            </div>
            <div style="font-size: 10px; color: var(--muted); text-transform: uppercase; font-weight: 800; margin-bottom: 1px;">Total</div>
          `
          : "";

      const obsHtml = v.observacao ? `<div style="margin-top: 6px; font-size: 12px; color: var(--accent-light); background: rgba(142,68,255,0.08); padding: 6px 10px; border-radius: 6px; border-left: 3px solid var(--accent); white-space: pre-wrap; word-break: break-word;">💬 <b>Observação:</b> ${esc(v.observacao)}</div>` : "";
      
      let itensHtml = "";
      const listaItensHtml = Array.isArray(v.itens) && v.itens.length > 0 ? v.itens : (v.item ? [{ tipo: "Outro", nome: v.item }] : []);
      if (!Array.isArray(listaItensHtml) || listaItensHtml.length === 0) {
        itensHtml = "🎁 —";
      } else {
        itensHtml = listaItensHtml.map((itemObj, n) => {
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
      
            if (itemObj.contaEnvio && itemObj.contaEnvio !== "" && itemObj.contaEnvio !== v.conta) {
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

      let breakdownHtml = "";
      const listaItensBreakdown = Array.isArray(v.itens) && v.itens.length > 0 ? v.itens : (v.item ? [{ tipo: "Outro", nome: v.item }] : []);
      
      if (listaItensBreakdown.length > 1 && !isBrinde) {
          const vbTotal = v.vbucks !== undefined ? Number(v.vbucks) : valorParaVBucks(v.valor, v.valorBaseMomento);
          const valorTotal = Number(v.valor || 0);
          let linhasSubtotais = "";
          
          listaItensBreakdown.forEach(it => {
              let itName = typeof it === 'string' ? it : (it.nome || "");
              let itVb = typeof it === 'string' ? 0 : (Number(it.vbucks) || 0);
              
              if (itVb > 0 && vbTotal > 0) {
                  let calcRs = (itVb / vbTotal) * valorTotal;
                  let nLimpo = itName.length > 18 ? itName.substring(0, 18) + "..." : itName;
                  linhasSubtotais += `<div style="font-size: 11px; color: var(--muted); margin-bottom: 2px;">${esc(nLimpo)}: <span style="color:#fff; font-weight:600;">${money(calcRs)}</span></div>`;
              }
          });
          
          if (linhasSubtotais) {
              breakdownHtml = `
                  <div style="display: flex; flex-direction: column; align-items: flex-end; margin-bottom: 6px; padding-bottom: 6px; border-bottom: 1px dashed rgba(255,255,255,0.15); width: 100%;">
                      <div style="font-size: 10px; color: var(--accent-light); font-weight: 800; margin-bottom: 4px; text-transform: uppercase;">Subtotais</div>
                      ${linhasSubtotais}
                  </div>
              `;
          }
      }

      return `
        <div class="history-card">
          <div class="history-main">
            <div class="history-number">${v.numeroPedido}</div>
            <div class="history-info">
              <div class="history-account"><span class="copyable-text" onclick="copiarTexto('${esc(v.conta)}', 'Conta', event)">${esc(v.conta)}</span></div>
              <div class="history-client" style="display: flex; flex-direction: column; gap: 4px; margin-top: 8px;">
                <div style="color: #fff; font-weight: 700;">👤 <span class="copyable-text" onclick="copiarTexto('${esc(v.cliente)}', 'Cliente', event)">${esc(v.cliente)}</span></div>
                <div style="color: var(--accent-light); font-weight: 600;">🎮 <span class="copyable-text" onclick="copiarTexto('${esc(v.nickCliente)}', 'Nick', event)">${esc(v.nickCliente)}</span></div>
                <div style="display: flex; gap: 12px; color: var(--muted); font-size: 12px; white-space: nowrap; flex-wrap: wrap;">
                  ${v.whatsapp ? `<span>📱 <span class="copyable-text" onclick="copiarTexto('${esc(v.whatsapp)}', 'WhatsApp', event)">${esc(v.whatsapp)}</span></span>` : `<span>📱 —</span>`}
                  ${v.tiktok ? `<span>${typeof TIKTOK_SVG !== 'undefined' ? TIKTOK_SVG : '🎵'} <span class="copyable-text" onclick="copiarTexto('${esc(v.tiktok)}', 'TikTok', event)">${esc(v.tiktok)}</span></span>` : `<span>${typeof TIKTOK_SVG !== 'undefined' ? TIKTOK_SVG : '🎵'} —</span>`}
                </div>
              </div>
              <div class="history-item" style="margin-top: 8px;">${itensHtml}</div>
              <div class="history-date">📅 ${esc(v.data)} às ${esc(v.hora)}</div>
              ${obsHtml}
            </div>
            
            <div style="display: flex; flex-direction: column; align-items: flex-end; justify-content: flex-start; min-width: 155px;">
              ${breakdownHtml}
              ${resumoDescontoHtml}
              <div style="display: flex; flex-direction: column; align-items: flex-end;">
                 ${(!resumoDescontoHtml && breakdownHtml) ? `<div style="font-size: 10px; color: var(--muted); text-transform: uppercase; font-weight: 800; margin-bottom: 2px;">Total da Venda</div>` : ''}
                 <div class="history-value">${money(v.valor)}</div>
              </div>
              ${brindeBadgeHtml}
            </div>
            
          </div>
          <div class="history-details">
            <span>🪙 ${formatVBucks(vb)} V-Bucks</span>
            <div class="history-actions">
              <button type="button" class="btn-gray" style="padding:6px 12px;" onclick="abrirModalDetalhesCliente('${esc(v.clienteId || v.cliente)}', '${esc(v.cliente)}')">👤 Perfil</button>
              <button type="button" class="btn-green" style="padding:6px 12px;" onclick="preencherNovaVenda('${esc(v.cliente).replace(/'/g, "\\'")}', '${esc(v.nickCliente).replace(/'/g, "\\'")}')">♻️ Repetir</button>
              <button type="button" class="btn-gray" onclick="abrirModalEdicaoPorId('${esc(v.id)}')">✏️ Editar</button>
              <button type="button" class="btn-danger" onclick="excluirHistoricoPorId('${esc(v.id)}')">🗑️ Excluir</button>
            </div>
          </div>
        </div>`;
    }).join("");
  }
  
  const paginacaoContainer = document.getElementById("historyPagination");
  if (paginacaoContainer) {
    if (totalItensFiltrados <= itensLimit) {
      paginacaoContainer.innerHTML = "";
    } else {
      let bHtml = "";
      for (let p = 1; p <= totalPaginas; p++) {
        if (p === 1 || p === totalPaginas || (p >= historicoPaginaAtual - 1 && p <= historicoPaginaAtual + 1)) {
          bHtml += `<button type="button" class="pagination-btn ${p === historicoPaginaAtual ? "active" : ""}" onclick="mudarPaginaHistorico(${p})">${p}</button>`;
        } else if (p === historicoPaginaAtual - 2 || p === historicoPaginaAtual + 2) {
          bHtml += `<span style="color:var(--muted); font-size:12px; padding:0 2px;">...</span>`;
        }
      }
      paginacaoContainer.innerHTML = `
        <div class="pagination-controls-row">
          <button type="button" class="pagination-btn" ${historicoPaginaAtual === 1 ? "disabled" : ""} onclick="mudarPaginaHistorico(${historicoPaginaAtual - 1})">‹ Anterior</button>
          ${bHtml}
          <button type="button" class="pagination-btn" ${historicoPaginaAtual === totalPaginas ? "disabled" : ""} onclick="mudarPaginaHistorico(${historicoPaginaAtual + 1})">Próxima ›</button>
        </div>
      `;
    }
  }

  const balancoContent = document.getElementById("financialBalanceContent");
  if (balancoContent && balancoContent.style.display === "block") {
    renderizarBalancoFinanceiro();
  }
}

function abrirPainelContas() {
  const content = document.getElementById("financialBalanceContent");
  const arrow = document.getElementById("financialToggleArrow");
  if (!content) return;

  if (content.style.display === "none" || content.style.display === "") {
    content.style.display = "block";
    if (arrow) arrow.textContent = "▴";
    renderizarBalancoFinanceiro(); 
  } else {
    content.style.display = "none";
    if (arrow) arrow.textContent = "▾";
  }
}

function renderizarBalancoFinanceiro() {
  const container = document.getElementById("financialBalanceContent");
  if (!container) return;

  const historico = state.historicoVendas || [];
  const contasRegistradas = state.contas || [];
  
  const mLucro = typeof MARGEM_LUCRO !== 'undefined' ? MARGEM_LUCRO : (100 / 310);
  const mCusto = typeof MARGEM_CUSTO !== 'undefined' ? MARGEM_CUSTO : (210 / 310);

  const balancoContas = {};

  contasRegistradas.forEach(c => {
    balancoContas[c.nome] = { totalVbucks: 0, totalValor: 0 };
  });

  historico.forEach(v => {
    const valorVenda = Number(v.valor || 0);
    const vbVenda = v.vbucks !== undefined ? Number(v.vbucks) : valorParaVBucks(v.valor, v.valorBaseMomento);
    
    if (!v.itens || v.itens.length === 0) {
      if (!balancoContas[v.conta]) balancoContas[v.conta] = { totalVbucks: 0, totalValor: 0 };
      balancoContas[v.conta].totalValor += valorVenda;
      balancoContas[v.conta].totalVbucks += vbVenda;
      return;
    }

    const vbTotalDosItensParaDivisao = v.itens.reduce((sum, item) => sum + (Number(item.vbucks) || 0), 0);
    
    v.itens.forEach(item => {
      const contaEnvioItem = item.contaEnvio || v.conta;
      if (!balancoContas[contaEnvioItem]) {
        balancoContas[contaEnvioItem] = { totalVbucks: 0, totalValor: 0 };
      }

      const vbItem = Number(item.vbucks) || 0;
      let valorRateadoItem = 0;
      let vbRealDoItem = vbItem;
      
      if (vbItem > 0 && vbTotalDosItensParaDivisao > 0) {
        valorRateadoItem = (vbItem / vbTotalDosItensParaDivisao) * valorVenda;
      } else if (vbItem === 0 && v.itens.length > 0) {
        valorRateadoItem = valorVenda / v.itens.length;
        vbRealDoItem = vbVenda / v.itens.length;
      }

      balancoContas[contaEnvioItem].totalVbucks += vbRealDoItem;
      balancoContas[contaEnvioItem].totalValor += valorRateadoItem;
    });
  });

  const arrayBalanco = Object.keys(balancoContas).map(nome => {
    const arr = balancoContas[nome];
    const lucroLiquido = arr.totalValor * mLucro;
    const custoEstimado = arr.totalValor * mCusto;
    return {
      nome: nome,
      vbucks: arr.totalVbucks,
      custo: custoEstimado,
      lucro: lucroLiquido,
      bruto: arr.totalValor
    };
  }).sort((a, b) => {
    const indexA = contasRegistradas.findIndex(c => c.nome === a.nome);
    const indexB = contasRegistradas.findIndex(c => c.nome === b.nome);
    const pesoA = indexA !== -1 ? indexA : 999;
    const pesoB = indexB !== -1 ? indexB : 999;
    return pesoA - pesoB;
  }); 

  if (arrayBalanco.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding: 20px; color: var(--muted); font-size: 13px;">Nenhum dado financeiro para exibir.</div>`;
    return;
  }

  const totaisGerais = arrayBalanco.reduce((acc, item) => {
    acc.vbucks += item.vbucks;
    acc.custo += item.custo;
    acc.lucro += item.lucro;
    acc.bruto += item.bruto;
    return acc;
  }, { vbucks: 0, custo: 0, lucro: 0, bruto: 0 });

  container.innerHTML = `
    <div style="overflow-x: auto; margin-top: 10px;">
      <table class="financial-table" style="width: 100%; border-collapse: collapse; text-align: right;">
        <thead>
          <tr>
            <th style="padding: 10px; text-align: left; border-bottom: 1px solid var(--border); color: var(--muted);">Nome da Conta</th>
            <th style="padding: 10px; border-bottom: 1px solid var(--border); color: var(--muted);">V-Bucks Vendidos</th>
            <th style="padding: 10px; border-bottom: 1px solid var(--border); color: var(--muted);">Custo Estimado</th>
            <th style="padding: 10px; border-bottom: 1px solid var(--border); color: var(--muted);">Lucro Líquido</th>
            <th style="padding: 10px; border-bottom: 1px solid var(--border); color: var(--muted);">Total Arrecadado</th>
          </tr>
        </thead>
        <tbody>
          ${arrayBalanco.map(item => `
            <tr>
              <td style="padding: 10px; text-align: left; border-bottom: 1px solid var(--border); font-weight: 700; color: #fff;">${esc(item.nome)}</td>
              <td style="padding: 10px; border-bottom: 1px solid var(--border); color: #ffb74d; font-weight: 700;">${pVbTabela(item.vbucks)}</td>
              <td style="padding: 10px; border-bottom: 1px solid var(--border); color: #ff6b81;">${pMoeda(item.custo)}</td>
              <td style="padding: 10px; border-bottom: 1px solid var(--border); color: var(--green); font-weight: 800;">${pMoeda(item.lucro)}</td>
              <td style="padding: 10px; border-bottom: 1px solid var(--border); font-weight: 700; color: var(--accent-light);">${pMoeda(item.bruto)}</td>
            </tr>
          `).join("")}
        </tbody>
        <tfoot style="background: rgba(142,68,255,0.1); border-top: 2px solid var(--accent-light);">
          <tr>
            <td style="padding: 12px 10px; text-align: left; font-weight: 900; color: #fff; text-transform: uppercase;">Total Geral</td>
            <td style="padding: 12px 10px; color: #ffb74d; font-weight: 900;">${pVbTabela(totaisGerais.vbucks)}</td>
            <td style="padding: 12px 10px; color: #ff6b81; font-weight: 900;">${pMoeda(totaisGerais.custo)}</td>
            <td style="padding: 12px 10px; color: var(--green); font-weight: 900;">${pMoeda(totaisGerais.lucro)}</td>
            <td style="padding: 12px 10px; color: var(--accent-light); font-weight: 900;">${pMoeda(totaisGerais.bruto)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  `;
}

function abrirModalEdicaoPorId(vendaId, origemClienteId = null, origemClienteNome = null) {
  const i = (state.historicoVendas || []).findIndex(v => v.id === vendaId);
  if (i < 0) return;
  const venda = state.historicoVendas[i];

  if (origemClienteId) {
    clienteOrigemEdicao = { id: origemClienteId, nome: origemClienteNome || venda.cliente };
  }

  const tipoInput = document.getElementById("editTipoRegistro");
  if (tipoInput) tipoInput.value = "venda";
  
  document.getElementById("editSaleTitle").innerHTML = "✏️ Editar Registro de Venda";
  document.getElementById("editVendaId").value = vendaId;
  
  const selectConta = document.getElementById("editContaSelect");
  if (selectConta) {
    selectConta.innerHTML = (state.contas || []).map(c => `
      <option value="${esc(c.nome)}" ${c.nome === venda.conta ? "selected" : ""}>
        ${esc(c.nome)} (${formatVBucks(c.vbucks)} VB)
      </option>`).join("");
    selectConta.value = venda.conta;
  }

  document.getElementById("editClientInput").value = venda.cliente || "";
  document.getElementById("editNickInput").value = venda.nickCliente || "";
  if (document.getElementById("editWhatsappInput")) document.getElementById("editWhatsappInput").value = venda.whatsapp || "";
  if (document.getElementById("editTiktokInput")) document.getElementById("editTiktokInput").value = venda.tiktok || "";
  document.getElementById("editObservacaoInput").value = venda.observacao || "";
  
  const inputDataCriacao = document.getElementById("editDataInput");
  const inputHoraCriacao = document.getElementById("editHoraInput");
  if (inputDataCriacao) {
    inputDataCriacao.value = venda.data || "";
    inputDataCriacao.readOnly = false;
    inputDataCriacao.style.opacity = "1";
    inputDataCriacao.style.cursor = "text";
  }
  if (inputHoraCriacao) {
    inputHoraCriacao.value = venda.hora || "";
    inputHoraCriacao.readOnly = false;
    inputHoraCriacao.style.opacity = "1";
    inputHoraCriacao.style.cursor = "text";
  }

  // 🚀 CORREÇÃO DO BUG DO VALOR (Lê número correto independente se foi salvo com . ou ,)
  let valStr = String(venda.valor || "0");
  if (valStr.includes(',')) {
      valStr = valStr.replace(/\./g, '').replace(',', '.');
  }
  const editValorInputEl = document.getElementById("editValorInput");
  if (editValorInputEl) {
    editValorInputEl.value = Number(valStr).toFixed(2);
  }
  
  const elDataEnvioContainer = document.getElementById("editDataEnvioContainer");
  if (elDataEnvioContainer) elDataEnvioContainer.style.display = "none";
  if (typeof atualizarPreviewVBucksEdicao === 'function') atualizarPreviewVBucksEdicao();

  const inputsSuperiores = [
      { id: 'editClientInput', tipo: 'cliente' },
      { id: 'editNickInput', tipo: 'nick' },
      { id: 'editWhatsappInput', tipo: 'whatsapp' },
      { id: 'editTiktokInput', tipo: 'tiktok' }
  ];

  inputsSuperiores.forEach(cfg => {
      const el = document.getElementById(cfg.id);
      if (el) {
          el.setAttribute("autocomplete", "off");
          el.setAttribute("oninput", `window.onInputEdicaoCustom('${cfg.tipo}', '${cfg.id}', this.value)`);
          if (el.parentElement.style.position !== "relative") {
              el.parentElement.style.position = "relative";
          }
          if (!document.getElementById(cfg.id + "_drop")) {
              el.insertAdjacentHTML('afterend', `<div id="${cfg.id}_drop" class="autocomplete-edicao-drop autocomplete-dropdown" style="display:none; position:absolute; z-index:99999; background:#1a1025; border:1px solid var(--accent); border-radius:8px; width:100%; max-height:200px; overflow-y:auto; box-shadow: 0 4px 15px rgba(0,0,0,0.5); top: 100%; left: 0;"></div>`);
          }
      }
  });

  const container = document.getElementById("editItensListContainer");
  const itens = Array.isArray(venda.itens) && venda.itens.length ? venda.itens : [venda.item || ""];

  container.innerHTML = itens.map((itemObj, idx) => {
    let tipo = "Outro", nome = "", presente = "", vbucks = "", contaEnvio = "";
    let isEnviado = false;
    if (typeof itemObj === "string") {
      const parsed = typeof parseItemString === 'function' ? parseItemString(itemObj) : {tipo: "Outro", nome: itemObj};
      tipo = parsed.tipo; nome = parsed.nome;
    } else if (itemObj) {
      tipo = itemObj.tipo || "Outro"; nome = itemObj.nome || ""; presente = itemObj.presente || ""; vbucks = itemObj.vbucks || ""; contaEnvio = itemObj.contaEnvio || ""; isEnviado = itemObj.enviadoAvulso === true;
    }
    const cats = typeof CATEGORIAS_ITENS !== 'undefined' ? CATEGORIAS_ITENS : ["Traje", "Gesto", "Picareta", "Música", "Pacote", "Pacotão", "Asa-delta", "Envelopamento", "Calçado", "Acessório", "Carro", "Mascote", "Outro"];
    const optionsHtml = cats.map(c => `<option value="${c}" ${c === tipo ? "selected" : ""}>${c}</option>`).join("");
    
    const contasOptions = (state.contas || []).filter(c => c.ativa).map(c => `<option value="${esc(c.nome)}" ${c.nome === contaEnvio ? "selected" : ""}>${esc(c.nome)}</option>`).join("");
    const seletorContaHtml = itens.length >= 2 
      ? `<select class="edit-modal-item-conta" style="padding: 4px 8px; font-size: 11px; border-radius: 6px; background: rgba(0,0,0,0.2); color: var(--accent-light); border: 1px solid rgba(142,68,255,0.3); outline: none; cursor: pointer; margin-left: 8px;">
           <option value="">Seguir Conta Principal</option>
           ${contasOptions}
         </select>`
      : `<input type="hidden" class="edit-modal-item-conta" value="">`;

    return `
      <div class="item-picker-box" style="margin-top: 0; margin-bottom: 8px; width: 100%;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
          <div style="display:flex; align-items:center;">
            <label style="font-size:12px;">Item ${idx + 1}</label>
            ${seletorContaHtml}
          </div>
          ${itens.length > 1 ? `<button type="button" class="btn-danger close-modal-btn" style="padding:2px 6px;" onclick="this.closest('.item-picker-box').remove(); if(typeof atualizarCalculoEdicaoAutomatico === 'function') atualizarCalculoEdicaoAutomatico();">✕</button>` : ""}
        </div>
        
        <div class="item-picker-row" style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
          <input type="hidden" class="edit-modal-item-enviado" value="${isEnviado ? "true" : "false"}">
          <select class="item-type-select edit-modal-item-type" id="itemTypeSelect_edit_hist_${idx}" style="flex: 1; min-width: 90px; padding: 10px;">${optionsHtml}</select>
          
          <div style="position: relative; flex: 2; min-width: 140px;">
            <input class="item-name-input edit-modal-item-name" id="itemNameInput_edit_hist_${idx}" type="text" maxlength="120" value="${esc(nome)}" placeholder="Nome do item" style="width: 100%; padding: 10px;" oninput="window.onInputEdicaoCustom('item', 'itemNameInput_edit_hist_${idx}', this.value)" autocomplete="off">
            <div id="itemNameInput_edit_hist_${idx}_drop" class="autocomplete-edicao-drop autocomplete-dropdown" style="display:none; position:absolute; z-index:99999; background:#1a1025; border:1px solid var(--accent); border-radius:8px; width:100%; max-height:200px; overflow-y:auto; box-shadow: 0 4px 15px rgba(0,0,0,0.5); top: 100%; left: 0;"></div>
          </div>

          <input class="item-vbucks-input edit-modal-item-vbucks" id="itemVbucksInput_edit_hist_${idx}" type="number" step="50" min="0" value="${esc(vbucks)}" placeholder="V-Bucks" style="flex: 0.8; min-width: 80px; padding: 10px; text-align: center;" oninput="if(typeof atualizarCalculoEdicaoAutomatico === 'function') atualizarCalculoEdicaoAutomatico()">
          
          <div style="position: relative; flex: 1.5; min-width: 110px;">
            <input class="item-name-input edit-modal-item-presente" id="itemPresenteInput_edit_hist_${idx}" type="text" maxlength="80" value="${esc(presente)}" placeholder="🎁 P/ Nick" style="width: 100%; padding: 10px;" oninput="window.onInputEdicaoCustom('presente', 'itemPresenteInput_edit_hist_${idx}', this.value)" autocomplete="off">
            <div id="itemPresenteInput_edit_hist_${idx}_drop" class="autocomplete-edicao-drop autocomplete-dropdown" style="display:none; position:absolute; z-index:99999; background:#1a1025; border:1px solid var(--accent); border-radius:8px; width:100%; max-height:200px; overflow-y:auto; box-shadow: 0 4px 15px rgba(0,0,0,0.5); top: 100%; left: 0;"></div>
          </div>
        </div>
      </div>`;
  }).join("");

  if (typeof atualizarCalculoEdicaoAutomatico === 'function') {
      atualizarCalculoEdicaoAutomatico();
  }
  document.getElementById("editSaleModal").style.display = "flex";
}

window.removerAcentosCustom = function(str) {
    if (!str) return "";
    return String(str).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
};

window.onInputEdicaoCustom = function(tipo, inputId, val) {
    const drop = document.getElementById(inputId + "_drop");
    if (!drop) return;
    
    document.querySelectorAll('.autocomplete-edicao-drop').forEach(el => el.style.display = 'none');
    
    if (!val || val.trim() === "") return;
    const search = window.removerAcentosCustom(val);
    const results = new Map();

    (state.historicoVendas || []).forEach(v => {
        if (tipo === 'cliente' && v.cliente && window.removerAcentosCustom(v.cliente).includes(search)) {
            results.set(v.cliente, { name: v.cliente, nick: v.nickCliente, wpp: v.whatsapp, tk: v.tiktok });
        }
        if (tipo === 'nick' && v.nickCliente && window.removerAcentosCustom(v.nickCliente).includes(search)) {
            results.set(v.nickCliente, { name: v.nickCliente });
        }
        if (tipo === 'whatsapp' && v.whatsapp && window.removerAcentosCustom(v.whatsapp).includes(search)) {
            results.set(v.whatsapp, { name: v.whatsapp });
        }
        if (tipo === 'tiktok' && v.tiktok && window.removerAcentosCustom(v.tiktok).includes(search)) {
            results.set(v.tiktok, { name: v.tiktok });
        }
        if (tipo === 'item') {
            if (v.itens && v.itens.length > 0) {
                v.itens.forEach(it => {
                    if (it.nome && window.removerAcentosCustom(it.nome).includes(search)) {
                        results.set(it.nome, { name: it.nome, vbucks: it.vbucks, tipo: it.tipo });
                    }
                });
            } else if (v.item && window.removerAcentosCustom(v.item).includes(search)) {
                results.set(v.item, { name: v.item, vbucks: v.vbucks });
            }
        }
        if (tipo === 'presente') {
            if (v.itens) {
                v.itens.forEach(it => {
                    if (it.presente && window.removerAcentosCustom(it.presente).includes(search)) {
                        results.set(it.presente, { name: it.presente });
                    }
                });
            }
        }
    });

    if (tipo === 'cliente') {
        Object.keys(state.clientesInfo || {}).forEach(c => {
            if (window.removerAcentosCustom(c).includes(search)) results.set(c, { name: c });
        });
    }

    const matches = Array.from(results.values()).slice(0, 8);
    if (matches.length === 0) return;

    drop.innerHTML = matches.map(m => {
        const safeName = typeof esc === 'function' ? esc(m.name).replace(/'/g, "\\'") : m.name.replace(/'/g, "\\'");
        let displayHtml = `<span style="font-weight: bold; color: #fff;">${typeof esc === 'function' ? esc(m.name) : m.name}</span>`;
        
        if (tipo === 'item' && m.vbucks) {
            displayHtml = `<span style="color: #ffb74d; font-weight: bold; margin-right: 6px;">[${m.vbucks} VB]</span> ${displayHtml}`;
        }

        return `<div style="padding: 10px; cursor: pointer; border-bottom: 1px solid rgba(255,255,255,0.05); font-size: 13px; display: flex; align-items: center;" 
                     onmouseover="this.style.background='rgba(142,68,255,0.2)'" 
                     onmouseout="this.style.background='transparent'" 
                     onmousedown="window.selecionarEdicaoCustom('${tipo}', '${inputId}', '${safeName}', '${m.vbucks || ''}'); return false;">
                    ${displayHtml}
                </div>`;
    }).join("");
    
    drop.style.display = "block";
};

window.selecionarEdicaoCustom = function(tipo, inputId, valor, extraData) {
    const input = document.getElementById(inputId);
    if (input) {
        input.value = valor;
        input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    
    document.querySelectorAll('.autocomplete-edicao-drop').forEach(el => el.style.display = 'none');

    if (tipo === 'cliente') {
        const venda = (state.historicoVendas || []).find(v => v.cliente === valor);
        if (venda) {
            if (venda.nickCliente) document.getElementById("editNickInput").value = venda.nickCliente;
            if (venda.whatsapp) document.getElementById("editWhatsappInput").value = venda.whatsapp;
            if (venda.tiktok) document.getElementById("editTiktokInput").value = venda.tiktok;
        }
    } else if (tipo === 'item' && extraData) {
        const idxMatch = inputId.match(/\d+$/);
        if (idxMatch) {
            const idx = idxMatch[0];
            const prefix = inputId.includes('edit_hist') ? 'edit_hist' : 'edit_agenda';
            const vbucksInput = document.getElementById(`itemVbucksInput_${prefix}_${idx}`);
            if (vbucksInput) {
                vbucksInput.value = extraData;
                if (typeof atualizarCalculoEdicaoAutomatico === 'function') atualizarCalculoEdicaoAutomatico();
            }
        }
    }
};

document.addEventListener("mousedown", (e) => {
    if (!e.target.closest(".autocomplete-edicao-drop") && !e.target.closest("input")) {
        document.querySelectorAll('.autocomplete-edicao-drop').forEach(el => el.style.display = 'none');
    }
});