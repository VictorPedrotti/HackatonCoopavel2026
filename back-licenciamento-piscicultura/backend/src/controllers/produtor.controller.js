const { db } = require('../config/firebase');

// Helper para calcular percentual de completude
const calcularPercentualCompleto = (produtor) => {
  const camposObrigatorios = [
    'cpf', 'rg', 'nome', 'email', 'telefone',
    'propriedade.municipio', 'propriedade.ccir', 'propriedade.car', 'propriedade.matricula',
    'empreendimento.especie', 'empreendimento.areaLaminaAgua', 'empreendimento.sistemaProducao',
    'empreendimento.coordenadas', 'empreendimento.vazaoRequerida',
    'documentacaoTecnica.art', 'documentacaoTecnica.projetoTecnico'
  ];

  let preenchidos = 0;

  camposObrigatorios.forEach(campo => {
    const valor = campo.split('.').reduce((obj, key) => obj?.[key], produtor);
    if (valor !== null && valor !== undefined && valor !== '') {
      preenchidos++;
    }
  });

  return Math.round((preenchidos / camposObrigatorios.length) * 100);
};

// Helper para determinar status baseado no percentual
const determinarStatus = (percentual) => {
  if (percentual < 100) return 'cadastro_incompleto';
  return 'cadastro_completo';
};

// Criar produtor
const criarProdutor = async (req, res) => {
  try {
    const dadosProdutor = req.body;
    const tecnicoId = req.user.uid;
    const tecnicoNome = req.user.nome;

    // Validações básicas
    if (!dadosProdutor.cpf || !dadosProdutor.nome) {
      return res.status(400).json({
        error: 'Dados obrigatórios ausentes',
        message: 'CPF e nome são obrigatórios'
      });
    }

    const agora = new Date().toISOString();

    // Estrutura do documento com a nova arquitetura
    const novoProdutor = {
      cpf: dadosProdutor.cpf,
      rg: dadosProdutor.rg || null,
      nome: dadosProdutor.nome,
      email: dadosProdutor.email || null,
      telefone: dadosProdutor.telefone || null,

      // Propriedade (Map/Object)
      propriedade: {
        municipio: dadosProdutor.municipio || null,
        ccir: dadosProdutor.ccir || null,
        car: dadosProdutor.car || null,
        matricula: dadosProdutor.matricula || null,
        endereco: dadosProdutor.endereco || null
      },

      // Empreendimento (Map/Object)
      empreendimento: {
        especie: dadosProdutor.especie || null,
        areaLaminaAgua: dadosProdutor.areaLaminaAgua || null,
        sistemaProducao: dadosProdutor.sistemaProducao || null,
        coordenadas: dadosProdutor.coordenadas ? {
          latitude: dadosProdutor.coordenadas.latitude || null,
          longitude: dadosProdutor.coordenadas.longitude || null
        } : null,
        vazaoRequerida: dadosProdutor.vazaoRequerida || null
      },

      // Documentação Técnica (Map/Object) - Referências
      documentacaoTecnica: {
        art: null,
        projetoTecnico: null,
        croqui: null
      },

      // Controle
      status: 'cadastro_incompleto',
      percentualCompleto: 0,
      tecnicoResponsavelId: tecnicoId,
      tecnicoResponsavelNome: tecnicoNome,
      ativo: true,
      dataCriacao: agora,
      dataAtualizacao: agora
    };

    // Calcular percentual
    novoProdutor.percentualCompleto = calcularPercentualCompleto(novoProdutor);
    novoProdutor.status = determinarStatus(novoProdutor.percentualCompleto);

    // Criar documento no Firestore (ID auto-gerado)
    const docRef = await db.collection('produtores').add(novoProdutor);

    // Adicionar o ID ao documento
    await docRef.update({ id: docRef.id });

    console.log(`✅ Produtor criado: ${docRef.id} - ${novoProdutor.nome}`);

    res.status(201).json({
      message: 'Produtor criado com sucesso',
      id: docRef.id,
      produtor: {
        id: docRef.id,
        ...novoProdutor
      }
    });

  } catch (error) {
    console.error('❌ Erro ao criar produtor:', error);
    res.status(500).json({
      error: 'Erro ao criar produtor',
      message: error.message
    });
  }
};

// Listar produtores
const listarProdutores = async (req, res) => {
  try {
    const { status, municipio, search } = req.query;
    const tecnicoId = req.user.uid;
    const tecnicoRole = req.user.role;

    let query = db.collection('produtores').where('ativo', '==', true);

    // Filtrar por técnico (se não for admin)
    if (tecnicoRole === 'tecnico') {
      query = query.where('tecnicoResponsavelId', '==', tecnicoId);
    }

    // Filtros adicionais
    if (status) {
      query = query.where('status', '==', status);
    }

    if (municipio) {
      query = query.where('propriedade.municipio', '==', municipio);
    }

    // Ordenar por data de criação (mais recentes primeiro)
    query = query.orderBy('dataCriacao', 'desc');

    const snapshot = await query.get();

    let produtores = [];
    snapshot.forEach(doc => {
      produtores.push({
        id: doc.id,
        ...doc.data()
      });
    });

    // Busca por texto (nome ou CPF) - filtro no backend
    if (search) {
      const searchLower = search.toLowerCase();
      produtores = produtores.filter(p => 
        p.nome?.toLowerCase().includes(searchLower) ||
        p.cpf?.includes(search)
      );
    }

    console.log(`✅ Listados ${produtores.length} produtores`);

    res.json({
      total: produtores.length,
      produtores
    });

  } catch (error) {
    console.error('❌ Erro ao listar produtores:', error);
    res.status(500).json({
      error: 'Erro ao listar produtores',
      message: error.message
    });
  }
};

// Obter produtor por ID
const obterProdutor = async (req, res) => {
  try {
    const { id } = req.params;

    const doc = await db.collection('produtores').doc(id).get();

    if (!doc.exists) {
      return res.status(404).json({
        error: 'Produtor não encontrado'
      });
    }

    const produtor = {
      id: doc.id,
      ...doc.data()
    };

    res.json(produtor);

  } catch (error) {
    console.error('❌ Erro ao obter produtor:', error);
    res.status(500).json({
      error: 'Erro ao obter produtor',
      message: error.message
    });
  }
};

// Atualizar produtor
const atualizarProdutor = async (req, res) => {
  try {
    const { id } = req.params;
    const dadosAtualizacao = req.body;

    const docRef = db.collection('produtores').doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return res.status(404).json({
        error: 'Produtor não encontrado'
      });
    }

    // Preparar dados de atualização
    const atualizacao = {
      dataAtualizacao: new Date().toISOString()
    };

    // Campos simples
    if (dadosAtualizacao.cpf) atualizacao.cpf = dadosAtualizacao.cpf;
    if (dadosAtualizacao.rg) atualizacao.rg = dadosAtualizacao.rg;
    if (dadosAtualizacao.nome) atualizacao.nome = dadosAtualizacao.nome;
    if (dadosAtualizacao.email) atualizacao.email = dadosAtualizacao.email;
    if (dadosAtualizacao.telefone) atualizacao.telefone = dadosAtualizacao.telefone;

    // Atualizar propriedade (individual)
    if (dadosAtualizacao.municipio) atualizacao['propriedade.municipio'] = dadosAtualizacao.municipio;
    if (dadosAtualizacao.ccir) atualizacao['propriedade.ccir'] = dadosAtualizacao.ccir;
    if (dadosAtualizacao.car) atualizacao['propriedade.car'] = dadosAtualizacao.car;
    if (dadosAtualizacao.matricula) atualizacao['propriedade.matricula'] = dadosAtualizacao.matricula;
    if (dadosAtualizacao.endereco) atualizacao['propriedade.endereco'] = dadosAtualizacao.endereco;

    // Atualizar empreendimento
    if (dadosAtualizacao.especie) atualizacao['empreendimento.especie'] = dadosAtualizacao.especie;
    if (dadosAtualizacao.areaLaminaAgua !== undefined) atualizacao['empreendimento.areaLaminaAgua'] = dadosAtualizacao.areaLaminaAgua;
    if (dadosAtualizacao.sistemaProducao) atualizacao['empreendimento.sistemaProducao'] = dadosAtualizacao.sistemaProducao;
    if (dadosAtualizacao.vazaoRequerida !== undefined) atualizacao['empreendimento.vazaoRequerida'] = dadosAtualizacao.vazaoRequerida;

    if (dadosAtualizacao.coordenadas) {
      atualizacao['empreendimento.coordenadas'] = {
        latitude: dadosAtualizacao.coordenadas.latitude || null,
        longitude: dadosAtualizacao.coordenadas.longitude || null
      };
    }

    // Atualizar documentação técnica (referências)
    if (dadosAtualizacao.art) atualizacao['documentacaoTecnica.art'] = dadosAtualizacao.art;
    if (dadosAtualizacao.projetoTecnico) atualizacao['documentacaoTecnica.projetoTecnico'] = dadosAtualizacao.projetoTecnico;
    if (dadosAtualizacao.croqui) atualizacao['documentacaoTecnica.croqui'] = dadosAtualizacao.croqui;

    // Status manual
    if (dadosAtualizacao.status) {
      atualizacao.status = dadosAtualizacao.status;
    }

    // Atualizar documento
    await docRef.update(atualizacao);

    // Recalcular percentual
    const docAtualizado = await docRef.get();
    const produtorAtualizado = docAtualizado.data();

    const percentual = calcularPercentualCompleto(produtorAtualizado);
    await docRef.update({
      percentualCompleto: percentual,
      status: dadosAtualizacao.status || determinarStatus(percentual)
    });

    console.log(`✅ Produtor atualizado: ${id}`);

    res.json({
      message: 'Produtor atualizado com sucesso',
      id
    });

  } catch (error) {
    console.error('❌ Erro ao atualizar produtor:', error);
    res.status(500).json({
      error: 'Erro ao atualizar produtor',
      message: error.message
    });
  }
};

// Excluir produtor (soft delete)
const excluirProdutor = async (req, res) => {
  try {
    const { id } = req.params;

    const docRef = db.collection('produtores').doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return res.status(404).json({
        error: 'Produtor não encontrado'
      });
    }

    // Soft delete
    await docRef.update({
      ativo: false,
      dataAtualizacao: new Date().toISOString()
    });

    console.log(`✅ Produtor excluído (soft delete): ${id}`);

    res.json({
      message: 'Produtor excluído com sucesso'
    });

  } catch (error) {
    console.error('❌ Erro ao excluir produtor:', error);
    res.status(500).json({
      error: 'Erro ao excluir produtor',
      message: error.message
    });
  }
};

// Obter checklist
const obterChecklist = async (req, res) => {
  try {
    const { id } = req.params;

    const doc = await db.collection('produtores').doc(id).get();

    if (!doc.exists) {
      return res.status(404).json({
        error: 'Produtor não encontrado'
      });
    }

    const produtor = doc.data();

    const checklist = {
      produtorId: id,
      checklist: {
        documentacaoProdutor: {
          cpf: !!produtor.cpf,
          rg: !!produtor.rg,
          nome: !!produtor.nome,
          email: !!produtor.email,
          telefone: !!produtor.telefone,
          percentual: 0
        },
        documentacaoPropriedade: {
          municipio: !!produtor.propriedade?.municipio,
          ccir: !!produtor.propriedade?.ccir,
          car: !!produtor.propriedade?.car,
          matricula: !!produtor.propriedade?.matricula,
          percentual: 0
        },
        documentacaoTecnica: {
          art: !!produtor.documentacaoTecnica?.art,
          projetoTecnico: !!produtor.documentacaoTecnica?.projetoTecnico,
          especie: !!produtor.empreendimento?.especie,
          areaLaminaAgua: !!produtor.empreendimento?.areaLaminaAgua,
          coordenadas: !!produtor.empreendimento?.coordenadas,
          vazaoRequerida: !!produtor.empreendimento?.vazaoRequerida,
          percentual: 0
        }
      },
      percentualGeral: produtor.percentualCompleto || 0,
      prontoParaProtocolo: produtor.percentualCompleto >= 100
    };

    // Calcular percentuais por seção
    Object.keys(checklist.checklist).forEach(secao => {
      const itens = checklist.checklist[secao];
      const total = Object.keys(itens).length - 1; // -1 porque 'percentual' não conta
      const preenchidos = Object.values(itens).filter(v => v === true).length;
      itens.percentual = Math.round((preenchidos / total) * 100);
    });

    res.json(checklist);

  } catch (error) {
    console.error('❌ Erro ao obter checklist:', error);
    res.status(500).json({
      error: 'Erro ao obter checklist',
      message: error.message
    });
  }
};

module.exports = {
  criarProdutor,
  listarProdutores,
  obterProdutor,
  atualizarProdutor,
  excluirProdutor,
  obterChecklist
};