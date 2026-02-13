const { Keyboard } = require('grammy');

// Menu Principal
const menuPrincipal = new Keyboard()
  .text('🆕 Licenciamento').row()
  .text('🔄 Renovação').row()
  .text('📋 Regularização').row()
  .text('❓ Dúvidas')
  .resized();

// Teclado para solicitar localização
const keyboardLocalizacao = new Keyboard()
  .requestLocation('📍 Enviar Localização').row()
  .text('⬅️ Voltar')
  .resized();

// Teclado para tipos de licença
const keyboardTipoLicenca = new Keyboard()
  .text('Até 5ha e inferior a 10.000 kg/ha.ano').row()
  .text('De 5,1ha a 10ha e superior a 10.000 kg/ha.ano').row()
  .text('Superior a 10,1ha e superior a 10.000 kg/ha.ano').row()
  .text('⬅️ Voltar')
  .resized();

// Teclado padrão de navegação
const keyboardVoltar = new Keyboard()
  .text('⬅️ Voltar')
  .resized();

// Teclado após conclusão
const keyboardConclusao = new Keyboard()
  .text('🏠 Menu Principal')
  .resized();

module.exports = {
  menuPrincipal,
  keyboardLocalizacao,
  keyboardTipoLicenca,
  keyboardVoltar,
  keyboardConclusao
};