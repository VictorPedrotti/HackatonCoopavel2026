const app = require('./app');
require('./config/firebase'); // Inicializa Firebase

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log('');
  console.log('=================================================');
  console.log('🚀 Servidor Backend iniciado com sucesso!');
  console.log('=================================================');
  console.log(`📍 URL: http://localhost:${PORT}`);
  console.log(`🔥 Firebase: Conectado`);
  console.log(`⏰ Hora: ${new Date().toLocaleString('pt-BR')}`);
  console.log('=================================================');
  console.log('');
  console.log('📚 Endpoints disponíveis:');
  console.log('  GET  /api/health');
  console.log('  POST /api/auth/register');
  console.log('  GET  /api/auth/me');
  console.log('  GET  /api/produtores');
  console.log('  POST /api/produtores');
  console.log('  GET  /api/produtores/:id');
  console.log('  PUT  /api/produtores/:id');
  console.log('  DELETE /api/produtores/:id');
  console.log('  GET  /api/produtores/:id/checklist');
  console.log('');
  console.log('✨ Pronto para receber requisições!');
  console.log('');
});
