import test from 'node:test';
import assert from 'node:assert/strict';
import P from './pure.mjs';

const participante = (nome, extra = {}) => ({
  nome,
  jogos: ['01 - 02 - 03 - 04 - 05 - 06'],
  pago: 0,
  status: 'pendente',
  ...extra,
});

test('gerarCodigo: 6 caracteres do alfabeto seguro', () => {
  for (let i = 0; i < 50; i++) assert.match(P.gerarCodigo(6), /^[A-HJ-NP-Z2-9]{6}$/);
});

test('codigoValido: só aceita 6 caracteres maiúsculos', () => {
  assert.equal(P.codigoValido('ABC234'), true);
  assert.equal(P.codigoValido('abc234'), false);
  assert.equal(P.codigoValido('ABC23'), false);
  assert.equal(P.codigoValido(''), false);
});

test('codigoUnico: preserva único e regenera inválido/duplicado', () => {
  const usados = new Set(['AAA222']);
  const r1 = P.codigoUnico('BBB333', usados, () => 'XXX999');
  assert.equal(r1.codigo, 'BBB333');
  assert.equal(r1.novo, false);
  assert.equal(usados.has('BBB333'), true);
  const fila = ['AAA222', 'BBB333', 'CCC444'];
  const r2 = P.codigoUnico('AAA222', usados, () => fila.shift());
  assert.equal(r2.codigo, 'CCC444');
  assert.equal(r2.novo, true);
  assert.equal(usados.has('CCC444'), true);
  const r3 = P.codigoUnico('abc123', usados, () => 'DDD555');
  assert.equal(r3.codigo, 'DDD555');
  assert.equal(r3.novo, true);
  const r4 = P.codigoUnico(123456, new Set(), () => 'EEE666');
  assert.equal(r4.codigo, '123456');
  assert.equal(r4.novo, false);
});

test('centavos e formatação BRL', () => {
  assert.equal(P.centsDe(40.07), 4007);
  assert.equal(P.centsDe(0.1 + 0.2), 30);
  assert.equal(P.brlCents(4007), 'R$ 40,07');
  assert.equal(P.brlCents(0), 'R$ 0,00');
});

test('consultaDe: limita nome e preserva jogos/status', () => {
  const c = P.consultaDe({ nome: 'A'.repeat(100), jogos: ['01 - 02'], data: '2026-01-01T00:00:00.000Z' }, 2000, 'pago');
  assert.equal(c.nome.length, 80);
  assert.deepEqual(c.jogos, ['01 - 02']);
  assert.equal(c.pago, 2000);
  assert.equal(c.status, 'pago');
  assert.equal(c.data, '2026-01-01T00:00:00.000Z');
});

test('linkConsulta: principal e multi-bolão', () => {
  assert.equal(P.linkConsulta('https://x/bolao/index.html', 'principal', 'ABC234'), 'https://x/bolao/index.html?c=ABC234');
  assert.equal(P.linkConsulta('https://x/bolao/index.html', 'sala2', 'ABC234'), 'https://x/bolao/index.html?b=sala2&c=ABC234');
  assert.equal(P.linkConsulta('https://x/index.html?foo=1', 'principal', 'ABC234'), 'https://x/index.html?foo=1&c=ABC234');
});

test('mensagemCodigo: texto puro com nome, código e link', () => {
  const msg = P.mensagemCodigo('Maria *Lima*\n', 'ABC234', 'https://x/?c=ABC234', 'Bolão da Família');
  assert.match(msg, /Maria\s+Lima/);
  assert.match(msg, /ABC234/);
  assert.match(msg, /https:\/\/x\/\?c=ABC234/);
  assert.equal(msg.includes('*'), false);
  assert.equal(msg.split('\n').length, 2);
});

test('codigosDeParticipantes: ordena, valida e monta links', () => {
  const lista = P.codigosDeParticipantes({
    p1: participante('Zeca', { codigo: 'ZZZ222' }),
    p2: participante('Ana', { codigo: 'ANA234' }),
    p3: participante('Sem Código'),
    p4: participante('Inválido', { codigo: 'abc' }),
  }, 'https://x/', 'principal');
  assert.deepEqual(Array.from(lista, x => x.nome), ['Ana', 'Inválido', 'Sem Código', 'Zeca']);
  assert.equal(lista.find(x => x.nome === 'Ana').id, 'p2');
  assert.equal(lista.find(x => x.nome === 'Ana').link, 'https://x/?c=ANA234');
  assert.equal(lista.find(x => x.nome === 'Inválido').codigo, '');
  assert.equal(lista.find(x => x.nome === 'Sem Código').codigo, '');
  assert.equal(lista.find(x => x.nome === 'Zeca').link, 'https://x/?c=ZZZ222');
});

test('calcularRateio: divide em centavos e fecha a conta', () => {
  const grupos = { 6: [
    { pid: 'a', nome: 'Ana', jogo: 1, quitado: true },
    { pid: 'b', nome: 'Bia', jogo: 1, quitado: true },
  ] };
  const r = P.calcularRateio({ grupos, premios: { 6: 100.01 }, incluirPendentes: false });
  const f = r.faixas[0];
  assert.equal(f.porJogoCents, 5000);
  assert.equal(f.arredCents, 1);
  assert.equal(r.distribuidoCents + r.arredCents + r.semGanhadorCents, r.premioTotalCents);
  assert.equal(r.pessoas.length, 2);
});

test('calcularRateio: pendentes e faixa sem ganhador', () => {
  const grupos = { 6: [
    { pid: 'a', nome: 'Ana', jogo: 1, quitado: true },
    { pid: 'b', nome: 'Bia', jogo: 1, quitado: false },
  ], 5: [] };
  const sem = P.calcularRateio({ grupos, premios: { 6: 100, 5: 50 }, incluirPendentes: false });
  assert.equal(sem.faixas.find(f => f.nivel === 6).ganhadores.length, 1);
  assert.equal(sem.faixas.find(f => f.nivel === 5).semGanhadorCents, 5000);
  const com = P.calcularRateio({ grupos, premios: { 6: 100, 5: 50 }, incluirPendentes: true });
  assert.equal(com.faixas.find(f => f.nivel === 6).ganhadores.length, 2);
  assert.equal(com.faixas.find(f => f.nivel === 6).porJogoCents, 5000);
});

test('extrairValores: lê reais do extrato e ignora zero', () => {
  const v = P.extrairValores('Pix recebido — R$ 40,07\nR$ 1.234,56\nR$ 0,00\nsem valor');
  assert.deepEqual(Array.from(v, x => x.cents), [4007, 123456]);
});

test('agruparLotes: soma cotas + centavos e ignora quitados', () => {
  const lotes = P.agruparLotes({
    p1: participante('A', { lote: 'L1', loteCent: 7 }),
    p2: participante('B', { lote: 'L1', loteCent: 7 }),
    p3: participante('C', { lote: 'L1', pago: 20 }),
  }, 2000);
  assert.equal(lotes.length, 1);
  assert.equal(lotes[0].cents, 4007);
  assert.deepEqual(Array.from(lotes[0].nomes), ['A', 'B']);
});

test('conciliarLotes: casa valor único e marca ambíguo', () => {
  const lotes = [
    { id: 'a', cents: 4072, nomes: ['A'] },
    { id: 'b', cents: 4072, nomes: ['B'] },
    { id: 'c', cents: 2000, nomes: ['C'] },
  ];
  const r = P.conciliarLotes(lotes, [{ cents: 4072, linha: 'x' }, { cents: 2000, linha: 'y' }]);
  assert.equal(r.casados.length, 1);
  assert.equal(r.casados[0].lote.id, 'c');
  assert.equal(r.ambiguos.length, 1);
  assert.equal(r.sem.length, 0);
});
