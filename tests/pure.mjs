// Carrega o bloco PURE do index.html em um contexto Node isolado.
// Usado pelos testes unitários e de estresse; não toca no Firebase.
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const bloco = html.match(/\/\* PURE:BEGIN \*\/([\s\S]*?)\/\* PURE:END \*\//);
if (!bloco) throw new Error('bloco PURE não encontrado no index.html');

const contexto = vm.createContext({
  crypto: webcrypto,
  console,
  objetoPlano: (v) => (v && typeof v === 'object' ? v : {}),
});

vm.runInContext(`${bloco[1]}
;globalThis.__pure = {
  gerarCodigo, centsDe, brlCents, consultaDe, codigoValido, codigoUnico,
  linkConsulta, mensagemCodigo, codigosDeParticipantes,
  calcularRateio, extrairValores, agruparLotes, conciliarLotes
};`, contexto);

export default vm.runInContext('__pure', contexto);
