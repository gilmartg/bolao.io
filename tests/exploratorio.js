// Testes exploratórios no modo demo (?demo=1). Não tocam no Firebase real.
// Cobrem volume, dados legados sujos, XSS, CSV, consulta pública e multi-bolão.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';

const KEY = 'bolao_demo_db_v1';
const VERSAO = '1.5.2';
const EXTRAS = Number(process.env.STRESS_N || 196);

async function resetar(page) {
  await page.goto('/index.html?demo=reset');
  await expect(page.locator('#versaoApp')).toHaveText(VERSAO);
}

async function entrarAdmin(page) {
  await page.locator('#publicFooter').getByText('Área do Administrador').click();
  await expect(page.locator('#adminLogin')).toBeVisible();
  await page.fill('#adminEmail', 'demo@teste.com');
  await page.fill('#adminSenha', 'x');
  await page.click('#adminLogin button[type="submit"]');
  await expect(page.locator('#adminArea')).toBeVisible();
}

async function irParaCaixa(page) {
  await page.click('.tabbar button[data-tab="fin"]');
  await expect(page.getByRole('button', { name: /Sincronizar consulta/ })).toBeVisible();
}

async function abrirConsulta(page) {
  await page.evaluate(() => {
    const card = document.getElementById('cardConsulta');
    if (card && !card.open) card.open = true;
  });
}

async function banco(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
}

async function cadastrarCompleto(page, nome) {
  await page.fill('#pubNome', nome);
  await page.getByRole('button', { name: 'Cadastrar Jogos', exact: true }).click();
  await expect(page.locator('#areaJogos')).toBeVisible();
  await page.getByRole('button', { name: /Completar todos os jogos/ }).click();
  await page.getByRole('button', { name: 'Confirmar Jogos', exact: true }).click();
  await expect(page.locator('#areaRevisao')).toBeVisible();
}

test('exploratório: lote grande de cadastros legados, códigos únicos e consultáveis', async ({ page }) => {
  test.setTimeout(180_000);
  test.skip(EXTRAS < 24, 'precisa de ao menos 24 cadastros extras para a busca');
  const total = EXTRAS + 4;
  const mensagens = [];
  page.on('dialog', async (d) => { mensagens.push(d.message()); await d.accept(); });

  await resetar(page);
  const extras = {};
  for (let i = 0; i < EXTRAS; i++) {
    const pago = i % 3 === 0;
    extras['e' + String(i).padStart(3, '0')] = {
      nome: i % 23 === 0 ? `Ação Pessoa ${i} especial` : `Pessoa Teste ${i}`,
      jogos: ['01 - 02 - 03 - 04 - 05 - 06'],
      pago: pago ? 20 : 0,
      status: pago ? 'pago' : 'pendente',
      data: new Date().toISOString(),
    };
  }
  await page.evaluate(([key, extras]) => {
    const t = JSON.parse(localStorage.getItem(key));
    Object.values(t.bolao.participantes).forEach((p) => { delete p.codigo; });
    Object.assign(t.bolao.participantes, extras);
    localStorage.setItem(key, JSON.stringify(t));
  }, [KEY, extras]);

  await page.goto('/index.html?demo=1');
  await entrarAdmin(page);
  await irParaCaixa(page);

  const t0 = Date.now();
  await page.getByRole('button', { name: /Sincronizar consulta/ }).click();
  await expect(page.locator('#codigosAdmin')).toContainText(`${total} de ${total} cadastro(s) com código`);
  const ms = Date.now() - t0;
  console.log(`[estresse] sincronizar ${total} cadastros: ${ms}ms`);
  expect(ms).toBeLessThan(60000);
  expect(mensagens.some((m) => m.includes(`${total} cadastro(s)`))).toBe(true);

  const t = await banco(page);
  const parts = t.bolao.participantes;
  const codigos = Object.values(parts).map((p) => String(p.codigo));
  expect(codigos).toHaveLength(total);
  for (const c of codigos) expect(c).toMatch(/^[A-Z0-9]{6}$/);
  expect(new Set(codigos).size).toBe(total);
  for (const p of Object.values(parts)) {
    const c = t.bolao.consulta[String(p.codigo)];
    expect(c, `consulta ausente para ${p.nome}`).toBeTruthy();
    expect(c.nome).toBe(p.nome);
  }

  // Busca por nome (sem acento) e por código (minúsculo).
  await page.fill('#buscaCodigos', 'acao pessoa 23 especial');
  await expect(page.locator('#listaCodigos .item')).toHaveCount(1);
  await expect(page.locator('#listaCodigos .item')).toContainText('Ação Pessoa 23 especial');
  const alvo = parts.e023.codigo;
  await page.fill('#buscaCodigos', String(alvo).toLowerCase());
  await expect(page.locator('#listaCodigos .item')).toHaveCount(1);
  await expect(page.locator('#listaCodigos .item')).toContainText('Ação Pessoa 23 especial');

  // O link enviado precisa abrir a consulta certa.
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.locator('#adminArea')).toBeHidden();
  await page.goto(`/index.html?demo=1&c=${alvo}`);
  await expect(page.locator('#consSaida')).toContainText('Ação Pessoa 23 especial');
  await expect(page.locator('#consSaida')).toContainText('Jogo 1');
});

test('exploratório: duplicados e inválidos são corrigidos; re-sincronizar é idempotente', async ({ page }) => {
  test.setTimeout(90_000);
  const mensagens = [];
  page.on('dialog', async (d) => { mensagens.push(d.message()); await d.accept(); });

  await resetar(page);
  await page.evaluate((key) => {
    const t = JSON.parse(localStorage.getItem(key));
    const base = (nome, codigo) => ({
      nome,
      codigo,
      jogos: ['01 - 02 - 03 - 04 - 05 - 06'],
      pago: 0,
      status: 'pendente',
      data: new Date().toISOString(),
    });
    Object.assign(t.bolao.participantes, {
      dA: base('Duplicada A', 'DUP234'),
      dB: base('Duplicada B', 'DUP234'),
      dC: base('Minúscula', 'abc123'),
      dD: base('Válida Única', 'UNI234'),
      dE: base('Numérica', 123456),
      dF: base('Colisão Numérica', '123456'),
    });
    localStorage.setItem(key, JSON.stringify(t));
  }, KEY);

  await page.goto('/index.html?demo=1');
  await entrarAdmin(page);
  await irParaCaixa(page);
  await page.getByRole('button', { name: /Sincronizar consulta/ }).click();
  await expect(page.locator('#codigosAdmin')).toContainText('10 de 10 cadastro(s) com código');
  expect(mensagens.some((m) => m.includes('3 código(s) novo(s)'))).toBe(true);

  let t = await banco(page);
  const parts = t.bolao.participantes;
  const codigo = (id) => String(parts[id].codigo);
  expect(codigo('dA')).toBe('DUP234');
  expect(codigo('dD')).toBe('UNI234');
  expect(codigo('dE')).toBe('123456');
  expect(codigo('dB')).not.toBe('DUP234');
  expect(codigo('dC')).not.toBe('abc123');
  expect(codigo('dF')).not.toBe('123456');
  const todos = Object.values(parts).map((p) => String(p.codigo));
  expect(new Set(todos).size).toBe(10);
  for (const p of Object.values(parts)) {
    expect(t.bolao.consulta[String(p.codigo)].nome).toBe(p.nome);
  }

  const antes = JSON.stringify(Object.fromEntries(Object.entries(parts).map(([id, p]) => [id, String(p.codigo)])));
  await page.getByRole('button', { name: /Sincronizar consulta/ }).click();
  await expect(page.locator('#codigosAdmin')).toContainText('10 de 10 cadastro(s) com código');
  expect(mensagens.some((m) => m.includes('10 cadastro(s), 0 código(s) novo(s)'))).toBe(true);
  t = await banco(page);
  const depois = JSON.stringify(Object.fromEntries(Object.entries(t.bolao.participantes).map(([id, p]) => [id, String(p.codigo)])));
  expect(depois).toBe(antes);
});

test('exploratório: XSS no nome não executa e CSV neutraliza fórmulas', async ({ page }) => {
  test.setTimeout(90_000);
  const hostil = '<img src=x onerror="window.__xss=1">';
  await resetar(page);
  await page.evaluate(([key, hostil]) => {
    const t = JSON.parse(localStorage.getItem(key));
    const p = (nome, codigo) => ({ nome, codigo, jogos: ['01 - 02 - 03 - 04 - 05 - 06'], pago: 0, status: 'pendente', data: new Date().toISOString() });
    Object.assign(t.bolao.participantes, {
      x1: p(hostil, 'XSS234'),
      x2: p('=1+1', 'FRM234'),
      x3: p('+SOMA(A1)', 'FRM235'),
      x4: p('-2+3', 'FRM236'),
      x5: p('@cmd', 'FRM237'),
      x6: p('João "Aspas" & Cia', 'JOA235'),
    });
    t.bolao.consulta.XSS234 = { nome: hostil, jogos: ['01 - 02 - 03 - 04 - 05 - 06'], pago: 0, status: 'pendente', data: new Date().toISOString() };
    localStorage.setItem(key, JSON.stringify(t));
  }, [KEY, hostil]);

  await page.goto('/index.html?demo=1');
  await entrarAdmin(page);
  await irParaCaixa(page);
  await page.getByRole('button', { name: /Códigos para enviar/ }).click();
  await expect(page.locator('#codigosAdmin')).toContainText('10 de 10 cadastro(s) com código');
  await expect(page.locator('#listaCodigos')).toContainText(hostil);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Baixar Planilha/ }).click(),
  ]);
  const arquivo = await download.path();
  const csv = fs.readFileSync(arquivo, 'utf8');
  expect(csv).toContain('Nome;Código;');
  expect(csv).toContain('"XSS234"');
  expect(csv).toContain('"\'=1+1"');
  expect(csv).toContain('"\'+SOMA(A1)"');
  expect(csv).toContain('"João ""Aspas"" & Cia"');

  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.locator('#adminArea')).toBeHidden();
  await page.goto('/index.html?demo=1&c=XSS234');
  await expect(page.locator('#consSaida')).toContainText(hostil);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

test('exploratório: consulta recolhida, sem compartilhar e com pedido no grupo', async ({ page }) => {
  await resetar(page);
  await page.goto('/index.html?demo=1');
  const card = page.locator('#cardConsulta');
  await expect(card).toBeVisible();
  await expect(card).toHaveJSProperty('open', false);
  await expect(page.getByRole('button', { name: /Compartilhar este bolão/ })).toHaveCount(0);
  await expect(page.locator('#consCodigo')).toBeHidden();
  await page.screenshot({ path: 'out/consulta-recolhida.png', fullPage: true });

  await page.locator('#cardConsulta summary').click();
  await expect(card).toHaveJSProperty('open', true);
  await expect(page.locator('#consCodigo')).toBeVisible();
  const link = page.locator('#linkPedirCodigo');
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', /^https:\/\//);
  await expect(page.locator('#pedirCodigoTexto')).toBeHidden();
  await page.screenshot({ path: 'out/consulta-aberta.png', fullPage: true });

  await page.goto('/index.html?demo=1&c=ANA234');
  await expect(card).toHaveJSProperty('open', true);
  await expect(page.locator('#consSaida')).toContainText('Ana Souza');
});

test('exploratório: consulta inválida, inexistente e minúscula', async ({ page }) => {
  await resetar(page);
  await page.goto('/index.html?demo=1');
  await abrirConsulta(page);
  const consultar = page.getByRole('button', { name: 'Consultar', exact: true });

  await page.fill('#consCodigo', 'abc');
  await consultar.click();
  await expect(page.locator('#consSaida')).toContainText('Código inválido');

  await page.fill('#consCodigo', 'ZZZZZZ');
  await consultar.click();
  await expect(page.locator('#consSaida')).toContainText('Código não encontrado');

  await page.fill('#consCodigo', 'ana234');
  await consultar.click();
  await expect(page.locator('#consSaida')).toContainText('Ana Souza');
  await expect(page.locator('#consSaida')).toContainText('Pagamento confirmado');
});

test('exploratório: logout limpa sessões de lote e progresso', async ({ page }) => {
  await resetar(page);
  await page.goto('/index.html?demo=1');
  await page.evaluate(() => {
    sessionStorage.setItem('bolao_lote_principal', '["x"]');
    sessionStorage.setItem('bolao_loteinfo_principal', '{"id":"X"}');
    sessionStorage.setItem('bolao_lote_sala2', '[]');
    sessionStorage.setItem('bolao_loteinfo_sala2', '{"id":"Y"}');
    sessionStorage.setItem('bolao_progresso', '{}');
    sessionStorage.setItem('bolao_progresso_sala2', '{}');
    sessionStorage.setItem('outra', 'fica');
  });
  await entrarAdmin(page);
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.locator('#adminArea')).toBeHidden();
  const restos = await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('bolao_lote') || k.startsWith('bolao_progresso')));
  expect(restos).toEqual([]);
  expect(await page.evaluate(() => sessionStorage.getItem('outra'))).toBe('fica');
});

test('exploratório: re-sincronizar publica o pagamento atualizado', async ({ page }) => {
  test.setTimeout(90_000);
  page.on('dialog', (d) => d.accept());
  await resetar(page);
  await page.evaluate((key) => {
    const t = JSON.parse(localStorage.getItem(key));
    t.bolao.participantes.pMaria.pago = 20;
    t.bolao.participantes.pMaria.status = 'pago';
    localStorage.setItem(key, JSON.stringify(t));
  }, KEY);

  await page.goto('/index.html?demo=1');
  await entrarAdmin(page);
  await irParaCaixa(page);
  await page.getByRole('button', { name: /Sincronizar consulta/ }).click();
  await expect(page.locator('#codigosAdmin')).toContainText('4 de 4 cadastro(s) com código');

  const t = await banco(page);
  expect(t.bolao.consulta.MAR234.status).toBe('pago');
  expect(t.bolao.consulta.MAR234.pago).toBe(20);

  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.locator('#adminArea')).toBeHidden();
  await page.goto('/index.html?demo=1&c=MAR234');
  await expect(page.locator('#consSaida')).toContainText('Maria Lima');
  await expect(page.locator('#consSaida')).toContainText('Pagamento confirmado');
});

test('exploratório: sincronizações concorrentes não deixam códigos órfãos', async ({ page }) => {
  test.setTimeout(90_000);
  page.on('dialog', (d) => d.accept());
  await resetar(page);
  await page.evaluate((key) => {
    const t = JSON.parse(localStorage.getItem(key));
    t.bolao.consulta = {};
    Object.values(t.bolao.participantes).forEach((p) => { delete p.codigo; });
    for (let i = 0; i < 20; i++) {
      t.bolao.participantes['c' + i] = {
        nome: `Concorrente ${i}`,
        jogos: ['01 - 02 - 03 - 04 - 05 - 06'],
        pago: 0,
        status: 'pendente',
        data: new Date().toISOString(),
      };
    }
    localStorage.setItem(key, JSON.stringify(t));
  }, KEY);

  await page.goto('/index.html?demo=1');
  await entrarAdmin(page);
  await irParaCaixa(page);
  await page.evaluate(() => {
    window.confirm = () => true;
    window.alert = () => {};
    return Promise.all([APP.admin.sincronizarConsulta(), APP.admin.sincronizarConsulta()]);
  });

  const t = await banco(page);
  const codes = Object.values(t.bolao.participantes).map((p) => String(p.codigo));
  expect(codes).toHaveLength(24);
  expect(new Set(codes).size).toBe(24);
  expect(Object.keys(t.bolao.consulta).sort()).toEqual([...new Set(codes)].sort());
});

test('exploratório: revisão prioriza PIX com total e deixa cadastrar outra pessoa em segundo', async ({ page }) => {
  test.setTimeout(90_000);
  await resetar(page);
  await page.goto('/index.html?demo=1');
  await cadastrarCompleto(page, 'Pessoa Um');

  const pix = page.locator('#btnGerarPix');
  const outra = page.locator('#btnCadastrarOutra');
  await expect(pix).toHaveText(/Confirmar e gerar PIX\s+1 pessoa · R\$ 20,00/);
  await expect(outra).toHaveText(/Cadastrar outra pessoa/);
  const bPix = await pix.boundingBox();
  const bOutra = await outra.boundingBox();
  expect(bPix.y).toBeLessThan(bOutra.y);
  await page.screenshot({ path: 'out/revisao-pix.png', fullPage: true });

  await outra.click();
  await expect(page.locator('#areaInicial')).toBeVisible();
  await expect(page.locator('#barraLote')).toContainText('1 pessoa');
  await expect(page.locator('#barraLote')).toContainText('R$ 20,00');

  await cadastrarCompleto(page, 'Pessoa Dois');
  await expect(page.locator('#btnGerarPix')).toHaveText(/Confirmar cadastro\s+2 pessoas · R\$ 40,00/);

  await page.locator('#btnGerarPix').click();
  await expect(page.locator('#pixArea')).toBeVisible();
  await expect(page.locator('#pixSem')).toBeVisible();
  await expect(page.locator('#pixPagar')).toBeHidden();
  await expect(page.locator('#mensagemSucesso')).toContainText('2');
});

test('exploratório: PIX configurado mostra total e centavos no botão principal', async ({ page }) => {
  test.setTimeout(90_000);
  await resetar(page);
  await page.evaluate((key) => {
    const t = JSON.parse(localStorage.getItem(key));
    t.bolao.config = {
      nome: 'Bolão Teste', sub: 'Teste', valorCota: 20, jogos: 3, dezenas: 6, max: 60,
      grupo: '', pixChave: 'teste@exemplo.com', pixNome: 'BOLAO TESTE', pixCidade: 'SAO PAULO', centavos: true,
    };
    localStorage.setItem(key, JSON.stringify(t));
  }, KEY);
  await page.goto('/index.html?demo=1');
  await cadastrarCompleto(page, 'Pessoa Pix');

  const pix = page.locator('#btnGerarPix');
  await expect(pix).toHaveText(/Confirmar e gerar PIX\s+1 pessoa · R\$ 20,00 \+ centavos/);
  await pix.click();
  await expect(page.locator('#pixPagar')).toBeVisible();
  await expect(page.locator('#pixQr svg')).toHaveCount(1);
  await expect(page.locator('#pixValorTotal')).toHaveText(/Total: R\$ 20,\d{2} \(inclui R\$ 0,\d{2} para identificar seu pagamento\)/);
});

test('exploratório: multi-bolão grava no nó certo e o link leva ?b=', async ({ page }) => {
  test.setTimeout(90_000);
  const mensagens = [];
  page.on('dialog', async (d) => { mensagens.push(d.message()); await d.accept(); });

  await resetar(page);
  await page.evaluate((key) => {
    const t = JSON.parse(localStorage.getItem(key));
    t.boloes = {
      sala2: {
        config: {
          nome: 'Bolão Sala 2', sub: 'Teste', valorCota: 20, jogos: 1, dezenas: 6, max: 60,
          descricao: '', grupo: '', pixChave: '', pixNome: '', pixCidade: '', centavos: false,
        },
        participantes: {
          q1: { nome: 'Pessoa Sala 2', jogos: ['01 - 02 - 03 - 04 - 05 - 06'], pago: 0, status: 'pendente', data: new Date().toISOString() },
        },
        consulta: {},
        caixa: {},
        custoJogos: 0,
      },
    };
    localStorage.setItem(key, JSON.stringify(t));
  }, KEY);

  await page.goto('/index.html?demo=1&b=sala2');
  await entrarAdmin(page);
  await irParaCaixa(page);
  await page.getByRole('button', { name: /Sincronizar consulta/ }).click();
  await expect(page.locator('#codigosAdmin')).toContainText('1 de 1 cadastro(s) com código');

  const t = await banco(page);
  const p = t.boloes.sala2.participantes.q1;
  expect(p.codigo).toMatch(/^[A-Z0-9]{6}$/);
  expect(t.boloes.sala2.consulta[p.codigo].nome).toBe('Pessoa Sala 2');
  expect(t.bolao.participantes.pAna.codigo).toBe('ANA234');

  const href = await page.locator('#listaCodigos a[href^="https://wa.me/"]').getAttribute('href');
  const texto = decodeURIComponent(href);
  expect(texto).toContain(`?b=sala2&c=${p.codigo}`);

  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.locator('#adminArea')).toBeHidden();
  await page.goto(`/index.html?demo=1&b=sala2&c=${p.codigo}`);
  await expect(page.locator('#consSaida')).toContainText('Pessoa Sala 2');
  expect(mensagens.some((m) => m.includes('1 cadastro(s)'))).toBe(true);
});
