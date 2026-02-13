const { db } = require('../config/firebase');

class UserService {
    /**
     * Busca usuário pelo CPF e retorna o UID vinculado
     */
    async buscarUsuarioPorCpf(cpf) {
        try {
            const snapshot = await db.collection('usuarios')
                .where('cpf', '==', cpf)
                .limit(1)
                .get();

            if (snapshot.empty) return null;

            const data = snapshot.docs[0].data();
            return {
                uid: data.uid, 
                ...data      
            };
        } catch (error) {
            console.error('Erro ao buscar usuário:', error);
            throw error;
        }
    }

    /**
     * Insere documento na coleção produtores usando UID
     */
    async inserirDocumentoProdutor(uid, dadosArquivo) {
        try {
            // ✅ ADICIONA um novo documento na coleção usando UID
            const docRef = await db.collection('produtores').add({
                uid: uid, // ✅ UID em vez de CPF
                tipoDocumento: dadosArquivo.tipoDocumentoChave,
                nomeArquivo: dadosArquivo.nome,
                conteudo: dadosArquivo.base64, // ✅ BASE64
                mimeType: dadosArquivo.mimeType,
                dataEnvio: new Date().toISOString()
            });

            console.log(`✅ Documento inserido com ID: ${docRef.id} para UID: ${uid}`);

            return { id: docRef.id, sucesso: true };
        } catch (error) {
            console.error('Erro ao inserir documento:', error);
            throw error;
        }
    }
}

module.exports = UserService;