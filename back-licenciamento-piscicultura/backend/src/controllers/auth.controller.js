const { auth, db } = require('../config/firebase');
const admin = require('firebase-admin');

// Registrar novo usuário
const register = async (req, res) => {
  try {
    const { email, password, nome, role, municipio, empresa } = req.body;

    // Validações básicas
    if (!email || !password || !nome || !role) {
      return res.status(400).json({ 
        error: 'Dados obrigatórios ausentes',
        message: 'Email, senha, nome e role são obrigatórios'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({ 
        error: 'Senha muito curta',
        message: 'A senha deve ter no mínimo 6 caracteres'
      });
    }

    if (!['tecnico', 'comprador', 'admin'].includes(role)) {
      return res.status(400).json({ 
        error: 'Role inválido',
        message: 'Role deve ser: tecnico, comprador ou admin'
      });
    }

    // Criar usuário no Firebase Auth
    const userRecord = await auth.createUser({
      email,
      password,
      displayName: nome
    });

    console.log(`✅ Usuário criado no Firebase Auth: ${userRecord.uid}`);

    // Definir custom claims (role)
    await auth.setCustomUserClaims(userRecord.uid, { role });

    console.log(`✅ Custom claims definidos: role=${role}`);

    // Preparar dados para salvar no Firestore
    const userData = {
      uid: userRecord.uid,
      email: userRecord.email,
      nome,
      role,
      cpf,
      municipio: municipio || null,
      empresa: empresa || null,
      dataCriacao: new Date().toISOString(),
      ativo: true
    };

    // Criar documento no Firestore
    await db.collection('usuarios').doc(userRecord.uid).set(userData);

    console.log(`✅ Documento criado no Firestore: usuarios/${userRecord.uid}`);

    // 🔥 GERAR CUSTOM TOKEN PARA LOGIN AUTOMÁTICO
    const customToken = await auth.createCustomToken(userRecord.uid);

    res.status(201).json({
      message: 'Usuário criado com sucesso',
      user: {
        uid: userRecord.uid,
        email: userRecord.email,
        nome,
        role
      },
      token: customToken  // Token para login automático no frontend
    });

  } catch (error) {
    console.error('❌ Erro ao registrar usuário:', error);

    if (error.code === 'auth/email-already-in-use') {
      return res.status(400).json({ 
        error: 'Email já cadastrado',
        message: 'Este email já está em uso'
      });
    }

    res.status(500).json({ 
      error: 'Erro ao criar usuário',
      message: error.message 
    });
  }
};

// 🔥 LOGIN NO BACKEND (NOVO!)
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: 'Credenciais ausentes',
        message: 'Email e senha são obrigatórios'
      });
    }

    // Verificar se o usuário existe no Firestore
    const usersSnapshot = await db.collection('usuarios')
      .where('email', '==', email)
      .limit(1)
      .get();

    if (usersSnapshot.empty) {
      return res.status(401).json({
        error: 'Credenciais inválidas',
        message: 'Email ou senha incorretos'
      });
    }

    const userDoc = usersSnapshot.docs[0];
    const userData = userDoc.data();

    // Verificar se o usuário está ativo
    if (!userData.ativo) {
      return res.status(403).json({
        error: 'Conta desativada',
        message: 'Sua conta foi desativada. Entre em contato com o administrador.'
      });
    }

    // 🔥 VERIFICAR SENHA USANDO FIREBASE REST API
    // Firebase Admin SDK não tem método para verificar senha
    // Precisamos usar a REST API do Firebase Auth
    const FIREBASE_API_KEY = process.env.FIREBASE_API_KEY || 'AIzaSyA87TETcIIQIa-z2ojlcxGTgahNIkcgZqk';

    const verifyPasswordResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          returnSecureToken: true
        })
      }
    );

    const authData = await verifyPasswordResponse.json();

    if (!verifyPasswordResponse.ok) {
      return res.status(401).json({
        error: 'Credenciais inválidas',
        message: 'Email ou senha incorretos'
      });
    }

    // 🔥 GERAR CUSTOM TOKEN (alternativa ao idToken)
    const customToken = await auth.createCustomToken(userData.uid, {
      role: userData.role
    });

    console.log(`✅ Login bem-sucedido: ${userData.email}`);

    res.json({
      message: 'Login realizado com sucesso',
      user: {
        uid: userData.uid,
        email: userData.email,
        nome: userData.nome,
        cpf: req.body.cpf,
        role: userData.role,
        municipio: userData.municipio,
        empresa: userData.empresa
      },
      // Retornar ambos os tokens
      token: authData.idToken,        // ID Token do Firebase (JWT)
      customToken: customToken,       // Custom Token (se precisar)
      refreshToken: authData.refreshToken,
      expiresIn: authData.expiresIn   // Tempo de expiração (3600 segundos = 1 hora)
    });

  } catch (error) {
    console.error('❌ Erro no login:', error);
    res.status(500).json({
      error: 'Erro ao fazer login',
      message: error.message
    });
  }
};

// Obter dados do usuário logado
const getMe = async (req, res) => {
  try {
    const userDoc = await db.collection('usuarios').doc(req.user.uid).get();

    if (!userDoc.exists) {
      return res.status(404).json({ 
        error: 'Usuário não encontrado no banco de dados' 
      });
    }

    res.json({
      uid: req.user.uid,
      ...userDoc.data()
    });

  } catch (error) {
    console.error('Erro ao buscar usuário:', error);
    res.status(500).json({ 
      error: 'Erro ao buscar dados do usuário',
      message: error.message 
    });
  }
};

// 🔥 REFRESH TOKEN (NOVO!)
const refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        error: 'Refresh token ausente',
        message: 'Refresh token é obrigatório'
      });
    }

    const FIREBASE_API_KEY = process.env.FIREBASE_API_KEY || 'AIzaSyA87TETcIIQIa-z2ojlcxGTgahNIkcgZqk';

    const response = await fetch(
      `https://securetoken.googleapis.com/v1/token?key=${FIREBASE_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'refresh_token',
          refresh_token: refreshToken
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(401).json({
        error: 'Refresh token inválido',
        message: 'Não foi possível renovar o token'
      });
    }

    res.json({
      token: data.id_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in
    });

  } catch (error) {
    console.error('❌ Erro ao renovar token:', error);
    res.status(500).json({
      error: 'Erro ao renovar token',
      message: error.message
    });
  }
};

// 🔥 LOGOUT (NOVO!)
const logout = async (req, res) => {
  try {
    const uid = req.user.uid;

    // Revogar todos os refresh tokens do usuário
    await auth.revokeRefreshTokens(uid);

    console.log(`✅ Tokens revogados para usuário: ${uid}`);

    res.json({
      message: 'Logout realizado com sucesso'
    });

  } catch (error) {
    console.error('❌ Erro no logout:', error);
    res.status(500).json({
      error: 'Erro ao fazer logout',
      message: error.message
    });
  }
};



module.exports = { 
  register, 
  login,      // 🔥 NOVO!
  getMe,
  refreshToken,  // 🔥 NOVO!
  logout      // 🔥 NOVO!
};