const express = require('express');
const router = express.Router();
const {
  listarProdutores,
  obterProdutor,
  criarProdutor,
  atualizarProdutor,
  excluirProdutor,
  obterChecklist
} = require('../controllers/produtor.controller');
const { authMiddleware, roleMiddleware } = require('../middlewares/auth.middleware');

// Todas as rotas exigem autenticação
router.use(authMiddleware);

// Rotas públicas para autenticados
router.get('/', listarProdutores);
router.get('/:id', obterProdutor);
router.get('/:id/checklist', obterChecklist);

// Rotas apenas para técnicos
router.post('/', roleMiddleware(['tecnico', 'admin']), criarProdutor);
router.put('/:id', roleMiddleware(['tecnico', 'admin']), atualizarProdutor);
router.delete('/:id', roleMiddleware(['tecnico', 'admin']), excluirProdutor);

module.exports = router;
