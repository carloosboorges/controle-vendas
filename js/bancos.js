// ==========================================
// MÓDULO DE BANCOS (Fechamento e Estatísticas)
// ==========================================

let bancoEmEdicaoId = null;

function obterMesAtualFormatado() {
    const d = new Date();
    return `${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

function obterDiaAtualFormatado() {
    if (typeof obterDataHojeFormatada === 'function') return obterDataHojeFormatada();
    return new Date().toLocaleDateString('pt-BR');
}

// Descobre a data de criação do banco (para nunca puxar vendas de antes do banco existir)
function obterDataCriacaoBanco(banco) {
    if (!banco) return 0;

    if (banco.criadoEmMs === undefined && Number(banco.dataInicioMs) > 0) {
        banco.criadoEmMs = Number(banco.dataInicioMs);
        if (typeof save === 'function') save();
    }

    let criadoMs = Number(banco.criadoEmMs) || 0;
    if (!criadoMs && banco.id && String(banco.id).startsWith("banco-")) {
        const extraido = Number(String(banco.id).replace("banco-", ""));
        if (!Number.isNaN(extraido) && extraido > 1700000000000) {
            criadoMs = extraido;
        }
    }
    return criadoMs;
}

// 🚀 CONGELA O BANCO ATUAL NAS VENDAS ANTIGAS (para trocas futuras de conta nunca alterarem o passado)
function congelarBancosNasVendasAntigas() {
    if (!state || !state.contas) return;

    const contaBancoMap = {};
    (state.contas || []).forEach(c => {
        contaBancoMap[c.nome] = c.bancoId || "";
    });

    let alterou = false;
    const congelarLista = (lista) => {
        if (!Array.isArray(lista)) return;
        lista.forEach(v => {
            if (v.bancoId === undefined) {
                v.bancoId = contaBancoMap[v.conta] || "";
                alterou = true;
            }
            if (Array.isArray(v.itens)) {
                v.itens.forEach(item => {
                    if (item.bancoId === undefined) {
                        const cNome = item.contaEnvio || v.conta;
                        item.bancoId = contaBancoMap[cNome] || v.bancoId || "";
                        alterou = true;
                    }
                });
            }
        });
    };

    congelarLista(state.historicoVendas);
    congelarLista(state.vendas);

    if (alterou && typeof save === 'function') {
        save();
    }
}

// Mantém o fechamento de caixa original do modal da Sessão Atual (respeitando o banco carimbado na venda)
function saldoPorBanco() {
  const saldoBancos = {};
  const contaBancoMap = {};
  const contaValoresPorBanco = {};

  (state?.bancos || []).forEach(b => {
    saldoBancos[b.id] = { nome: b.nome, valor: 0, contas: [] };
    contaValoresPorBanco[b.id] = {};
  });

  (state?.contas || []).forEach(c => {
    contaBancoMap[c.nome] = c.bancoId || "banco-sem-categoria";
  });

  const registrarValor = (idDoBanco, nomeConta, val) => {
    const bId = idDoBanco || "banco-sem-categoria";
    if (!saldoBancos[bId]) {
      saldoBancos[bId] = { nome: "⚠️ Sem Banco Definido", valor: 0, contas: [] };
      contaValoresPorBanco[bId] = {};
    }
    saldoBancos[bId].valor += val;
    contaValoresPorBanco[bId][nomeConta] = (contaValoresPorBanco[bId][nomeConta] || 0) + val;
  };

  (state?.vendas || []).forEach(v => {
    const valor = Number(v.valor || 0);
    if (v.itens && v.itens.length > 0) {
      const vbTotal = v.itens.reduce((acc, it) => acc + (Number(it.vbucks) || 0), 0);
      v.itens.forEach(item => {
        const cNome = item.contaEnvio || v.conta;
        const bId = item.bancoId || v.bancoId || contaBancoMap[cNome] || "banco-sem-categoria";
        let valorItem = 0;
        if (Number(item.vbucks) > 0 && vbTotal > 0) {
          valorItem = (Number(item.vbucks) / vbTotal) * valor;
        } else {
          valorItem = valor / v.itens.length;
        }
        registrarValor(bId, cNome, valorItem);
      });
    } else {
      const bId = v.bancoId || contaBancoMap[v.conta] || "banco-sem-categoria";
      registrarValor(bId, v.conta, valor);
    }
  });

  Object.keys(saldoBancos).forEach(bId => {
    const mapaContas = contaValoresPorBanco[bId] || {};
    Object.entries(mapaContas).forEach(([nomeConta, val]) => {
      if (val > 0) {
        const formatoDinheiro = typeof money === 'function' ? money(val) : `R$ ${val.toFixed(2)}`;
        saldoBancos[bId].contas.push(`${nomeConta} (${formatoDinheiro})`);
      }
    });
  });

  return saldoBancos;
}

// 🚀 MOTOR DE ESTATÍSTICAS FINANCEIRAS POR BANCO
function calcularEstatisticasBancos() {
    congelarBancosNasVendasAntigas();

    const stats = {};
    const bancoCriacaoMap = {};
    const bancoObjMap = {};

    if (state.configBancos && state.configBancos.foiResetadoParaOntem) {
        state.configBancos.dataInicio = 0;
        delete state.configBancos.foiResetadoParaOntem;
        if (typeof save === 'function') save();
    }

    const resetsGlobaisPorMes = state.configBancos?.resetsPorMes || {};

    (state.bancos || []).forEach(b => {
        stats[b.id] = { dia: 0, semana: 0, mes: 0, total: 0 };
        bancoCriacaoMap[b.id] = obterDataCriacaoBanco(b);
        bancoObjMap[b.id] = b;
    });
    stats["sem-banco"] = { dia: 0, semana: 0, mes: 0, total: 0 };
    bancoCriacaoMap["sem-banco"] = 0;

    const historico = state.historicoVendas || [];
    
    const diaParaFiltrar = typeof diaFiltroSelecionado !== 'undefined' && diaFiltroSelecionado ? diaFiltroSelecionado : obterDiaAtualFormatado();
    const mesLocal = typeof mesFiltroSelecionado !== 'undefined' && mesFiltroSelecionado ? mesFiltroSelecionado : obterMesAtualFormatado();
    const [selM, selA] = mesLocal.split("/").map(Number);

    let refDate = new Date();
    const partesDia = diaParaFiltrar.split("/");
    if (partesDia.length === 3) {
        refDate = new Date(Number(partesDia[2]), Number(partesDia[1]) - 1, Number(partesDia[0]));
    }
    
    const dayOfWeek = refDate.getDay();
    const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; 
    const semInicio = new Date(refDate);
    semInicio.setDate(refDate.getDate() + diff);
    semInicio.setHours(0,0,0,0);
    
    const semFim = new Date(semInicio);
    semFim.setDate(semFim.getDate() + 7);

    const chaveData = dataStr => {
        const p = String(dataStr || "").split("/");
        if (p.length !== 3) return null;
        const d = new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
        return Number.isNaN(d.getTime()) ? null : d;
    };

    const contaBancoMap = {};
    (state.contas || []).forEach(c => {
        contaBancoMap[c.nome] = c.bancoId || "sem-banco";
    });

    const verificarResetDoMes = (bId, dataVenda, vendaMs) => {
        const d = chaveData(dataVenda);
        if (!d) return true;
        const mesDaVenda = `${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
        const resetIndividualMes = Number(bancoObjMap[bId]?.resetsPorMes?.[mesDaVenda]) || 0;
        const resetGlobalMes = Number(resetsGlobaisPorMes[mesDaVenda]) || 0;
        const corteMes = Math.max(resetIndividualMes, resetGlobalMes);
        return !(corteMes > 0 && vendaMs < corteMes);
    };

    historico.forEach(v => {
        const vendaMs = Number(v.criadoEmMs) || 0;
        const valor = Number(v.valor || 0);
        
        if (v.itens && v.itens.length > 0) {
            const vbTotalItens = v.itens.reduce((sum, item) => sum + (Number(item.vbucks) || 0), 0);
            v.itens.forEach(item => {
                const cNome = item.contaEnvio || v.conta;
                const bId = item.bancoId || v.bancoId || contaBancoMap[cNome] || "sem-banco";

                const criacaoBanco = bancoCriacaoMap[bId] ?? 0;
                if (criacaoBanco > 0 && vendaMs < criacaoBanco) return;
                
                let valorItem = 0;
                if (Number(item.vbucks) > 0 && vbTotalItens > 0) {
                    valorItem = (Number(item.vbucks) / vbTotalItens) * valor;
                } else if (Number(item.vbucks) === 0 && v.itens.length > 0) {
                    valorItem = valor / v.itens.length;
                }

                const contarNosPeriodos = verificarResetDoMes(bId, v.data, vendaMs);
                atribuirValorStats(stats, bId, valorItem, v.data, diaParaFiltrar, selM, selA, semInicio, semFim, chaveData, contarNosPeriodos);
            });
        } else {
            const bId = v.bancoId || contaBancoMap[v.conta] || "sem-banco";

            const criacaoBanco = bancoCriacaoMap[bId] ?? 0;
            if (criacaoBanco > 0 && vendaMs < criacaoBanco) return;

            const contarNosPeriodos = verificarResetDoMes(bId, v.data, vendaMs);
            atribuirValorStats(stats, bId, valor, v.data, diaParaFiltrar, selM, selA, semInicio, semFim, chaveData, contarNosPeriodos);
        }
    });

    return stats;
}

function atribuirValorStats(stats, bId, valor, dataVenda, diaParaFiltrar, selM, selA, semInicio, semFim, chaveData, contarNosPeriodos) {
    if (!stats[bId]) stats[bId] = { dia: 0, semana: 0, mes: 0, total: 0 };
    
    // 💰 Total Acumulado NUNCA zera com o botão "Zerar"
    stats[bId].total += valor;

    if (!contarNosPeriodos) return;

    if (dataVenda === diaParaFiltrar) {
        stats[bId].dia += valor;
    }
    
    const d = chaveData(dataVenda);
    if (!d) return;

    if (d >= semInicio && d < semFim) {
        stats[bId].semana += valor;
    }

    if (d.getMonth() + 1 === selM && d.getFullYear() === selA) {
        stats[bId].mes += valor;
    }
}

// 🚀 ZERAR APENAS O MÊS ATUAL DE UM BANCO (MESES PASSADOS E TOTAL ACUMULADO FICAM INTACTOS)
window.resetarBancoIndividual = function(id) {
    const banco = (state.bancos || []).find(b => b.id === id);
    if (!banco) return;

    const mesAtual = obterMesAtualFormatado();

    if (typeof abrirModalConfirmacao === 'function') {
        abrirModalConfirmacao(
            `🔄 Zerar Mês Atual de "${banco.nome}"`,
            `Isso vai zerar Dia, Esta Semana e o Mês Atual (${mesAtual}) de "${banco.nome}" a partir de AGORA.\n\nMeses anteriores (no filtro), o Total Acumulado e o histórico de vendas NÃO serão apagados.\n\nDeseja continuar?`,
            () => {
                if (banco.criadoEmMs === undefined) {
                    banco.criadoEmMs = obterDataCriacaoBanco(banco);
                }
                if (!banco.resetsPorMes) banco.resetsPorMes = {};
                banco.resetsPorMes[mesAtual] = Date.now();
                if (typeof save === 'function') save();
                renderizarAbaBancos();
                if (typeof mostrarNotificacao === 'function') mostrarNotificacao(`Mês ${mesAtual} de "${banco.nome}" zerado!`, "sucesso");
            }
        );
    }
};

// 🚀 ZERAR APENAS O MÊS ATUAL DE TODOS OS BANCOS (MESES PASSADOS E TOTAL ACUMULADO FICAM INTACTOS)
window.resetarSaldosBancos = function() {
    const mesAtual = obterMesAtualFormatado();

    if (typeof abrirModalConfirmacao === 'function') {
        abrirModalConfirmacao(
            `🔄 Zerar Mês Atual (${mesAtual})`,
            `Isso fará com que Dia, Esta Semana e o Mês Atual (${mesAtual}) de TODOS os bancos comecem do zero a partir de agora.\n\nMeses anteriores, o Total Acumulado e o histórico principal de vendas NÃO serão apagados.\n\nTem certeza?`,
            () => {
                if (!state.configBancos) state.configBancos = {};
                if (!state.configBancos.resetsPorMes) state.configBancos.resetsPorMes = {};
                state.configBancos.resetsPorMes[mesAtual] = Date.now();
                if (typeof save === 'function') save();
                renderizarAbaBancos();
                if (typeof mostrarNotificacao === 'function') mostrarNotificacao(`Mês ${mesAtual} zerado em todos os bancos!`, "sucesso");
            }
        );
    }
};

// 🚀 GATILHOS EXCLUSIVOS DOS CALENDÁRIOS DA ABA BANCO
window.abrirFiltroDiaBancos = function(e) {
    if (e) e.stopPropagation();
    if (typeof calPopoverAberto !== 'undefined') {
        calPopoverAberto = !calPopoverAberto;
        if (typeof mesPopoverAberto !== 'undefined') mesPopoverAberto = false;
        renderizarAbaBancos();
    }
};

window.abrirFiltroMesBancos = function(e) {
    if (e) e.stopPropagation();
    if (typeof mesPopoverAberto !== 'undefined') {
        mesPopoverAberto = !mesPopoverAberto;
        if (typeof calPopoverAberto !== 'undefined') calPopoverAberto = false;
        renderizarAbaBancos();
    }
};

// 🚀 RENDERIZA A ABA
function renderizarAbaBancos() {
    const container = document.getElementById("listaDeBancosContainer");
    
    if (typeof preencherSelectBancos === 'function') {
        preencherSelectBancos("novaContaBancoSelect", document.getElementById("novaContaBancoSelect")?.value || "");
        preencherSelectBancos("editContaBancoSelect", document.getElementById("editContaBancoSelect")?.value || "");
    }

    if (!container) return;

    const stats = calcularEstatisticasBancos();
    
    const diaParaFiltrar = typeof diaFiltroSelecionado !== 'undefined' && diaFiltroSelecionado ? diaFiltroSelecionado : obterDiaAtualFormatado();
    const mesLocal = typeof mesFiltroSelecionado !== 'undefined' && mesFiltroSelecionado ? mesFiltroSelecionado : obterMesAtualFormatado();

    let html = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; border-bottom: 1px dashed rgba(255,255,255,0.1); padding-bottom: 15px; flex-wrap: wrap; gap: 10px;">
            <h4 style="margin: 0; color: var(--muted); font-size: 14px;">Filtrar relatórios dos bancos (Atualização Automática):</h4>
            <button type="button" onclick="window.resetarSaldosBancos()" class="btn-gray" style="padding: 6px 15px; height: 36px; font-weight: bold; font-size: 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.2); cursor: pointer; transition: all 0.2s;" onmouseover="this.style.background='rgba(255,255,255,0.1)'" onmouseout="this.style.background='transparent'">🔄 Começar do Zero</button>
        </div>
        
        <div class="history-periods" style="margin-bottom: 30px;">
            <div class="period-card period-card-calendar-container" style="position:relative; cursor:pointer; min-width: 140px;" onclick="window.abrirFiltroDiaBancos(event)">
                <div class="period-header-select"><span>📅</span><strong style="font-size:12px; color:var(--accent-light);">Filtro Dia: ${diaParaFiltrar} ▾</strong></div>
                <small style="color:var(--muted); margin-top:4px;">Clique para mudar o dia</small>
                ${typeof calPopoverAberto !== 'undefined' && calPopoverAberto && typeof gerarHtmlCalendarioPopover === 'function' ? gerarHtmlCalendarioPopover() : ""}
            </div>
            
            <div class="period-card period-card-mes-container" style="position:relative; cursor:pointer; min-width: 140px;" onclick="window.abrirFiltroMesBancos(event)">
                <div class="period-header-select"><span>🗓️</span><strong style="font-size:12px; color:var(--accent-light);">Filtro Mês: ${mesLocal} ▾</strong></div>
                <small style="color:var(--muted); margin-top:4px;">Clique para mudar o mês</small>
                ${typeof mesPopoverAberto !== 'undefined' && mesPopoverAberto && typeof gerarHtmlMesPopover === 'function' ? gerarHtmlMesPopover() : ""}
            </div>
        </div>
    `;

    if (!state || !state.bancos || state.bancos.length === 0) {
        html += `<div style="text-align: center; color: var(--muted); padding: 15px; background: rgba(255,255,255,0.02); border-radius: 8px;">Nenhum banco cadastrado ainda. Digite o nome acima e clique em "Criar Banco"!</div>`;
    } else {
        state.bancos.forEach(b => {
            const s = stats[b.id] || { dia: 0, semana: 0, mes: 0, total: 0 };
            const nomeBancoSeguro = typeof esc === 'function' ? esc(b.nome) : b.nome;
            
            html += `
                <div style="background: rgba(0,0,0,0.3); padding: 18px 20px; border-radius: 12px; border-left: 4px solid var(--accent); margin-bottom: 20px; box-shadow: 0 4px 15px rgba(0,0,0,0.15);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 10px;">
                        <span style="color: #fff; font-weight: 900; font-size: 18px;">🏦 ${nomeBancoSeguro}</span>
                        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                            <button type="button" onclick="window.resetarBancoIndividual('${b.id}')" class="btn-gray" style="padding: 6px 14px; font-size: 11px; font-weight: bold; cursor: pointer; border-radius: 8px;">🔄 Zerar</button>
                            <button type="button" onclick="abrirModalEditarBanco('${b.id}')" class="btn-gray" style="padding: 6px 14px; font-size: 11px; font-weight: bold; cursor: pointer; border-radius: 8px;">✏️ Editar</button>
                            <button type="button" onclick="abrirModalExcluirBanco('${b.id}')" class="btn-danger" style="padding: 6px 14px; font-size: 11px; font-weight: bold; cursor: pointer; border-radius: 8px;">🗑️ Excluir</button>
                        </div>
                    </div>
                    
                    <div class="history-periods" style="margin-top: 8px; align-items: center;">
                        <div class="period-card" style="background: rgba(255,255,255,0.03);">
                            <span>📅 Dia (${diaParaFiltrar})</span>
                            <strong id="banco_dia_${b.id}" style="color: ${s.dia > 0 ? 'var(--green)' : '#fff'};">${money(s.dia)}</strong>
                        </div>
                        <div class="period-card" style="background: rgba(255,255,255,0.03);">
                            <span>📅 Esta Semana</span>
                            <strong id="banco_sem_${b.id}" style="color: ${s.semana > 0 ? 'var(--green)' : '#fff'};">${money(s.semana)}</strong>
                        </div>
                        <div class="period-card" style="background: rgba(0, 230, 118, 0.06); border: 1px solid rgba(0, 230, 118, 0.4);">
                            <span style="color: #80ffb7;">🗓️ Mês (${mesLocal})</span>
                            <strong id="banco_mes_${b.id}" style="color: ${s.mes > 0 ? 'var(--green)' : '#fff'};">${money(s.mes)}</strong>
                        </div>
                        <div class="period-card profit-card">
                            <span>💰 Total Acumulado</span>
                            <strong id="banco_tot_${b.id}" style="color: var(--accent-light);">${money(s.total)}</strong>
                        </div>
                    </div>
                </div>
            `;
        });

        const sSem = stats["sem-banco"];
        if (sSem && (sSem.total > 0)) {
            html += `
                <div style="background: rgba(244, 67, 54, 0.05); padding: 20px; border-radius: 12px; border-left: 4px solid #ff5252; margin-top: 30px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                        <span style="color: #ff5252; font-weight: 900; font-size: 16px;">⚠️ Valores Perdidos (Contas Sem Banco)</span>
                    </div>
                    <div class="history-periods" style="margin-top: 10px;">
                        <div class="period-card" style="background: rgba(255,255,255,0.03);">
                            <span>📅 Dia</span>
                            <strong id="banco_dia_sem_banco" style="color: rgba(255,255,255,0.8);">${money(sSem.dia)}</strong>
                        </div>
                        <div class="period-card" style="background: rgba(255,255,255,0.03);">
                            <span>📅 Esta Semana</span>
                            <strong id="banco_sem_sem_banco" style="color: rgba(255,255,255,0.8);">${money(sSem.semana)}</strong>
                        </div>
                        <div class="period-card" style="background: rgba(255,255,255,0.03);">
                            <span>🗓️ Mês</span>
                            <strong id="banco_mes_sem_banco" style="color: rgba(255,255,255,0.8);">${money(sSem.mes)}</strong>
                        </div>
                        <div class="period-card" style="background: rgba(244, 67, 54, 0.1); border-color: rgba(244, 67, 54, 0.3);">
                            <span style="color: #ff5252;">💰 Total Perdido</span>
                            <strong id="banco_tot_sem_banco" style="color: #ff5252;">${money(sSem.total)}</strong>
                        </div>
                    </div>
                </div>
            `;
        }
    }

    container.innerHTML = html;
}

function adicionarBancoAction() {
    const input = document.getElementById("novoNomeBancoInput");
    if (!input) return;
    
    const nome = input.value.trim();
    if (!nome) {
        if (typeof mostrarNotificacao === 'function') mostrarNotificacao("Digite o nome do banco.", "erro");
        return;
    }

    if (!state.bancos) state.bancos = [];
    const agora = Date.now();
    state.bancos.push({
        id: 'banco-' + agora,
        nome: nome,
        criadoEmMs: agora,
        resetsPorMes: {}
    });

    input.value = "";
    if (typeof save === 'function') save();
    renderizarAbaBancos();
    if (typeof render === 'function') render();
    if (typeof mostrarNotificacao === 'function') mostrarNotificacao("Banco criado com sucesso!", "sucesso");
}

function abrirModalEditarBanco(id) {
    const banco = (state.bancos || []).find(b => b.id === id);
    if (!banco) return;

    bancoEmEdicaoId = id;
    let modal = document.getElementById("modalEditarBancoCustom");

    if (!modal) {
        modal = document.createElement("div");
        modal.id = "modalEditarBancoCustom";
        modal.className = "modal-overlay";
        modal.style.cssText = "display: none; align-items: center; justify-content: center; z-index: 10500;";
        modal.innerHTML = `
            <div class="modal-card" style="max-width: 420px; width: 100%;">
                <div class="modal-head">
                    <h3 style="margin: 0; color: var(--accent-light);">✏️ Editar Banco</h3>
                    <button type="button" class="btn-danger close-modal-btn" onclick="fecharModalEditarBanco()">✕</button>
                </div>
                <div class="field" style="margin-top: 15px;">
                    <label>Novo Nome do Banco</label>
                    <input id="inputNomeBancoEditado" type="text" maxlength="60" placeholder="Ex: Nubank" />
                </div>
                <div style="display: flex; gap: 10px; margin-top: 20px;">
                    <button type="button" class="btn-green" style="flex: 1; padding: 10px;" onclick="salvarEdicaoBancoCustom()">💾 Salvar</button>
                    <button type="button" class="btn-gray" style="padding: 10px 16px;" onclick="fecharModalEditarBanco()">Cancelar</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    const input = document.getElementById("inputNomeBancoEditado");
    if (input) input.value = banco.nome;
    modal.style.display = "flex";
    if (input) {
        input.focus();
        input.select();
    }
}

function fecharModalEditarBanco() {
    const modal = document.getElementById("modalEditarBancoCustom");
    if (modal) modal.style.display = "none";
    bancoEmEdicaoId = null;
}

function salvarEdicaoBancoCustom() {
    const input = document.getElementById("inputNomeBancoEditado");
    if (!input || !bancoEmEdicaoId) return;

    const novoNome = input.value.trim();
    if (!novoNome) {
        if (typeof mostrarNotificacao === 'function') mostrarNotificacao("O nome do banco não pode ficar vazio.", "erro");
        return;
    }

    const banco = (state.bancos || []).find(b => b.id === bancoEmEdicaoId);
    if (banco) {
        banco.nome = novoNome;
        if (typeof save === 'function') save();
        renderizarAbaBancos();
        if (typeof render === 'function') render();
        if (typeof mostrarNotificacao === 'function') mostrarNotificacao("Banco atualizado com sucesso!", "sucesso");
    }

    fecharModalEditarBanco();
}

function abrirModalExcluirBanco(id) {
    const banco = (state.bancos || []).find(b => b.id === id);
    if (!banco) return;

    if (typeof abrirModalConfirmacao === 'function') {
        abrirModalConfirmacao(
            "🚨 Excluir Banco",
            `Tem certeza que deseja excluir o banco "${banco.nome}"?\nAs contas vinculadas a ele ficarão sem banco definido.`,
            () => {
                state.bancos = state.bancos.filter(b => b.id !== id);
                
                (state.contas || []).forEach(c => {
                    if (c.bancoId === id) c.bancoId = "";
                });
                
                if (typeof save === 'function') save();
                renderizarAbaBancos();
                if (typeof render === 'function') render();
                if (typeof mostrarNotificacao === 'function') mostrarNotificacao("Banco excluído com sucesso!", "sucesso");
            }
        );
    }
}

function abrirModalFecharCaixaBancos() {
    let modal = document.getElementById("modalFecharCaixaBancos");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "modalFecharCaixaBancos";
        modal.className = "modal-overlay";
        modal.style.cssText = "display: none; align-items: center; justify-content: center; z-index: 9999;";
        
        modal.innerHTML = `
            <div class="modal-card" style="max-width: 500px; width: 100%; max-height: 85vh; display: flex; flex-direction: column; padding: 25px;">
                <div class="modal-head" style="flex-shrink: 0; margin-bottom: 15px; border-bottom: 1px dashed rgba(255,255,255,0.1); padding-bottom: 12px;">
                    <h3 style="margin: 0; display: flex; align-items: center; gap: 8px; font-size: 20px;">🏦 Fechamento de Caixa</h3>
                    <button class="close-modal-btn btn-danger" onclick="fecharModalFecharCaixaBancos()" style="padding: 4px 10px;">✕</button>
                </div>
                
                <p style="flex-shrink: 0; color: var(--muted); font-size: 13px; margin-bottom: 15px;">
                    Confira abaixo a soma das vendas da sessão de hoje direcionadas para cada aplicativo de banco:
                </p>

                <div id="corpoModalBancos" style="overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 12px; padding-right: 5px; margin-bottom: 15px;">
                </div>
                
                <div style="flex-shrink: 0; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 15px;">
                    <button class="btn-green" onclick="fecharModalFecharCaixaBancos()" style="width: 100%; padding: 12px; font-weight: bold; font-size: 14px; cursor: pointer;">Tudo Certo ✅</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }
    
    const corpoModal = document.getElementById("corpoModalBancos");
    const saldos = saldoPorBanco();
    
    let html = "";
    let totalGeral = 0;

    for (const bancoId in saldos) {
        const banco = saldos[bancoId];
        if (banco.valor > 0) {
            totalGeral += banco.valor;
            const bgCor = "var(--accent-light)";
            const escFunc = typeof esc === 'function' ? esc : (s) => s;
            const moneyFunc = typeof money === 'function' ? money : (v) => `R$ ${v.toFixed(2)}`;
            
            html += `
                <div style="background: rgba(0,0,0,0.4); border: 1px solid rgba(255,255,255,0.05); border-left: 4px solid ${bgCor}; border-radius: 8px; padding: 15px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                        <span style="font-weight: bold; font-size: 16px; color: #fff;">${escFunc(banco.nome)}</span>
                        <span style="font-size: 20px; font-weight: 900; color: ${bgCor};">${moneyFunc(banco.valor)}</span>
                    </div>
                    <div style="font-size: 12px; color: var(--muted); line-height: 1.4;">
                        <strong style="color: #aaa;">Contas:</strong><br>
                        ${banco.contas.length > 0 ? banco.contas.join('<br>') : "—"}
                    </div>
                </div>
            `;
        }
    }

    if (html === "") {
        html = `<div style="text-align: center; color: var(--muted); padding: 30px; background: rgba(255,255,255,0.02); border-radius: 8px;">Caixa zerado. Nenhuma venda processada nesta sessão ainda.</div>`;
    } else {
        const moneyFunc = typeof money === 'function' ? money : (v) => `R$ ${v.toFixed(2)}`;
        html += `
            <div style="text-align: right; padding-top: 5px;">
                <span style="color: var(--muted); font-size: 14px;">Soma Total (Sessão):</span>
                <span style="font-size: 22px; font-weight: 900; color: #fff; margin-left: 10px;">${moneyFunc(totalGeral)}</span>
            </div>
        `;
    }

    corpoModal.innerHTML = html;
    modal.style.display = "flex";
}

function fecharModalFecharCaixaBancos() {
    const modal = document.getElementById("modalFecharCaixaBancos");
    if (modal) modal.style.display = "none";
}

let lastBancosState = {
    calAberto: false,
    mesAberto: false,
    diaFiltro: '',
    mesFiltro: '',
    diaSistema: obterDiaAtualFormatado(),
    mesSistema: obterMesAtualFormatado()
};

// 🚀 O OLHEIRO INVISÍVEL (com virada automática à meia-noite e virada de mês)
setInterval(() => {
    if (typeof state === 'undefined' || !state) return;

    const diaSistemaAtual = obterDiaAtualFormatado();
    const mesSistemaAtual = obterMesAtualFormatado();

    // Detecta virada de dia / virada de mês à 00:00 automaticamente
    if (lastBancosState.diaSistema !== diaSistemaAtual || lastBancosState.mesSistema !== mesSistemaAtual) {
        if (typeof diaFiltroSelecionado !== 'undefined' && diaFiltroSelecionado === lastBancosState.diaSistema) {
            diaFiltroSelecionado = diaSistemaAtual;
        }
        if (typeof mesFiltroSelecionado !== 'undefined' && mesFiltroSelecionado === lastBancosState.mesSistema) {
            mesFiltroSelecionado = mesSistemaAtual;
        }
        lastBancosState.diaSistema = diaSistemaAtual;
        lastBancosState.mesSistema = mesSistemaAtual;

        if (typeof abaHistoricoAtiva !== 'undefined' && abaHistoricoAtiva === 'bancos') {
            renderizarAbaBancos();
            return;
        }
    }

    if (typeof abaHistoricoAtiva === 'undefined' || abaHistoricoAtiva !== 'bancos') return;
    
    const currentCalAberto = typeof calPopoverAberto !== 'undefined' ? calPopoverAberto : false;
    const currentMesAberto = typeof mesPopoverAberto !== 'undefined' ? mesPopoverAberto : false;
    const currentDiaFiltro = typeof diaFiltroSelecionado !== 'undefined' && diaFiltroSelecionado ? diaFiltroSelecionado : '';
    const currentMesFiltro = typeof mesFiltroSelecionado !== 'undefined' && mesFiltroSelecionado ? mesFiltroSelecionado : '';

    if (lastBancosState.calAberto !== currentCalAberto ||
        lastBancosState.mesAberto !== currentMesAberto ||
        lastBancosState.diaFiltro !== currentDiaFiltro ||
        lastBancosState.mesFiltro !== currentMesFiltro) {
        
        lastBancosState.calAberto = currentCalAberto;
        lastBancosState.mesAberto = currentMesAberto;
        lastBancosState.diaFiltro = currentDiaFiltro;
        lastBancosState.mesFiltro = currentMesFiltro;
        if (typeof renderizarAbaBancos === 'function') renderizarAbaBancos();
        return;
    }

    const stats = calcularEstatisticasBancos();
    
    (state.bancos || []).forEach(b => {
        const s = stats[b.id] || { dia: 0, semana: 0, mes: 0, total: 0 };
        
        const elDia = document.getElementById(`banco_dia_${b.id}`);
        if (elDia && typeof money === 'function') {
            const valStr = money(s.dia);
            if (elDia.textContent !== valStr) {
                elDia.textContent = valStr;
                elDia.style.color = s.dia > 0 ? 'var(--green)' : '#fff';
            }
        }
        
        const elSem = document.getElementById(`banco_sem_${b.id}`);
        if (elSem && typeof money === 'function') {
            const valStr = money(s.semana);
            if (elSem.textContent !== valStr) {
                elSem.textContent = valStr;
                elSem.style.color = s.semana > 0 ? 'var(--green)' : '#fff';
            }
        }
        
        const elMes = document.getElementById(`banco_mes_${b.id}`);
        if (elMes && typeof money === 'function') {
            const valStr = money(s.mes);
            if (elMes.textContent !== valStr) {
                elMes.textContent = valStr;
                elMes.style.color = s.mes > 0 ? 'var(--green)' : '#fff';
            }
        }
        
        const elTot = document.getElementById(`banco_tot_${b.id}`);
        if (elTot && typeof money === 'function') {
            const valStr = money(s.total);
            if (elTot.textContent !== valStr) elTot.textContent = valStr;
        }
    });

    const sSem = stats['sem-banco'];
    if (sSem) {
         const elDiaSem = document.getElementById(`banco_dia_sem_banco`);
         if (elDiaSem && typeof money === 'function') {
             const valStr = money(sSem.dia);
             if (elDiaSem.textContent !== valStr) elDiaSem.textContent = valStr;
         }
         const elSemSem = document.getElementById(`banco_sem_sem_banco`);
         if (elSemSem && typeof money === 'function') {
             const valStr = money(sSem.semana);
             if (elSemSem.textContent !== valStr) elSemSem.textContent = valStr;
         }
         const elMesSem = document.getElementById(`banco_mes_sem_banco`);
         if (elMesSem && typeof money === 'function') {
             const valStr = money(sSem.mes);
             if (elMesSem.textContent !== valStr) elMesSem.textContent = valStr;
         }
         const elTotSem = document.getElementById(`banco_tot_sem_banco`);
         if (elTotSem && typeof money === 'function') {
             const valStr = money(sSem.total);
             if (elTotSem.textContent !== valStr) elTotSem.textContent = valStr;
         }
    }
}, 150);

document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
        if (typeof renderizarAbaBancos === 'function') renderizarAbaBancos();
    }, 200);
});