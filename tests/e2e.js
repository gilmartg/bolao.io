import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';

test('cadastro antigo ganha código e admin copia a mensagem', async ({ page, context }) => {
  mkdirSync('out', { recursive: true });
  const erros = [];
  page.on('console', (msg) => { if (msg.type() === 'error') erros.push(msg.text()); });
  page.on('dialog', (d) => d.accept());

  await page.goto('/index.html?demo=reset');
  await expect(page.locator('#versaoApp')).toHaveText('1.5.0');

  // Simula um cadastro antigo: remove o código do João e a consulta dele.
  await page.evaluate(() => {
    const KEY = 'bolao_demo_db_v1';
    const t = JSON.parse(localStorage.getItem(KEY) || '{}');
    delete t.bolao.participantes.pJoao.codigo;
    delete t.bolao.consulta.JOA234;
    localStorage.setItem(KEY, JSON.stringify(t));
  });
  await page.goto('/index.html?demo=1');
  await expect(page.locator('#versaoApp')).toHaveText('1.5.0');

  await page.locator('#publicFooter').getByText('Área do Administrador').click();
  await page.fill('#adminEmail', 'demo@teste.com');
  await page.fill('#adminSenha', 'x');
  await page.click('#adminLogin button[type="submit"]');
  await expect(page.locator('#adminArea')).toBeVisible();
  await expect(page.locator('#kPart')).toHaveText('4');

  await page.click('.tabbar button[data-tab="fin"]');
  await page.getByRole('button', { name: 'Sincronizar consulta' }).click();
  await expect(page.locator('#codigosAdmin')).toContainText('4 de 4 cadastro(s) com código');

  const joao = page.locator('#codigosAdmin .item', { hasText: 'João Lima' });
  await expect(joao).toBeVisible();
  const badge = joao.locator('.badge');
  await expect(badge).toHaveText(/^[A-Z0-9]{6}$/);
  const codigo = (await badge.textContent()).trim();
  expect(codigo).not.toBe('JOA234');

  const wa = await joao.locator('a[href^="https://wa.me/"]').getAttribute('href');
  expect(wa).toBeTruthy();
  const texto = decodeURIComponent(wa);
  expect(texto).toContain(codigo);
  expect(texto).toContain('João Lima');

  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await joao.getByRole('button', { name: 'Copiar mensagem' }).click();
  const copiado = await page.evaluate(() => navigator.clipboard.readText());
  expect(copiado).toContain(codigo);
  expect(copiado).toContain('João Lima');

  await expect(page.locator('#cardConsulta')).toContainText('Ainda não tem seu código? Peça ao organizador do bolão.');

  await page.screenshot({ path: 'out/codigos-legado.png', fullPage: true });

  // O código gerado precisa funcionar no link que o admin envia (?c=CODIGO).
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.locator('#adminArea')).toBeHidden();
  await page.goto(`/index.html?demo=1&c=${codigo}`);
  await expect(page.locator('#consSaida')).toContainText('João Lima');
  await expect(page.locator('#consSaida')).toContainText('Jogo 1');
  await expect(page.locator('#consSaida')).toBeVisible();
  await page.screenshot({ path: 'out/consulta-legado.png', fullPage: true });

  expect(erros).toEqual([]);
});
