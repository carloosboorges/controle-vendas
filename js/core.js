// ==========================================
// MÓDULO DE CORE (Estado Global e Utilitários)
// ==========================================

const SUPABASE_URL = "https://oyitmutmtvuoynwhiymy.supabase.co";
const SUPABASE_KEY = "sb_publishable_6e1fQtQfhVa8LjWUbdPrJw_IwhhxLRF";
const CATEGORIAS_ITENS = ["Traje", "Gesto", "Picareta", "Música", "Pacote", "Pacotão", "Asa-delta", "Envelopamento", "Calçado", "Acessório", "Carro", "Mascote", "Outro"];
const MARGEM_LUCRO = 100 / 310;
const MARGEM_CUSTO = 210 / 310;

let ultimoValorSugeridoAuto = 0; 

const TABELA_PRECOS_ESPECIAIS = {};

const DADOS_DEMO = {
  contas: [
    { nome: "Putz0101", ativa: true, usadas: 0, vbucks: 10000 },
    { nome: "Putz0202", ativa: true, usadas: 0, vbucks: 8500 }
  ],
  bancos: [],
  vendas: [],
  reservas: [],
  valorBase100: 2.5,
  volumeBaseNormal: 2.5,
  volumeBasePromo: 2.00,
  valorBasePromo: 2.00,
  modoPrecificacao: "padrao",
  volumeMeta: 1500,
  limiteVolumePromo: 1500,
  modoVolumeRegra: "individual",
  modoAplicacaoDesconto: "individual",
  historicoVendas: [],
  lixeiraVendas: [],
  apoiadorRegistros: {},
  clientesInfo: {},
  agendamentos: []
};

let currentUser = null;
let authToken = localStorage.getItem("vendas_auth_token") || null;
let refreshToken = localStorage.getItem("vendas_refresh_token") || null;
let state = null;

const syncChannel = new BroadcastChannel('putz_sync_channel');

syncChannel.onmessage = (event) => {
  if (event.data === 'update' && currentUser) {
    sincronizarSilencioso();
  }
};

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && currentUser) {
    sincronizarSilencioso();
  }
});

function parseDataBR(str) {
  if (!str) return 0;
  const partes = str.split('/');
  if (partes.length !== 3) return 0;
  return new Date(partes[2], partes[1] - 1, partes[0]).setHours(0, 0, 0, 0);
}

function obterDataHojeFormatada() {
  const agora = new Date();
  return `${String(agora.getDate()).padStart(2, "0")}/${String(agora.getMonth() + 1).padStart(2, "0")}/${agora.getFullYear()}`;
}

function money(v) {
  return (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatVBucks(v) {
  return Math.max(0, Math.round(Number(v) || 0)).toLocaleString("pt-BR");
}

function esc(s) {
  return String(s || "").replace(/[&<>"']/g, m => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[m]));
}

function mostrarNotificacao(msg, tipo = "info") {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  
  const toast = document.createElement("div");
  toast.className = `toast ${tipo === "sucesso" ? "toast-success" : tipo === "erro" ? "toast-error" : ""}`;
  toast.textContent = msg;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.style.transition = "opacity 0.3s ease, transform 0.3s ease";
    toast.style.opacity = "0";
    toast.style.transform = "translateX(30px)";
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

async function copiarTexto(texto, tipoLabel = "Texto", evento = null) {
  if (evento) {
      evento.preventDefault();
      evento.stopPropagation();
  }

  if (!texto || texto === "—") {
      mostrarNotificacao(`Não há ${tipoLabel} para copiar!`, "erro");
      return;
  }

  const msgSucesso = () => {
    if (tipoLabel === 'E-mail') mostrarNotificacao("📋 E-mail copiado!", "sucesso");
    else if (tipoLabel === 'Senha') mostrarNotificacao("📋 Senha copiada!", "sucesso");
    else mostrarNotificacao(`📋 ${tipoLabel} copiado: "${texto}"`, "sucesso");
  };

  const forceCopy = () => {
      try {
          const t = document.createElement("textarea");
          t.value = texto;
          t.style.position = "fixed";
          t.style.opacity = "0";
          document.body.appendChild(t);
          t.focus();
          t.select();
          const worked = document.execCommand("copy");
          document.body.removeChild(t);
          if (worked) msgSucesso();
          else mostrarNotificacao("Não foi possível copiar.", "erro");
      } catch (err) {
          mostrarNotificacao("Não foi possível copiar.", "erro");
      }
  };

  if (navigator.clipboard && window.isSecureContext) {
      try {
          await navigator.clipboard.writeText(texto);
          msgSucesso();
      } catch (e) {
          forceCopy();
      }
  } else {
      forceCopy();
  }
}

function mascaraTelefone(e) {
  let input = e.target;
  let numeros = input.value.replace(/\D/g, "");
  
  if (!numeros) {
    input.value = "";
    return;
  }
  
  if (numeros.length === 11 && numeros[2] === '9' && !numeros.startsWith("55")) {
    numeros = "55" + numeros;
  }
  
  if (numeros.startsWith("55")) {
    numeros = numeros.substring(0, 13);
    let formatted = "+" + numeros.substring(0, 2);
    if (numeros.length > 2) formatted += " (" + numeros.substring(2, 4);
    if (numeros.length > 4) formatted += ") " + numeros.substring(4, 9);
    if (numeros.length > 9) formatted += "-" + numeros.substring(9, 13);
    input.value = formatted;
  } else {
    input.value = "+" + numeros;
  }
}

async function sincronizarSilencioso() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/app_state?id=eq.1&select=*`, {
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": `Bearer ${SUPABASE_KEY}`
      }
    });
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0 && rows[0].data) {
      state = rows[0].data;
      sanitizarDados();
      if (typeof render === 'function') render();
    }
  } catch (err) {
    console.error("Erro na sincronização silenciosa", err);
  }
}

function sanitizarDados() {
  if (!state) return;
  if (!Array.isArray(state.vendas)) state.vendas = [];
  if (!Array.isArray(state.reservas)) state.reservas = [];
  if (!Array.isArray(state.historicoVendas)) state.historicoVendas = [];
  if (!Array.isArray(state.lixeiraVendas)) state.lixeiraVendas = [];
  
  if (!Array.isArray(state.bancos)) {
    state.bancos = []; 
  }
  
  state.bancos = state.bancos.filter(b => b.nome !== 'PicPay' && b.nome !== 'Nubank' && b.nome !== 'PIX Nubank (Principal)' && b.nome !== 'PIX Inter (Secundário)');

  if (!state.apoiadorRegistros) state.apoiadorRegistros = {};
  if (!state.clientesInfo) state.clientesInfo = {};
  if (!Array.isArray(state.agendamentos)) state.agendamentos = [];
  if (!state.sessaoIniciadaEm) state.sessaoIniciadaEm = Date.now();
  if (!state.modoPrecificacao) state.modoPrecificacao = "padrao";

  const limiteSalvo = Number(state.volumeMeta ?? state.limiteVolumePromo ?? 1500) || 1500;
  state.volumeMeta = limiteSalvo;
  state.limiteVolumePromo = limiteSalvo;

  const promoSalvo = Number(state.volumeBasePromo ?? state.valorBasePromo ?? 2.00) || 2.00;
  state.volumeBasePromo = promoSalvo;
  state.valorBasePromo = promoSalvo;

  const normalSalvo = Number(state.volumeBaseNormal ?? state.valorBase100 ?? 2.5) || 2.5;
  state.volumeBaseNormal = normalSalvo;

  const regraSalva = state.modoAplicacaoDesconto || state.volumeModoAplicacao || state.modoVolumeRegra || "individual";
  const regraNormalizada = String(regraSalva).toLowerCase().includes("acum") ? "acumulado" : "individual";
  state.modoVolumeRegra = regraNormalizada;
  state.modoAplicacaoDesconto = regraNormalizada;
}

function sincronizarDadosCliente(nome, whatsapp, tiktok) {
  if (!nome) return;
  const nomeTrim = String(nome).trim();
  
  if (!state.clientesInfo) state.clientesInfo = {};
  if (!state.clientesInfo[nomeTrim]) state.clientesInfo[nomeTrim] = {};
  
  if (whatsapp) state.clientesInfo[nomeTrim].whatsapp = whatsapp;
  if (tiktok) state.clientesInfo[nomeTrim].tiktok = tiktok;
}

async function save() {
  sanitizarDados();
  if (typeof render === 'function') render();
  
  const footer = document.getElementById("statusFooter");
  if (!currentUser) return;
  
  try {
    if (footer) footer.textContent = "☁️ Salvando na nuvem...";
    await fetch(`${SUPABASE_URL}/rest/v1/app_state`, {
      method: "POST",
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates"
      },
      body: JSON.stringify({
        id: 1,
        data: state,
        updated_at: new Date().toISOString()
      })
    });
    
    if (footer) footer.textContent = `🟢 Conectado à Nuvem (Admin: ${currentUser.email})`;
    syncChannel.postMessage('update');
  } catch (err) {
    if (footer) footer.textContent = "⚠️ Erro ao salvar na nuvem";
  }
}

async function renovarTokenSupabase() {
  const storedRefresh = localStorage.getItem("vendas_refresh_token");
  if (!storedRefresh) return false;
  
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: {
        "apikey": SUPABASE_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ refresh_token: storedRefresh })
    });
    const data = await res.json();
    
    if (res.ok && data.access_token) {
      authToken = data.access_token;
      refreshToken = data.refresh_token;
      currentUser = data.user;
      localStorage.setItem("vendas_auth_token", authToken);
      if (refreshToken) localStorage.setItem("vendas_refresh_token", refreshToken);
      return true;
    }
  } catch (e) {
    console.error("Erro ao renovar token", e);
  }
  return false;
}

async function verificarSessao() {
  if (!authToken) {
    const renovou = await renovarTokenSupabase();
    if (!renovou) {
      currentUser = null;
      return;
    }
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": `Bearer ${authToken}`
      }
    });
    
    if (res.ok) {
      currentUser = await res.json();
    } else {
      const renovou = await renovarTokenSupabase();
      if (!renovou) {
        currentUser = null;
        authToken = null;
        refreshToken = null;
        localStorage.removeItem("vendas_auth_token");
        localStorage.removeItem("vendas_refresh_token");
      }
    }
  } catch (e) {
    currentUser = null;
  }
}

function atualizarInterfaceAuth() {
  const authBtn = document.getElementById("authBtn");
  const formArea = document.getElementById("authFormArea");
  const userInfo = document.getElementById("authUserInfo");
  const userText = document.getElementById("userLoggedText");
  
  if (currentUser) {
    if (authBtn) authBtn.textContent = `👤 ${currentUser.email.split("@")[0]} (Sair)`;
    if (formArea) formArea.style.display = "none";
    if (userInfo) userInfo.style.display = "block";
    if (userText) userText.innerHTML = `Logado como: <b>${esc(currentUser.email)}</b>`;
  } else {
    if (authBtn) authBtn.textContent = "🔑 Entrar (Admin)";
    if (formArea) formArea.style.display = "block";
    if (userInfo) userInfo.style.display = "none";
  }
}

function abrirModalAuth() {
  if (document.getElementById("authModal")) {
    document.getElementById("authModal").style.display = "flex";
    atualizarInterfaceAuth();
  }
}

function fecharModalAuth() {
  if (document.getElementById("authModal")) {
    document.getElementById("authModal").style.display = "none";
  }
}

async function fazerLogin() {
  const email = document.getElementById("authEmail").value.trim();
  const password = document.getElementById("authPassword").value.trim();
  const lembrar = document.getElementById("lembrarCredenciais")?.checked;
  
  if (!email || !password) return;
  
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        "apikey": SUPABASE_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    
    if (!res.ok || !data.access_token) {
      mostrarNotificacao("Credenciais inválidas.", "erro");
      return;
    }
    
    if (lembrar) {
      localStorage.setItem("vendas_saved_email", email);
      localStorage.setItem("vendas_saved_pass", password);
    }
    
    authToken = data.access_token;
    refreshToken = data.refresh_token || null;
    currentUser = data.user;
    
    localStorage.setItem("vendas_auth_token", authToken);
    if (refreshToken) localStorage.setItem("vendas_refresh_token", refreshToken);
    
    fecharModalAuth();
    mostrarNotificacao("Login realizado com sucesso!", "sucesso");
    await inicializar();
  } catch (err) {
    mostrarNotificacao("Erro ao conectar.", "erro");
  }
}

function fazerLogout() {
  authToken = null;
  refreshToken = null;
  currentUser = null;
  localStorage.removeItem("vendas_auth_token");
  localStorage.removeItem("vendas_refresh_token");
  fecharModalAuth();
  inicializar();
}

function limparReservasExpiradas() {
  if (!state || !Array.isArray(state.reservas)) return false;
  const agora = Date.now();
  const novas = state.reservas.filter(r => r.expiresAt > agora);
  
  if (novas.length !== state.reservas.length) {
    state.reservas = novas;
    return true;
  }
  return false;
}

function usadasDaConta(nome) {
  return (state.reservas || []).filter(r => r.conta === nome && r.expiresAt > Date.now()).length;
}

function tempoRestante(ms) {
  if (ms <= 0) return "liberado";
  let s = Math.ceil(ms / 1000);
  let h = Math.floor(s / 3600);
  let m = Math.floor((s % 3600) / 60);
  s %= 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function criarTimerReserva(conta, vendaId) {
  const agora = Date.now();
  return {
    id: `timer-${agora}-${Math.random().toString(36).substr(2, 5)}`,
    conta: conta,
    vendaId: vendaId,
    expiresAt: agora + 86400000 + 120000
  };
}

function alterarModoRegraVolume(novoModo) {
  if (!state) return;
  const normalizado = novoModo === "acumulado" ? "acumulado" : "individual";
  state.modoVolumeRegra = normalizado;
  state.modoAplicacaoDesconto = normalizado;
  if (typeof save === 'function') save();
  if (typeof render === 'function') render();
  if (typeof calcularPrecoInteligente === 'function') calcularPrecoInteligente();
  mostrarNotificacao(`Modo de volume alterado para: ${normalizado === 'individual' ? 'Por Item Individual' : 'Soma Acumulada'}`, "sucesso");
}

function calcularPrecoPorVbucks(vbucksTotal, itensVbucks = []) {
  const modo = state?.modoPrecificacao || 'padrao';
  const basePadrao = Number(state?.valorBase100 || 2.5);
  const baseNormal = Number(state?.volumeBaseNormal ?? state?.valorBase100 ?? 2.5);
  const basePromo = Number(state?.volumeBasePromo ?? state?.valorBasePromo ?? 2.00);
  const limiteVolume = Number(state?.volumeMeta ?? state?.limiteVolumePromo ?? 1500);
  const regra = String(state?.modoAplicacaoDesconto || state?.modoVolumeRegra || 'individual').toLowerCase();
  const isIndividual = regra.includes('indivi') || regra.includes('item');

  if (modo === 'global_promo') {
    const baseGlobal = Number(state?.valorBaseGlobal || basePadrao);
    return (Number(vbucksTotal || 0) / 100) * baseGlobal;
  }

  if (modo === 'volume_promo') {
    if (isIndividual && Array.isArray(itensVbucks) && itensVbucks.length > 0) {
      return itensVbucks.reduce((acc, itemVb) => {
        const vbItem = Number(itemVb || 0);
        const baseItem = vbItem >= limiteVolume ? basePromo : baseNormal;
        return acc + (vbItem / 100) * baseItem;
      }, 0);
    }
    const vbAcumulado = Number(vbucksTotal || 0);
    const baseAcumulado = vbAcumulado >= limiteVolume ? basePromo : baseNormal;
    return (vbAcumulado / 100) * baseAcumulado;
  }

  return (Number(vbucksTotal || 0) / 100) * basePadrao;
}

function calcularPrecoInteligente(vbucks) {
  const inputQtd = document.getElementById("quantidadeInput");
  const qtd = inputQtd ? (parseInt(inputQtd.value, 10) || 1) : 1;
  
  const itensVbList = [];
  for (let i = 0; i < qtd; i++) {
    const vbInput = document.getElementById(`itemVbucksInput_${i}`);
    if (vbInput && vbInput.value !== "") {
      itensVbList.push(Number(vbInput.value) || 0);
    }
  }

  const vbTotal = itensVbList.reduce((acc, v) => acc + v, 0);
  const vb = itensVbList.length > 0 ? vbTotal : (Number(vbucks) || 0);
  if (vb <= 0) return 0;

  const precoCalculado = calcularPrecoPorVbucks(vb, itensVbList);
  const finalValor = Number(precoCalculado.toFixed(2));
  const valorInput = document.getElementById("valorInput");

  if (valorInput) {
    let limpo = String(valorInput.value || "").replace("R$", "").trim();
    if (limpo.includes(",")) {
      limpo = limpo.replace(/\./g, "").replace(",", ".");
    }
    const valorAtual = parseFloat(limpo) || 0;

    if (
      valorInput.value.trim() === "" ||
      valorAtual === 0 ||
      Math.abs(valorAtual - ultimoValorSugeridoAuto) < 0.05
    ) {
      valorInput.value = finalValor.toFixed(2).replace(".", ",");
      ultimoValorSugeridoAuto = finalValor;
      valorInput.dispatchEvent(new Event("input", { bubbles: true }));
      valorInput.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  return finalValor;
}

function valorParaVBucks(valor, baseCustom) {
  const val = Number(valor) || 0;
  if (val <= 0) return 0;

  if (baseCustom) {
    return Math.round((val / Number(baseCustom)) * 100);
  }
  
  const modo = state?.modoPrecificacao || 'padrao';
  const baseNormal = Number(state?.volumeBaseNormal ?? state?.valorBase100 ?? 2.5);
  const basePromo = Number(state?.volumeBasePromo ?? state?.valorBasePromo ?? 2.00);

  if (modo === 'volume_promo') {
    const limiteVolume = Number(state?.volumeMeta ?? state?.limiteVolumePromo ?? 1500);
    const precoLimite = (limiteVolume / 100) * basePromo;
    if (val >= precoLimite) {
      return Math.round((val / basePromo) * 100);
    }
    return Math.round((val / baseNormal) * 100);
  }

  if (modo === 'global_promo') {
    const baseGlobal = Number(state?.valorBaseGlobal || state?.valorBase100 || 2.5);
    return Math.round((val / baseGlobal) * 100);
  }

  return Math.round((val / Number(state?.valorBase100 || 2.5)) * 100);
}

function totais() {
  let t = {};
  (state?.contas || []).forEach(c => (t[c.nome] = 0));
  
  (state?.vendas || []).forEach(v => {
    const valorTotalDaVenda = Number(v.valor || 0);
    
    if (v.itens && v.itens.length > 0) {
        const somaVbDosItens = v.itens.reduce((acc, it) => acc + (Number(it.vbucks) || 0), 0);
        
        if (somaVbDosItens > 0) {
            v.itens.forEach(it => {
                const contaDoItem = it.contaEnvio || v.conta; 
                const proporcaoEmReais = valorTotalDaVenda * ((Number(it.vbucks) || 0) / somaVbDosItens);
                t[contaDoItem] = (t[contaDoItem] || 0) + proporcaoEmReais;
            });
        } else {
            t[v.conta] = (t[v.conta] || 0) + valorTotalDaVenda;
        }
    } else {
        t[v.conta] = (t[v.conta] || 0) + valorTotalDaVenda;
    }
  });
  
  return t;
}

function parseItemString(str) {
  const s = String(str || "").trim();
  const sep = s.indexOf("–") >= 0 ? "–" : (s.indexOf("-") >= 0 ? "-" : null);
  
  if (!sep) return { tipo: "Outro", nome: s };
  
  let partes = s.split(sep);
  let match = CATEGORIAS_ITENS.find(c => c.toLowerCase() === partes[0].trim().toLowerCase());
  
  return match
    ? { tipo: match, nome: partes.slice(1).join(sep).trim() }
    : { tipo: "Outro", nome: s };
}

function formatItemString(tipo, nome) {
  const t = String(tipo || "").trim();
  const n = String(nome || "").trim();
  return !t ? n : `${t} – ${n}`;
}

function extrairApenasNomeItem(itemStr) {
  if (!itemStr) return "";
  if (typeof itemStr === 'object') return itemStr.nome || "";
  let { nome } = parseItemString(itemStr);
  return nome || itemStr;
}

// ========================================================
// MÓDULO DA ABA DE ITENS (Histórico e Gestão de Produtos)
// ========================================================

let itensPaginaAtual = 1;
let itensTermoBusca = "";
let itemFiltroCategoria = "";
let itemOrdenacaoAtual = "mais_vendidos";
let ocultarLucroItens = false;

let itemEmEdicaoNomeOriginal = null;
let itemEmEdicaoTipoOriginal = null;
let itemOrigemEdicao = null;
let itemOrigemEdicaoTipo = null;

function snapVBucksTier(val) {
  const tiers = [200, 300, 400, 500, 600, 800, 1000, 1200, 1500, 1600, 1800, 2000, 2200, 2400, 2500, 2600, 2800, 3000, 3200, 3400, 3500, 3600, 3800, 4000, 4200, 4400, 4500, 4600, 4800, 5000, 5500, 6000, 6500, 7000, 7500, 8000, 8500, 9000, 9500, 10000, 10500, 11000, 11500, 12000, 12500, 15000, 20000];
  if (!val || val <= 0) return 0;
  let closest = tiers[0];
  let minDiff = Math.abs(val - closest);
  for (let i = 1; i < tiers.length; i++) {
    let diff = Math.abs(val - tiers[i]);
    if (diff < minDiff) {
      minDiff = diff;
      closest = tiers[i];
    }
  }
  return closest;
}

function filtrarItensInput(val) {
  itensTermoBusca = String(val || "").trim().toLowerCase();
  itensPaginaAtual = 1;
  const btnClear = document.getElementById("clearItemSearchBtn");
  if (btnClear) btnClear.style.display = itensTermoBusca ? "block" : "none";
  renderizarHistoricoItensCompleto();
}

function filtrarItensPorCategoria(tipo) {
  itemFiltroCategoria = String(tipo || "").trim();
  itensPaginaAtual = 1;
  renderizarHistoricoItensCompleto();
}

function ordenarItens(criterio) {
  itemOrdenacaoAtual = String(criterio || "mais_vendidos").trim();
  itensPaginaAtual = 1;
  renderizarHistoricoItensCompleto();
}

function toggleOcultarLucroItens() {
  ocultarLucroItens = !ocultarLucroItens;
  const btn = document.getElementById("eyeToggleLucroBtn");
  if (btn) {
    btn.innerHTML = ocultarLucroItens ? "🙈 Mostrar Lucro" : "👁️ Ocultar Lucro";
  }
  renderizarHistoricoItensCompleto();
}

function limparBuscaItens() {
  itensTermoBusca = "";
  itemFiltroCategoria = "";
  itemOrdenacaoAtual = "mais_vendidos";
  ocultarLucroItens = false;
  itensPaginaAtual = 1;
  if (document.getElementById("itemSearchInput")) document.getElementById("itemSearchInput").value = "";
  const selectFiltro = document.getElementById("itemFiltroCategoriaSelect");
  if (selectFiltro) selectFiltro.value = "";
  const selectOrd = document.getElementById("itemOrdenacaoSelect");
  if (selectOrd) selectOrd.value = "mais_vendidos";
  const btnClear = document.getElementById("clearItemSearchBtn");
  if (btnClear) btnClear.style.display = "none";
  const btnEye = document.getElementById("eyeToggleLucroBtn");
  if (btnEye) btnEye.innerHTML = "👁️ Ocultar Lucro";
  renderizarHistoricoItensCompleto();
}

function mudarPaginaItens(p) {
  itensPaginaAtual = p;
  renderizarHistoricoItensCompleto();
  const barraBusca = document.querySelector("#conteudoAbaItens .history-search-bar-box");
  if (barraBusca) barraBusca.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderizarHistoricoItensCompleto() {
  const container = document.getElementById("tabelaHistoricoItensCompleto");
  const resumoEl = document.getElementById("totalItensResumo");
  const paginacaoContainer = document.getElementById("itensPagination");
  if (!container) return;

  const historico = state.historicoVendas || [];
  const itensMap = {};

  historico.forEach(v => {
    const listaItens = Array.isArray(v.itens) && v.itens.length > 0 ? v.itens : (v.item ? [{ tipo: "Outro", nome: v.item }] : []);
    const qtdItensNoPedido = listaItens.length || 1;
    const vbucksPedido = v.vbucks !== undefined ? Number(v.vbucks) : valorParaVBucks(v.valor, v.valorBaseMomento);

    listaItens.forEach(itemObj => {
      let tipo = "Outro", nome = "", vbEspecifico = 0;
      if (typeof itemObj === "string") {
        nome = itemObj.trim();
      } else if (itemObj) {
        tipo = itemObj.tipo || "Outro";
        nome = String(itemObj.nome || "").trim();
        vbEspecifico = Number(itemObj.vbucks) || 0;
      }

      if (!nome) return;
      
      const chaveKey = `${tipo.toLowerCase()}|||${nome.toLowerCase()}`;

      if (!itensMap[chaveKey]) {
        itensMap[chaveKey] = {
          nomeOriginal: nome,
          tipo: tipo,
          totalVendidos: 0,
          somaVbucksBrutos: 0,
          searchString: nome.toLowerCase() + " " + tipo.toLowerCase()
        };
      }

      itensMap[chaveKey].totalVendidos += 1;
      
      const vbAtribuido = vbEspecifico > 0 ? vbEspecifico : (vbucksPedido / qtdItensNoPedido);
      itensMap[chaveKey].somaVbucksBrutos += vbAtribuido;

      if (tipo && tipo !== "Outro") itensMap[chaveKey].tipo = tipo;
    });
  });

  let listaItensArr = Object.values(itensMap);

  if (itensTermoBusca) {
    listaItensArr = listaItensArr.filter(i => i.searchString.includes(itensTermoBusca));
  }

  if (itemFiltroCategoria) {
    listaItensArr = listaItensArr.filter(i => i.tipo.toLowerCase() === itemFiltroCategoria.toLowerCase());
  }

  listaItensArr.forEach(item => {
    const mediaBruta = item.totalVendidos > 0 ? (item.somaVbucksBrutos / item.totalVendidos) : 0;
    item.vbucksUnitario = mediaBruta % 50 === 0 ? mediaBruta : snapVBucksTier(mediaBruta);
    item.vbucksAcumuladoReal = item.vbucksUnitario * item.totalVendidos;
    item.faturamentoReal = calcularPrecoPorVbucks(item.vbucksAcumuladoReal, Array(item.totalVendidos).fill(item.vbucksUnitario));
  });

  listaItensArr.sort((a, b) => {
    if (itemOrdenacaoAtual === "menos_vendidos") {
      return a.totalVendidos - b.totalVendidos;
    } else if (itemOrdenacaoAtual === "maior_vbucks") {
      return b.vbucksAcumuladoReal - a.vbucksAcumuladoReal;
    } else if (itemOrdenacaoAtual === "alfabetica") {
      return a.nomeOriginal.localeCompare(b.nomeOriginal, 'pt-BR', { sensitivity: 'base' });
    } else {
      return b.totalVendidos - a.totalVendidos;
    }
  });

  const totalItensFiltrados = listaItensArr.length;
  const totalPaginas = Math.ceil(totalItensFiltrados / ITENS_POR_PAGINA) || 1;
  if (itensPaginaAtual > totalPaginas) itensPaginaAtual = totalPaginas;
  if (itensPaginaAtual < 1) itensPaginaAtual = 1;
  const offset = (itensPaginaAtual - 1) * ITENS_POR_PAGINA;
  const itensPagina = listaItensArr.slice(offset, itensPaginaAtual * ITENS_POR_PAGINA);

  if (resumoEl) resumoEl.textContent = `${totalItensFiltrados} ${totalItensFiltrados === 1 ? 'item encontrado' : 'itens encontrados'}`;

  if (itensPagina.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:30px; color:var(--muted); font-size:13px;">Nenhum item encontrado com esses filtros.</div>`;
    if (paginacaoContainer) paginacaoContainer.innerHTML = "";
    return;
  }

  container.innerHTML = `
    <div style="overflow-x:auto;">
      <table class="financial-table" style="width:100%; border-collapse:collapse;">
        <thead>
          <tr>
            <th style="padding:12px; text-align:left; border-bottom:1px solid var(--border); width:70px;">Posição</th>
            <th style="padding:12px; text-align:left; border-bottom:1px solid var(--border);">Nome do Item</th>
            <th style="padding:12px; text-align:center; border-bottom:1px solid var(--border);">Tipo</th>
            <th style="padding:12px; text-align:center; border-bottom:1px solid var(--border);">Qtd. Vendida</th>
            <th style="padding:12px; text-align:center; border-bottom:1px solid var(--border);">V-Bucks Unitário</th>
            <th style="padding:12px; text-align:center; border-bottom:1px solid var(--border);">V-Bucks Acumulados</th>
            <th style="padding:12px; text-align:center; border-bottom:1px solid var(--border);">Faturamento (R$)</th>
            <th style="padding:12px; text-align:center; border-bottom:1px solid var(--border);">Lucro (R$)</th>
          </tr>
        </thead>
        <tbody>
          ${itensPagina.map((item, idx) => {
            const posicao = offset + idx + 1;
            const custoPorVbuck = 0.01;
            const custoTotalDoItem = item.vbucksAcumuladoReal * custoPorVbuck;
            const lucroItem = item.faturamentoReal - custoTotalDoItem;
            const lucroFormatado = ocultarLucroItens ? "R$ *****" : money(lucroItem);

            return `
              <tr style="cursor: pointer; transition: background 0.15s;" onmouseover="this.style.background='rgba(142,68,255,0.08)'" onmouseout="this.style.background='transparent'" onclick="abrirModalDetalhesItem(\`${item.nomeOriginal.replace(/\\/g, '\\\\').replace(/`/g, '\\`')}\`, \`${item.tipo.replace(/\\/g, '\\\\').replace(/`/g, '\\`')}\`)">
                <td style="padding:12px; border-bottom:1px solid var(--border); font-weight:800; color:var(--muted);">#${posicao}</td>
                <td style="padding:12px; border-bottom:1px solid var(--border); font-weight:700; color:var(--accent-light);">🎁 ${esc(item.nomeOriginal)} 🔍</td>
                <td style="padding:12px; text-align:center; border-bottom:1px solid var(--border); color:#fff; font-weight:600;">
                  <span style="display: inline-flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap;">${esc(item.tipo)}</span>
                </td>
                <td style="padding:12px; text-align:center; border-bottom:1px solid var(--border); color:var(--muted); font-weight:700;">${item.totalVendidos}x</td>
                <td style="padding:12px; text-align:center; border-bottom:1px solid var(--border); color:#ffb74d; font-weight:700;">🪙 ${formatVBucks(item.vbucksUnitario)} VB</td>
                <td style="padding:12px; text-align:center; border-bottom:1px solid var(--border); color:#ffb74d; font-weight:700;">🪙 ${formatVBucks(item.vbucksAcumuladoReal)} VB</td>
                <td style="padding:12px; text-align:center; border-bottom:1px solid var(--border); color:var(--accent-light); font-weight:900;">${money(item.faturamentoReal)}</td>
                <td style="padding:12px; text-align:center; border-bottom:1px solid var(--border); color:var(--green); font-weight:900;">${lucroFormatado}</td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>`;

  if (paginacaoContainer) {
    if (totalItensFiltrados <= ITENS_POR_PAGINA) {
      paginacaoContainer.innerHTML = "";
    } else {
      let bHtml = "";
      for (let p = 1; p <= totalPaginas; p++) {
        if (p === 1 || p === totalPaginas || (p >= itensPaginaAtual - 1 && p <= itensPaginaAtual + 1)) {
          bHtml += `<button type="button" class="pagination-btn ${p === itensPaginaAtual ? "active" : ""}" onclick="mudarPaginaItens(${p})">${p}</button>`;
        } else if (p === itensPaginaAtual - 2 || p === itensPaginaAtual + 2) {
          bHtml += `<span style="color:var(--muted); font-size:12px; padding:0 2px;">...</span>`;
        }
      }
      paginacaoContainer.innerHTML = `<div class="pagination-controls-row"><button type="button" class="pagination-btn" ${itensPaginaAtual === 1 ? "disabled" : ""} onclick="mudarPaginaItens(${itensPaginaAtual - 1})">‹ Anterior</button>${bHtml}<button type="button" class="pagination-btn" ${itensPaginaAtual === totalPaginas ? "disabled" : ""} onclick="mudarPaginaItens(${itensPaginaAtual + 1})">Próxima ›</button></div>`;
    }
  }
}