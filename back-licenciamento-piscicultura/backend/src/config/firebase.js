const admin = require('firebase-admin');
const path = require('path');

try {
  const serviceAccount = require(path.join(__dirname, '../../firebase-admin-key.json'));

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: process.env.FIREBASE_DATABASE_URL
  });

  console.log('✅ Firebase Admin inicializado');
} catch (error) {
  console.error('❌ Erro ao inicializar Firebase Admin:', error.message);
  console.log('📝 Certifique-se de ter o arquivo firebase-admin-key.json na pasta backend/');
}

const db = admin.firestore();
const auth = admin.auth();

module.exports = { admin, db, auth };
