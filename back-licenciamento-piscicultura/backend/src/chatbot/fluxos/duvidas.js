const { STATES } = require('../utils/constants');
const { Keyboard } = require('grammy');
const GeminiService = require('../../services/GeminiService');

function iniciarFluxoDuvidas(bot) {
  // Inicializa o serviço Gemini
  const gemini = new GeminiService(); 
  
  // Verifica instalação ao iniciar
  gemini.verificarInstalacao().then(instalado => {
    if (!instalado) {
      console.warn('⚠️ AVISO: Gemini CLI não está instalado ou configurado corretamente!');
    }
  });

  bot.hears(['❓ Dúvidas', 'Dúvidas'], async (ctx) => {
    ctx.session.state = STATES.DUVIDAS_AGUARDANDO_MENSAGEM;
    ctx.session.data = {
      tipo: 'duvidas',
      iniciadoEm: new Date()
    };

    const keyboardVoltar = new Keyboard()
      .text('⬅️ Voltar')
      .resized();

    await ctx.reply(
      '❓ *Central de Dúvidas com IA*\n\n' +
      '🤖 Faça sua pergunta e nossa IA especializada responderá com base no contexto de licenciamento ambiental!\n\n' +
      '💡 *Dica:* Seja específico em sua pergunta para obter respostas mais precisas.\n\n' +
      '✍️ Digite sua dúvida abaixo:',
      { 
        parse_mode: 'Markdown',
        reply_markup: keyboardVoltar
      }
    );
  });

  bot.on('message:text', async (ctx, next) => {
    // Verifica se está no estado correto
    if (ctx.session.state !== STATES.DUVIDAS_AGUARDANDO_MENSAGEM) {
      return next();
    }

    // Verifica se é do tipo dúvidas
    if (ctx.session.data?.tipo !== 'duvidas') {
      return next();
    }

    const texto = ctx.message.text;
    
    // Ignora comandos e botões
    if (texto.startsWith('/') || 
        texto.startsWith('🆕') || 
        texto.startsWith('🔄') ||
        texto.startsWith('📋') ||
        texto.startsWith('❓') ||
        texto.includes('Voltar') ||
        texto.includes('Menu Principal')) {
      return next();
    }

    // Mostra mensagem de processamento
    const processingMsg = await ctx.reply('🤖 Consultando a IA, aguarde um momento...');

    try {
      // Consulta o Gemini
      const resposta = await gemini.ask(texto);

      // Remove a mensagem de processamento
      await ctx.api.deleteMessage(ctx.chat.id, processingMsg.message_id);

      // Envia a resposta do Gemini
      await ctx.reply(
        '🤖 *Resposta da IA:*\n\n' +
        resposta +
        '\n\n' +
        '───────────────────\n' +
        '💬 *Sua pergunta foi:* ' + texto.substring(0, 100) + (texto.length > 100 ? '...' : ''),
        { parse_mode: 'Markdown' }
      );

      // Log da interação
      console.log('📊 Dúvida respondida pela IA:', {
        usuario: ctx.from.id,
        nome: ctx.from.first_name,
        pergunta: texto,
        timestamp: new Date()
      });

      // Oferece opções ao usuário
      const keyboardFinal = new Keyboard()
        .text('❓ Outra Dúvida').row()
        .text('🏠 Menu Principal')
        .resized();

      setTimeout(async () => {
        await ctx.reply(
          'Posso ajudar com mais alguma coisa?',
          { reply_markup: keyboardFinal }
        );
      }, 1000);

    } catch (error) {
      console.error('❌ Erro ao processar dúvida:', error);

      // Remove a mensagem de processamento
      try {
        await ctx.api.deleteMessage(ctx.chat.id, processingMsg.message_id);
      } catch (e) {
        // Ignora erro ao deletar mensagem
      }

      // Envia mensagem de erro amigável
      await ctx.reply(
        '😔 *Ops! Algo deu errado*\n\n' +
        'Não consegui processar sua pergunta no momento.\n\n' +
        '🔄 Por favor, tente novamente em alguns instantes.\n\n' +
        `⚠️ Erro: ${error.message}`,
        { parse_mode: 'Markdown' }
      );

      // Oferece tentar novamente
      const keyboardErro = new Keyboard()
        .text('🔄 Tentar Novamente').row()
        .text('🏠 Menu Principal')
        .resized();

      setTimeout(async () => {
        await ctx.reply(
          'O que deseja fazer?',
          { reply_markup: keyboardErro }
        );
      }, 1000);
    }
  });

  // Handler para fazer outra dúvida
  bot.hears(['❓ Outra Dúvida', '🔄 Tentar Novamente'], async (ctx) => {
    ctx.session.state = STATES.DUVIDAS_AGUARDANDO_MENSAGEM;
    ctx.session.data = {
      tipo: 'duvidas',
      iniciadoEm: new Date()
    };

    const keyboardVoltar = new Keyboard()
      .text('⬅️ Voltar')
      .resized();

    await ctx.reply(
      '❓ *Nova Pergunta*\n\n' +
      'Digite sua dúvida:',
      { 
        parse_mode: 'Markdown',
        reply_markup: keyboardVoltar
      }
    );
  });
}

module.exports = iniciarFluxoDuvidas;