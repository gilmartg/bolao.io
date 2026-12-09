// Testes de estresse e propriedades das funções puras (sem navegador e sem Firebase).
// Determinísticos: o gerador pseudoaleatório usa semente fixa para reproduzir falhas.
import test from 'node:test';
import assert from 'node:assert/strict';
import P from './pure.mjs';

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function embaralhar(lista, rnd) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function brlDeCents(cents) {
  const reais = Math.floor(cents / 100);
  const resto = String(cents % 100).padStart(2, '0');
  return reais.toLocaleString('pt-BR') + ',' + resto;
}

test('estresse: 5.000 códigos com formato e entropia básica', () => {
  const vistos = new Set();
  for (let i = 0; i < 5000; i++) {
    const c = P.gerarCodigo(6);
    assert.match(c, /^[A-HJ-NP-Z2-9]{6}$/);
    vistos.add(c);
  }
  assert.ok(vistos.size > 4990, `colisões inesperadas: ${5000 - vistos.size}`);
});

test('estresse: 10.000 cadastros na lista de códigos', () => {
  const participantes = {};
  for (let i = 0; i < 10000; i++) {
    let codigo = 'C' + String(i).padStart(5, '0');
    if (i % 10 === 0) codigo = 'invalido';
    else if (i % 7 === 0) codigo = 'DUP234';
    participantes['p' + i] = {
      nome: i % 3 === 0 ? `Pessoa Áção ${i}` : `Pessoa ${i}`,
      codigo,
      jogos: ['01 - 02 - 03 - 04 - 05 - 06'],
      pago: 0,
    };
  }
  const t0 = performance.now();
  const lista = P.codigosDeParticipantes(participantes, 'https://x/bolao/index.html', 'sala2');
  const ms = performance.now() - t0;
  assert.equal(lista.length, 10000);
  assert.ok(ms < 2000, `lista demorou ${ms.toFixed(0)}ms`);
  for (let i = 1; i < lista.length; i++) {
    assert.ok(lista[i - 1].nome.localeCompare(lista[i].nome, 'pt-BR') <= 0, 'ordem quebrada');
  }
  assert.ok(lista.some(x => x.codigo === '' && x.link === ''));
  assert.ok(lista.some(x => x.codigo === 'DUP234' && x.link.includes('?b=sala2&c=DUP234')));
});

test('estresse: 300 rateios aleatórios preservam cada centavo', () => {
  const rnd = rng(20261209);
  for (let it = 0; it < 300; it++) {
    const grupos = {};
    for (const nivel of [4, 5, 6]) {
      const qtd = Math.floor(rnd() * 60);
      grupos[nivel] = Array.from({ length: qtd }, (_, j) => ({
        pid: 'p' + Math.floor(rnd() * 40),
        nome: 'Pessoa ' + j,
        jogo: 1 + Math.floor(rnd() * 3),
        quitado: rnd() > 0.25,
      }));
    }
    const premios = {
      4: Math.floor(rnd() * 5000000) / 100,
      5: Math.floor(rnd() * 5000000) / 100,
      6: Math.floor(rnd() * 5000000) / 100,
    };
    const incluirPendentes = rnd() > 0.5;
    const r = P.calcularRateio({ grupos, premios, incluirPendentes });
    assert.equal(r.distribuidoCents + r.arredCents + r.semGanhadorCents, r.premioTotalCents, `iteração ${it}`);
    for (const f of r.faixas) {
      assert.equal(f.porJogoCents * f.ganhadores.length + f.arredCents + f.semGanhadorCents, f.premioCents, `faixa ${f.nivel} da iteração ${it}`);
      assert.ok(f.porJogoCents >= 0);
      if (f.ganhadores.length) assert.ok(f.arredCents >= 0 && f.arredCents < f.ganhadores.length);
    }
    for (const p of r.pessoas) {
      assert.equal(p.totalCents, p.jogos.reduce((s, j) => s + j.cents, 0), `pessoa ${p.pid}`);
      assert.ok(p.totalCents >= 0);
    }
  }
});

test('estresse: prêmio grande dividido entre 10.000 ganhadores', () => {
  const ganhadores = Array.from({ length: 10000 }, (_, i) => ({ pid: 'p' + i, nome: 'Pessoa ' + i, jogo: 1, quitado: true }));
  const r = P.calcularRateio({ grupos: { 6: ganhadores }, premios: { 6: 1234567.89 }, incluirPendentes: false });
  const f = r.faixas[0];
  assert.equal(f.porJogoCents * 10000 + f.arredCents, 123456789);
  assert.equal(r.distribuidoCents + r.arredCents + r.semGanhadorCents, r.premioTotalCents);
  assert.equal(r.pessoas.length, 10000);
});

test('estresse: 1.000 valores em reais extraídos do extrato', () => {
  const rnd = rng(777);
  for (let i = 0; i < 1000; i++) {
    const cents = Math.floor(rnd() * 100000000);
    const linha = `Pix recebido - R$ ${brlDeCents(cents)} em 09/12`;
    const v = P.extrairValores(linha);
    assert.equal(v.length, 1, `linha: ${linha}`);
    assert.equal(v[0].cents, cents, `linha: ${linha}`);
  }
});

test('estresse: 5.000 cadastros em 500 lotes', () => {
  const cota = 2000;
  const centavos = [0, 7, 99, 150, -3, '8', 'x', NaN];
  const participantes = {};
  const esperado = {};
  for (let i = 0; i < 5000; i++) {
    const lote = 'L' + (i % 500);
    const pago = i % 3 === 0 ? 20 : 0;
    const loteCent = centavos[(i % 500) % centavos.length];
    participantes['p' + i] = { nome: `Pessoa ${i}`, lote, loteCent, pago, data: '2026-12-09T00:00:00.000Z' };
    if (pago) continue;
    const e = esperado[lote] = esperado[lote] || { n: 0, cent: Math.max(0, Math.min(99, parseInt(loteCent, 10) || 0)) };
    e.n++;
  }
  const lotes = P.agruparLotes(participantes, cota);
  assert.equal(lotes.length, 500);
  let totalPids = 0;
  for (const l of lotes) {
    const e = esperado[l.id];
    assert.equal(l.pids.length, e.n, `lote ${l.id}`);
    assert.equal(l.cents, e.n * cota + e.cent, `lote ${l.id}`);
    assert.equal(l.nomes.length, e.n);
    totalPids += l.pids.length;
  }
  assert.equal(totalPids, Object.keys(esperado).reduce((s, k) => s + esperado[k].n, 0));
});

test('estresse: 1.000 lotes conciliados contra 1.200 valores', () => {
  const rnd = rng(4242);
  const lotes = [];
  for (let i = 0; i < 990; i++) {
    lotes.push({ id: 'u' + i, cents: 2000 + i * 137, nomes: ['Pessoa ' + i] });
  }
  for (let i = 0; i < 10; i++) {
    lotes.push({ id: 'd' + i, cents: 777000, nomes: ['Duplicado ' + i] });
  }
  const valores = embaralhar([
    ...lotes.filter(l => l.cents !== 777000).map(l => ({ cents: l.cents, linha: l.id })),
    { cents: 777000, linha: 'dup' },
    ...Array.from({ length: 209 }, (_, i) => ({ cents: 900000 + i, linha: 'extra' + i })),
  ], rnd);
  const r = P.conciliarLotes(lotes, valores);
  assert.equal(r.casados.length + r.ambiguos.length + r.sem.length, valores.length);
  const usados = new Set();
  for (const c of r.casados) {
    assert.equal(c.lote.cents, c.valor.cents);
    assert.equal(usados.has(c.lote.id), false, 'lote casado duas vezes');
    usados.add(c.lote.id);
  }
  for (const a of r.ambiguos) {
    assert.ok(a.lotes.length > 1);
    assert.equal(new Set(a.lotes.map(l => l.id)).size, a.lotes.length);
  }
  assert.equal(r.casados.length, 990);
  assert.equal(r.ambiguos.length, 1);
  assert.equal(r.ambiguos[0].lotes.length, 10);
  assert.equal(r.sem.length, 209);
});

test('bordas: link e mensagem não quebram com caracteres hostis', () => {
  assert.equal(
    P.linkConsulta('https://x/bolao/index.html?utm=1#frag', 'sala 2&3', 'ABC234'),
    'https://x/bolao/index.html?utm=1&b=sala%202%263&c=ABC234'
  );
  const msg = P.mensagemCodigo('  Maria\r\n*Lima*  ', 'ABC234', 'https://x/?c=ABC234', 'Bolão\nFamília');
  assert.equal(msg.split('\n').length, 2);
  assert.equal(msg.includes('*'), false);
  assert.ok(msg.includes('ABC234'));
  assert.ok(msg.includes('https://x/?c=ABC234'));
});
