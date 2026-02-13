const { STATES, TIPOS_LICENCA, TIPOS_PROCESSO } = require('../utils/constants');
const { keyboardConclusao, menuPrincipal } = require('../utils/keyboards');

const DOCUMENTOS_POR_LICENCA = {
  'LAC - Licença Ambiental por Compromisso': {
    produtor: ["CPF/RG", "Matrícula do Imóvel", "Comprovante de Pagamento"],
    tecnico: ["Projeto Técnico Ambiental (PTA)", "ART do Projeto"]
  },
  'Outorga de Uso de Água': {
    produtor: ["CNPJ + Contrato Social", "Comprovante de Pagamento"],
    tecnico: ["Projeto Técnico + Balanço Hídrico", "ART do Projeto Hídrico", "Mapa Pontos Captação/Lançamento"]
  },
  'RGP - Registro Geral da Pesca': {
    produtor: ["Formulário RGP Preenchido", "GRU Paga", "Comprovante de Residência"],
    tecnico: []
  }
};

const MOCK_CHECKLISTS = {
  regularizacao: {
    produtor: { nome: "João Silva", cpf: "123.456.789-00", propriedade: "Fazenda Água Limpa" },
    pendencias: [
      { id: "lic_001", tipo: "LAC - Licença Ambiental por Compromisso", categoria: TIPOS_LICENCA.PEQUENO, status: "vencida", vencimento: "2024-01-15", observacao: "Vencida há 28 dias" },
      { id: "lic_002", tipo: "Outorga de Uso de Água", categoria: TIPOS_LICENCA.MEDIO, status: "irregular", observacao: "Sem outorga" },
      { id: "lic_003", tipo: "RGP - Registro Geral da Pesca", categoria: TIPOS_LICENCA.PEQUENO, status: "pendente_renovacao", vencimento: "2025-03-10", observacao: "Vencimento em 26 dias" }
    ]
  },
  renovacao: {
    produtor: { nome: "Maria Santos", cpf: "987.654.321-00", propriedade: "Sítio Bom Jesus" },
    pendencias: [
      { id: "lic_101", tipo: "LAC - Licença Ambiental por Compromisso", categoria: TIPOS_LICENCA.PEQUENO, vencimento: "2025-04-15", dias_restantes: 62, observacao: "Iniciar com 60 dias" },
      { id: "lic_102", tipo: "RGP - Registro Geral da Pesca", categoria: TIPOS_LICENCA.PEQUENO, vencimento: "2025-03-10", dias_restantes: 26, observacao: "Prazo próximo" }
    ]
  }
};

function iniciarFluxoProcessoLicenca(bot, userService) { // ✅ ADICIONADO userService

  // ============ HANDLERS INICIAIS ============

  bot.hears(['📋 Regularização', 'Regularização'], async (ctx) => {
    await iniciarProcesso(ctx, TIPOS_PROCESSO.REGULARIZACAO);
  });

  bot.hears(['🔄 Renovação', 'Renovação'], async (ctx) => {
    await iniciarProcesso(ctx, TIPOS_PROCESSO.RENOVACAO);
  });

  // ============ CALLBACKS ============

  bot.on('callback_query', async (ctx, next) => {
    const data = ctx.callbackQuery?.data;

    if (!data || !data.startsWith('doc_tipo_')) {
      return next();
    }

    if (ctx.session.state === STATES.AGUARDANDO_TIPO_DOC) {

      if (!ctx.session.data?.tipo ||
        (ctx.session.data.tipo !== TIPOS_PROCESSO.REGULARIZACAO &&
          ctx.session.data.tipo !== TIPOS_PROCESSO.RENOVACAO)) {
        await ctx.answerCallbackQuery();
        return next();
      }

      await selecionarTipoDocumento(ctx, data);
      await ctx.answerCallbackQuery();
      return;
    }

    await ctx.answerCallbackQuery();
    return next();
  });

  // ============ BOTÕES ESPECÍFICOS ============

  bot.hears(['✅ Confirmar e Enviar'], async (ctx, next) => {

    if (ctx.session.state !== STATES.AGUARDANDO_CONFIRMACAO) {
      return next();
    }

    if (!ctx.session.data?.tipo ||
      (ctx.session.data.tipo !== TIPOS_PROCESSO.REGULARIZACAO &&
        ctx.session.data.tipo !== TIPOS_PROCESSO.RENOVACAO)) {
      return next();
    }

    await confirmarEnvio(ctx, userService); // ✅ PASSA userService
  });

  bot.hears(['❌ Cancelar'], async (ctx, next) => {

    if (!ctx.session.data?.tipo ||
      (ctx.session.data.tipo !== TIPOS_PROCESSO.REGULARIZACAO &&
        ctx.session.data.tipo !== TIPOS_PROCESSO.RENOVACAO)) {
      return next();
    }

    await cancelarProcesso(ctx);
  });

  bot.hears(['⬅️ Voltar'], async (ctx, next) => {

    if (!ctx.session.data?.tipo ||
      (ctx.session.data.tipo !== TIPOS_PROCESSO.REGULARIZACAO &&
        ctx.session.data.tipo !== TIPOS_PROCESSO.RENOVACAO)) {
      return next();
    }

    await voltarEstadoAnterior(ctx);
  });

  // ============ ARQUIVO ============

  bot.on(['message:document', 'message:photo'], async (ctx, next) => {

    if (ctx.session.state !== STATES.AGUARDANDO_ARQUIVO) {
      return next();
    }

    if (!ctx.session.data?.tipo ||
      (ctx.session.data.tipo !== TIPOS_PROCESSO.REGULARIZACAO &&
        ctx.session.data.tipo !== TIPOS_PROCESSO.RENOVACAO)) {
      return next();
    }

    let arquivo;
    if (ctx.message.document) {
      arquivo = ctx.message.document;
    } else if (ctx.message.photo) {
      arquivo = ctx.message.photo[ctx.message.photo.length - 1];
    }

    if (arquivo.file_size && arquivo.file_size > 10485760) {
      await ctx.reply('❌ *Arquivo muito grande!*\n\nMáximo: 10MB', { parse_mode: 'Markdown' });
      return;
    }

    await ctx.reply('✅ Arquivo recebido!', { reply_markup: { remove_keyboard: true } });

    pushState(ctx, STATES.AGUARDANDO_ARQUIVO);

    ctx.session.data.arquivo = {
      file_id: arquivo.file_id,
      file_name: arquivo.file_name || 'documento.jpg',
      file_size: arquivo.file_size,
      mime_type: arquivo.mime_type || 'image/jpeg'
    };

    ctx.session.state = STATES.AGUARDANDO_TIPO_DOC;

    await mostrarTiposDocumento(ctx);
  });

  // ============ SELEÇÃO DE LICENÇA ============

  bot.on('message:text', async (ctx, next) => {

    if (ctx.session.state !== STATES.AGUARDANDO_SELECAO_LICENCA) {
      return next();
    }

    if (!ctx.session.data?.tipo ||
      (ctx.session.data.tipo !== TIPOS_PROCESSO.REGULARIZACAO &&
        ctx.session.data.tipo !== TIPOS_PROCESSO.RENOVACAO)) {
      return next();
    }

    const texto = ctx.message.text.trim();
    if (texto.startsWith('⬅️') || texto.startsWith('❌') || texto.startsWith('✅') ||
      texto.startsWith('🏠') || texto.startsWith('📋') || texto.startsWith('🔄') ||
      texto.startsWith('/')) {
      return next();
    }

    const selecao = parseInt(texto);
    const checklist = ctx.session.data.checklist;

    if (isNaN(selecao) || selecao < 1 || selecao > checklist.pendencias.length) {
      await ctx.reply(
        `❌ Seleção inválida!\n\nDigite um número entre 1 e ${checklist.pendencias.length}.`,
        { reply_markup: { keyboard: [['⬅️ Voltar']], resize_keyboard: true } }
      );
      return;
    }

    const licencaSelecionada = checklist.pendencias[selecao - 1];

    await ctx.reply('✅ Licença selecionada!', { reply_markup: { remove_keyboard: true } });

    pushState(ctx, STATES.AGUARDANDO_SELECAO_LICENCA);

    ctx.session.data.licencaSelecionada = licencaSelecionada;
    ctx.session.state = STATES.AGUARDANDO_ARQUIVO;

    await mostrarInfoDocumentos(ctx, licencaSelecionada);
  });

}

// ============ FUNÇÕES AUXILIARES ============

async function iniciarProcesso(ctx, tipoProcesso) {
  ctx.session.state = STATES.AGUARDANDO_SELECAO_LICENCA;
  ctx.session.data = {
    uid: ctx.session.data.uid, 
    cpf: ctx.session.data.cpf,
    nome: ctx.session.data.nome,
    tipo: tipoProcesso,
    iniciadoEm: new Date(),
    historico: []
  };

  const checklist = await buscarChecklist(tipoProcesso);

  if (!checklist || checklist.pendencias.length === 0) {
    const mensagem = tipoProcesso === TIPOS_PROCESSO.REGULARIZACAO
      ? '✅ Não há pendências de regularização.'
      : '✅ Não há licenças próximas ao vencimento.';

    await ctx.reply(mensagem, { reply_markup: keyboardConclusao });
    ctx.session.state = STATES.INITIAL;
    return;
  }

  ctx.session.data.checklist = checklist;
  await mostrarListaLicencas(ctx, tipoProcesso, checklist);
}

async function mostrarListaLicencas(ctx, tipoProcesso, checklist) {
  const emoji = tipoProcesso === TIPOS_PROCESSO.REGULARIZACAO ? '📋' : '🔄';
  const titulo = tipoProcesso === TIPOS_PROCESSO.REGULARIZACAO ? 'Regularização' : 'Renovação';

  let mensagem = `${emoji} *${titulo} de Licenças*\n\n`;
  mensagem += `👤 ${checklist.produtor.nome}\n`;
  mensagem += `📍 ${checklist.produtor.propriedade}\n\n`;
  mensagem += `⚠️ *Pendências:*\n\n`;

  checklist.pendencias.forEach((pend, i) => {
    const emojiStatus = getEmojiStatus(pend, tipoProcesso);
    mensagem += `${emojiStatus} *${i + 1}. ${pend.tipo}*\n`;
    mensagem += `   ${pend.categoria}\n`;
    if (pend.vencimento) mensagem += `   📅 ${pend.vencimento}\n`;
    if (pend.dias_restantes) mensagem += `   ⏰ ${pend.dias_restantes} dias\n`;
    mensagem += `   ℹ️ ${pend.observacao}\n\n`;
  });

  mensagem += '👇 *Digite o número (1, 2, 3)*';

  await ctx.reply(mensagem, {
    parse_mode: 'Markdown',
    reply_markup: { keyboard: [['⬅️ Voltar']], resize_keyboard: true }
  });
}

async function mostrarInfoDocumentos(ctx, licenca) {
  const docs = DOCUMENTOS_POR_LICENCA[licenca.tipo] || { produtor: [], tecnico: [] };

  let msg = `✅ *Licença Selecionada:*\n\n📋 ${licenca.tipo}\n📊 ${licenca.categoria}\n\n`;

  if (docs.produtor.length) {
    msg += '📄 *VOCÊ pode enviar:*\n';
    docs.produtor.forEach((doc, i) => msg += `   ${i + 1}. ${doc}\n`);
    msg += '\n';
  }

  if (docs.tecnico?.length) {
    msg += '📋 *Técnico:*\n';
    docs.tecnico.forEach((doc, i) => msg += `   ${i + 1}. ${doc}\n`);
    msg += '\n⚠️ Contate seu técnico.\n\n';
  }

  msg += '📎 *Anexe documento* (PDF/JPG/PNG < 10MB)';

  await ctx.reply(msg, {
    parse_mode: 'Markdown',
    reply_markup: { keyboard: [['⬅️ Voltar']], resize_keyboard: true }
  });
}

async function mostrarTiposDocumento(ctx) {
  const licenca = ctx.session.data.licencaSelecionada;
  const docs = DOCUMENTOS_POR_LICENCA[licenca.tipo]?.produtor || [];

  const keyboard = {
    inline_keyboard: docs.map((doc, i) => [{ text: doc, callback_data: `doc_tipo_${i}` }])
  };

  ctx.session.data.documentosPermitidos = docs;

  await ctx.reply(
    `✅ *${ctx.session.data.arquivo.file_name}*\n📦 ${(ctx.session.data.arquivo.file_size / 1024).toFixed(2)} KB\n\n📋 *Tipo:*`,
    { parse_mode: 'Markdown', reply_markup: keyboard }
  );
}

async function selecionarTipoDocumento(ctx, callbackData) {
  const index = parseInt(callbackData.replace('doc_tipo_', ''));
  const tipoDoc = ctx.session.data.documentosPermitidos[index];

  pushState(ctx, STATES.AGUARDANDO_TIPO_DOC);

  ctx.session.data.tipoDocumento = tipoDoc;
  ctx.session.state = STATES.AGUARDANDO_CONFIRMACAO;

  const { licencaSelecionada: lic, arquivo: arq } = ctx.session.data;
  const msg = `📋 *Confirme:*\n\n🎯 ${lic.tipo}\n📄 ${arq.file_name}\n📦 ${(arq.file_size / 1024).toFixed(2)} KB\n📂 ${tipoDoc}`;

  await ctx.reply(msg, {
    parse_mode: 'Markdown',
    reply_markup: {
      keyboard: [['✅ Confirmar e Enviar'], ['⬅️ Voltar', '❌ Cancelar']],
      resize_keyboard: true
    }
  });
}

async function confirmarEnvio(ctx, userService) { // ✅ RECEBE userService
  ctx.session.state = STATES.PROCESSANDO;
  await ctx.reply('⏳ *Salvando no sistema...*', { parse_mode: 'Markdown', reply_markup: { remove_keyboard: true } });
  await processarEnvio(ctx, userService); // ✅ PASSA userService
}

async function cancelarProcesso(ctx) {
  const tipo = ctx.session.data.tipo === TIPOS_PROCESSO.REGULARIZACAO ? 'Regularização' : 'Renovação';
  await ctx.reply(`❌ *${tipo} cancelada*`, { parse_mode: 'Markdown', reply_markup: keyboardConclusao });
  ctx.session.state = STATES.INITIAL;
  ctx.session.data = { 
    uid: ctx.session.data.uid, 
    cpf: ctx.session.data.cpf, 
    nome: ctx.session.data.nome 
  };
}

async function processarEnvio(ctx, userService) {
  try {
    console.log('🔍 DEBUG processarEnvio - SESSÃO:', {
      uid: ctx.session.data.uid,
      cpf: ctx.session.data.cpf,
      nome: ctx.session.data.nome,
      arquivo: ctx.session.data.arquivo?.file_name,
      tipoDocumento: ctx.session.data.tipoDocumento
    });

    const { uid, arquivo, tipoDocumento } = ctx.session.data;

    if (!uid) {
      console.error('❌ UID não encontrado na sessão!');
      await ctx.reply("❌ Erro: Identificação não encontrada. Use /start.");
      return;
    }

    const file = await ctx.api.getFile(arquivo.file_id);
    const fileUrl = `https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${file.file_path}`;

    const response = await fetch(fileUrl);
    const buffer = await response.arrayBuffer();
    const base64String = Buffer.from(buffer).toString('base64');

    const mapeamento = {
      "ART do Projeto": "art",
      "ART do Projeto Hídrico": "art",
      "Projeto Técnico Ambiental (PTA)": "projetoTecnico",
      "Projeto Técnico + Balanço Hídrico": "projetoTecnico",
      "Matrícula do Imóvel": "croqui",
      "Comprovante de Pagamento": "comprovantePagamento",
      "CPF/RG": "documentoIdentificacao",
      "CNPJ + Contrato Social": "cnpjContratoSocial",
      "Formulário RGP Preenchido": "formularioRGP",
      "GRU Paga": "gruPaga",
      "Comprovante de Residência": "comprovanteResidencia"
    };

    const chaveDocumento = mapeamento[tipoDocumento] || 'outros';

    console.log('📤 Enviando para Service:', { uid, chaveDocumento, nome: arquivo.file_name });

    // ✅ ENVIA UID
    const resultado = await userService.inserirDocumentoProdutor(uid, {
      tipoDocumentoChave: chaveDocumento,
      nome: arquivo.file_name,
      base64: base64String,
      mimeType: arquivo.mime_type
    });

    await ctx.reply(
      `✅ *Documento Salvo!*\n\n` +
      `👤 *Produtor:* ${ctx.session.data.nome}\n` +
      `📄 *CPF:* ${ctx.session.data.cpf}\n` +
      `📂 *Tipo:* ${tipoDocumento}\n` +
      `🆔 *ID:* ${resultado.id}`,
      { parse_mode: 'Markdown', reply_markup: keyboardConclusao }
    );

  } catch (error) {
    console.error('Erro no fluxo de envio:', error);
    await ctx.reply("❌ Erro ao salvar documento. Tente novamente.");
  } finally {
    ctx.session.state = STATES.INITIAL;
    ctx.session.data = { 
      uid: ctx.session.data.uid, 
      cpf: ctx.session.data.cpf, 
      nome: ctx.session.data.nome 
    };
  }
}

function pushState(ctx, state) {
  if (!ctx.session.data.historico) ctx.session.data.historico = [];
  ctx.session.data.historico.push(state);
}

async function voltarEstadoAnterior(ctx) {
  const historico = ctx.session.data.historico || [];

  if (!historico.length) {
    ctx.session.state = STATES.INITIAL;
    ctx.session.data = { 
      uid: ctx.session.data.uid, 
      cpf: ctx.session.data.cpf, 
      nome: ctx.session.data.nome 
    };
    return ctx.reply('🏠 Menu', { reply_markup: menuPrincipal });
  }

  const estadoAnterior = historico.pop();
  ctx.session.state = estadoAnterior;

  await ctx.reply('⬅️ Voltando...', { reply_markup: { remove_keyboard: true } });

  switch (estadoAnterior) {
    case STATES.AGUARDANDO_SELECAO_LICENCA:
      await mostrarListaLicencas(ctx, ctx.session.data.tipo, ctx.session.data.checklist);
      break;
    case STATES.AGUARDANDO_ARQUIVO:
      await mostrarInfoDocumentos(ctx, ctx.session.data.licencaSelecionada);
      break;
    case STATES.AGUARDANDO_TIPO_DOC:
      await mostrarTiposDocumento(ctx);
      break;
    default:
      await ctx.reply('Use os botões', { reply_markup: { keyboard: [['⬅️ Voltar']], resize_keyboard: true } });
  }
}

function getEmojiStatus(lic, tipo) {
  if (tipo === TIPOS_PROCESSO.REGULARIZACAO) {
    return lic.status === 'vencida' ? '🔴' : lic.status === 'irregular' ? '⚠️' : '🟡';
  }
  return lic.dias_restantes <= 30 ? '🔴' : lic.dias_restantes <= 60 ? '🟡' : '🟢';
}

async function buscarChecklist(tipo) {
  return new Promise(r => setTimeout(() => r(MOCK_CHECKLISTS[tipo]), 1000));
}

module.exports = iniciarFluxoProcessoLicenca;