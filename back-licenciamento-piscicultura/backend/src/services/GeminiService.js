const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

class GeminiService {
  constructor() {
    // Caminho relativo: sobe uma pasta (services -> src) e entra em chatbot/gemini
    this.contextPath = path.join(__dirname, '..', 'chatbot', 'gemini', 'contexto.txt');
  }

  async verificarInstalacao() {
    return new Promise((resolve) => {
      exec('gemini --version', (error) => {
        resolve(!error);
      });
    });
  }

  async ask(pergunta) {
    return new Promise((resolve, reject) => {
      // 1. Verifica se o arquivo existe no caminho calculado
      if (!fs.existsSync(this.contextPath)) {
        return reject(new Error(`Contexto não encontrado em: ${this.contextPath}`));
      }

      // 2. Lê o conteúdo do contexto
      const contexto = fs.readFileSync(this.contextPath, 'utf8');

      // 3. Prepara o comando (com escape simples para aspas)
      const promptLimpo = pergunta.replace(/"/g, '\\"');
      const comando = `gemini -m gemini-2.0-flash -p "${promptLimpo}"`;

      // 4. Executa a CLI
      const processo = exec(comando, (error, stdout, stderr) => {
        if (error) {
          return reject(new Error(stderr || error.message));
        }
        resolve(stdout.trim());
      });

      // 5. Injeta o conteúdo do contexto no fluxo de entrada (stdin)
      // Isso substitui o "type contexto.txt |" do terminal
      processo.stdin.write(contexto);
      processo.stdin.end();
    });
  }
}

module.exports = GeminiService;