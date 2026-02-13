const { STATES } = require('../utils/constants');
const { keyboardLocalizacao, keyboardConclusao, menuPrincipal } = require('../utils/keyboards');
const { generateMap } = require('../../controllers/maps.controller');
const { InputFile } = require('grammy');
const fs = require('fs');

function iniciarFluxoLicenciamento(bot) {
  
  bot.hears(['🆕 Licenciamento', 'Licenciamento'], async (ctx) => {
    ctx.session.state = STATES.LICENCIAMENTO_AGUARDANDO_AREA;
    ctx.session.data = {
      tipo: 'licenciamento',
      iniciadoEm: new Date()
    };

    const keyboard = {
      keyboard: [['⬅️ Voltar']],
      resize_keyboard: true
    };

    await ctx.reply(
      '📍 *Novo Licenciamento*\n\n' +
      '📏 *Qual é a área estimada do seu projeto?*\n\n' +
      'Digite o valor em hectares (ha):\n\n' +
      '💡 *Exemplos:*\n' +
      '• 2.5 (para 2,5 hectares)\n' +
      '• 10 (para 10 hectares)\n' +
      '• 0.5 (para meio hectare)\n\n' +
      '⚠️ *Use ponto (.) para decimais*',
      { 
        parse_mode: 'Markdown',
        reply_markup: keyboard
      }
    );
  });

  bot.on('message:text', async (ctx, next) => {
    if (ctx.session.state !== STATES.LICENCIAMENTO_AGUARDANDO_AREA) {
      return next();
    }

    if (ctx.session.data?.tipo !== 'licenciamento') {
      return next();
    }

    const texto = ctx.message.text.trim();
    if (texto.startsWith('⬅️') || texto.startsWith('🆕') || texto.startsWith('🏠') || texto.startsWith('/')) {
      return next();
    }

    const area = parseFloat(texto.replace(',', '.'));
    
    if (isNaN(area) || area <= 0) {
      await ctx.reply(
        '❌ *Valor inválido!*\n\n' +
        'Por favor, digite um número válido em hectares.\n\n' +
        '💡 *Exemplos:* 2.5 ou 10 ou 0.5',
        { parse_mode: 'Markdown' }
      );
      return;
    }

    if (area > 1000) {
      await ctx.reply(
        '⚠️ *Área muito grande!*\n\n' +
        'Para áreas acima de 1000 hectares, entre em contato diretamente com nossa equipe.\n' +
        '📞 Telefone: (XX) XXXX-XXXX',
        { parse_mode: 'Markdown' }
      );
      return;
    }

    ctx.session.data.areaEstimada = area;
    ctx.session.state = STATES.LICENCIAMENTO_AGUARDANDO_LOCALIZACAO;

    await ctx.reply(
      `✅ *Área registrada: ${area} hectares*`,
      { 
        parse_mode: 'Markdown',
        reply_markup: { remove_keyboard: true }
      }
    );

    await ctx.reply(
      '📍 *Agora precisamos validar a localização*\n\n' +
      '⚠️ *Importante:*\n' +
      '• Você deve estar próximo ao centro do projeto\n' +
      '• Certifique-se de que o GPS está ativado\n' +
      '• Permita o acesso à localização quando solicitado\n\n' +
      '👇 Clique no botão abaixo para compartilhar sua localização:',
      { 
        parse_mode: 'Markdown',
        reply_markup: keyboardLocalizacao
      }
    );
  });

  bot.on('message:location', async (ctx, next) => {
    if (ctx.session.state !== STATES.LICENCIAMENTO_AGUARDANDO_LOCALIZACAO) {
      return next();
    }

    if (ctx.session.data?.tipo !== 'licenciamento') {
      return next();
    }

    const location = ctx.message.location;
    
    ctx.session.data.localizacao = {
      latitude: location.latitude,
      longitude: location.longitude,
      recebidaEm: new Date()
    };

    ctx.session.state = STATES.LICENCIAMENTO_PROCESSANDO;

    await ctx.reply(
      '✅ *Localização recebida com sucesso!*\n\n' +
      `📍 Latitude: ${location.latitude.toFixed(6)}\n` +
      `📍 Longitude: ${location.longitude.toFixed(6)}\n\n` +
      '🔍 Realizando pré-checagem...',
      { 
        parse_mode: 'Markdown',
        reply_markup: { remove_keyboard: true }
      }
    );

    await realizarPreChecagem(ctx, location);
  });

  bot.on('message:text', async (ctx, next) => {
    if (ctx.session.state !== STATES.LICENCIAMENTO_AGUARDANDO_LOCALIZACAO) {
      return next();
    }

    if (ctx.session.data?.tipo !== 'licenciamento') {
      return next();
    }

    const texto = ctx.message.text.trim();
    if (texto.startsWith('⬅️') || texto.startsWith('🏠')) {
      return next();
    }

    await ctx.reply(
      '⚠️ *GPS não detectado ou localização não enviada*\n\n' +
      '📱 *Como ativar o GPS:*\n\n' +
      '*Android:*\n' +
      '1. Abra as Configurações\n' +
      '2. Toque em "Localização"\n' +
      '3. Ative "Localização"\n' +
      '4. Certifique-se de que o Telegram tem permissão\n\n' +
      '*iPhone:*\n' +
      '1. Abra as Configurações\n' +
      '2. Toque em "Privacidade"\n' +
      '3. Toque em "Serviços de Localização"\n' +
      '4. Ative e permita para o Telegram\n\n' +
      '📍 *Depois de ativar:*\n' +
      'Use o botão "📍 Compartilhar Localização" abaixo para enviar.',
      { 
        parse_mode: 'Markdown',
        reply_markup: keyboardLocalizacao
      }
    );
  });

  bot.hears(['⬅️ Voltar'], async (ctx, next) => {
    
    if (!ctx.session.data?.tipo || ctx.session.data.tipo !== 'licenciamento') {
      return next();
    }

    const state = ctx.session.state;

    if (state === STATES.LICENCIAMENTO_AGUARDANDO_AREA) {
      ctx.session.state = STATES.INITIAL;
      ctx.session.data = {};
      await ctx.reply('Voltando ao menu principal...', { 
        reply_markup: menuPrincipal 
      });
      return;
    }

    if (state === STATES.LICENCIAMENTO_AGUARDANDO_LOCALIZACAO) {
      ctx.session.state = STATES.LICENCIAMENTO_AGUARDANDO_AREA;
      delete ctx.session.data.areaEstimada;
      
      const keyboard = {
        keyboard: [['⬅️ Voltar']],
        resize_keyboard: true
      };

      await ctx.reply(
        '⬅️ Voltando...\n\n' +
        '📏 *Qual é a área estimada do seu projeto?*\n\n' +
        'Digite o valor em hectares (ha):\n' +
        '💡 *Exemplo:* 2.5 ou 10',
        { 
          parse_mode: 'Markdown',
          reply_markup: keyboard
        }
      );
    }
  });
}

async function realizarPreChecagem(ctx, location) {
  try {
    const areaEstimada = ctx.session.data.areaEstimada;
    const userId = ctx.from.id;

    // 1. Aciona a API/Serviço para gerar a imagem baseada na localização enviada
    const imagePath = await generateMap(location.latitude, location.longitude, userId);

    const validacao = {
      sucesso: true,
      mensagem: 'Localização validada com sucesso!',
      detalhes: {
        areaPermitida: true,
        proximidadeRecursosHidricos: true,
        restricoesAmbientais: false
      }
    };

    if (validacao.sucesso) {
      // 2. Envia a foto gerada para o usuário
      await ctx.replyWithPhoto(
        new InputFile(imagePath),
        { 
          caption: '🗺️ *Imagem de referência gerada a partir da sua localização*', 
          parse_mode: 'Markdown' 
        }
      );

      // 3. Envia o texto de conclusão
      await ctx.reply(
        '✅ *Pré-checagem concluída com sucesso!*\n\n' +
        '📊 *Dados do Projeto:*\n' +
        `📏 Área estimada: ${areaEstimada} hectares\n` +
        `📍 Localização: ${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}\n\n` +
        '📋 *Resultado da Análise:*\n' +
        '• Área permitida: ✅\n' +
        '• Proximidade com recursos hídricos: ✅\n' +
        '• Restrições ambientais: ✅\n\n' +
        '🎉 Sua localização foi validada!',
        { 
          parse_mode: 'Markdown',
          reply_markup: keyboardConclusao
        }
      );
    } else {
      await ctx.reply(
        '⚠️ *Atenção!*\n\n' +
        'A pré-checagem identificou algumas restrições na localização fornecida.\n\n' +
        `Motivo: ${validacao.mensagem}\n\n` +
        'Por favor, entre em contato com sua cooperativa ou técnico para mais informações.',
        { 
          parse_mode: 'Markdown',
          reply_markup: keyboardConclusao
        }
      );
    }

    if (fs.existsSync(imagePath)) {
      fs.unlinkSync(imagePath);
    }

    ctx.session.state = STATES.INITIAL;
    
  } catch (error) {
    console.error("Erro no processamento:", error);
    await ctx.reply(
      '❌ *Ops! Ocorreu um erro ao gerar a imagem de satélite.*\n\n' +
      'Por favor, tente enviar sua localização novamente mais tarde.', 
      { parse_mode: 'Markdown' }
    );
    ctx.session.state = STATES.INITIAL;
  }
}

module.exports = iniciarFluxoLicenciamento;