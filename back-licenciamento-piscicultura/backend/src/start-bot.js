const { Bot, session } = require('grammy');
require('dotenv').config();

const UserService = require('./services/UserService');
const iniciarFluxoLicenciamento = require('./chatbot/fluxos/licenciamento');
const iniciarFluxoProcessoLicenca = require('./chatbot/fluxos/processo-licenca'); 
const iniciarFluxoDuvidas = require('./chatbot/fluxos/duvidas');
const { menuPrincipal } = require('./chatbot/utils/keyboards');
const { STATES } = require('./chatbot/utils/constants');

const bot = new Bot(process.env.TELEGRAM_BOT_TOKEN);
const userService = new UserService();

bot.use(session({
  initial: () => ({
    state: STATES.INITIAL,
    data: {}
  })
}));

// ============ DEBUG MIDDLEWARE ============
// bot.use(async (ctx, next) => {
//   if (ctx.message?.text) {
//     console.log('\n🔍 DEBUG:');
//     console.log('  Texto:', ctx.message.text);
//     console.log('  Estado:', ctx.session.state);
//     console.log('  Tipo:', ctx.session.data?.tipo);
//   }
//   await next();
// });

// ============ COMANDO START ============
bot.command('start', async (ctx) => {
  ctx.session.state = STATES.AGUARDANDO_CPF; 
  ctx.session.data = {};
  
  await ctx.reply(
    '👋 *Bem-vindo ao Sistema de Licenciamento!*\n\n' +
    'Para continuar, por favor, *digite seu CPF* (apenas números):',
    { parse_mode: 'Markdown' }
  );
});

// ============ CAPTURA DE CPF ============
bot.on('message:text', async (ctx, next) => {
  if (ctx.session.state !== STATES.AGUARDANDO_CPF) {
    return next();
  }

  const cpfInformado = ctx.message.text.replace(/\D/g, '');

  if (cpfInformado.length !== 11) {
    return await ctx.reply('⚠️ *CPF Inválido!* Digite os 11 números.');
  }

  try {
    const userData = await userService.buscarUsuarioPorCpf(cpfInformado);

    if (!userData) {
      return await ctx.reply('❌ Usuário não encontrado com este CPF.');
    }

    if (userData.ativo === false) {
      return await ctx.reply('⚠️ Sua conta está desativada.');
    }

    // ✅ SALVA UID NA SESSÃO
    ctx.session.data.uid = userData.uid;
    ctx.session.data.cpf = cpfInformado;
    ctx.session.data.nome = userData.nome;
    ctx.session.data.role = userData.role;
    ctx.session.state = STATES.INITIAL;

    await ctx.reply(`✅ Bem-vindo, *${userData.nome}*!`, {
      parse_mode: 'Markdown',
      reply_markup: menuPrincipal
    });

  } catch (error) {
    console.error('Erro no login:', error);
    await ctx.reply('❌ Erro técnico ao consultar banco de dados.');
  }
});

// ============ BOTÃO MENU PRINCIPAL ============
bot.hears(['🏠 Menu Principal', '🏠 Menu Inicial'], async (ctx) => {
  ctx.session.state = STATES.INITIAL;
  ctx.session.data = { 
    uid: ctx.session.data.uid, 
    nome: ctx.session.data.nome 
  };
  
  await ctx.reply(
    '🏠 *Menu Principal*\n\n' +
    'Selecione uma opção:',
    { 
      parse_mode: 'Markdown',
      reply_markup: menuPrincipal 
    }
  );
});

// ============ REGISTRAR FLUXOS ============
iniciarFluxoProcessoLicenca(bot, userService); 
iniciarFluxoLicenciamento(bot, userService);
iniciarFluxoDuvidas(bot);

// ============ TRATAMENTO DE ERROS ============
bot.catch((err) => {
  console.error('❌ Erro capturado:', err);
  console.error('Stack:', err.stack);
});

bot.start({
  onStart: (botInfo) => {
    console.log(`✅ Bot @${botInfo.username} iniciado!`);
    console.log('📊 Aguardando mensagens...\n');
  }
});

process.once('SIGINT', () => bot.stop());
process.once('SIGTERM', () => bot.stop());