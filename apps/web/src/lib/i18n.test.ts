// Pruebas del traductor. Usan catálogos chicos escritos aquí, no los de src/idiomas.
import { describe, expect, it } from 'vitest';
import { CADENA, IDIOMAS, crearTraductor, idiomaValido, pseudo, traduceArmado, type Catalogo } from './i18n-nucleo';

const en: Catalogo = {
  'Guardar cambios': 'Save changes',
  'Faltan {n} piezas': '{n} pieces missing',
  Abierto: 'Opened',
  'Abierto||estado del recibo': 'Open',
  'Hay {n} pedido|Hay {n} pedidos': { one: 'There is {n} order', other: 'There are {n} orders' },
};

describe('traductor', () => {
  it('traduce, pone variables y si falta la traducción deja el español', () => {
    const { t } = crearTraductor('en', [en]);
    expect(t('Guardar cambios')).toBe('Save changes');
    expect(t('Faltan {n} piezas', { n: 3 })).toBe('3 pieces missing');
    expect(t('Texto nuevo de {quien}', { quien: 'Ana' })).toBe('Texto nuevo de Ana');
    expect(t('toString')).toBe('toString'); // no confunde claves con métodos de Object
  });

  it('distingue el mismo texto con otro sentido; sin ese contexto en el catálogo sale en español', () => {
    const { t } = crearTraductor('en', [en]);
    expect(t('Abierto')).toBe('Opened');
    expect(t('Abierto', undefined, 'estado del recibo')).toBe('Open');
    expect(t('Abierto', undefined, 'otro sentido')).toBe('Abierto');
  });

  it('plurales: español sin catálogo, inglés con dos formas y japonés con una', () => {
    const pedidos = (tr: ReturnType<typeof crearTraductor>, n: number) => tr.tn(n, 'Hay {n} pedido', 'Hay {n} pedidos');
    const es = crearTraductor('es-MX', []);
    expect([0, 1, 2].map((n) => pedidos(es, n))).toEqual(['Hay 0 pedidos', 'Hay 1 pedido', 'Hay 2 pedidos']);
    const ing = crearTraductor('en', [en]);
    expect([0, 1, 2].map((n) => pedidos(ing, n))).toEqual(['There are 0 orders', 'There is 1 order', 'There are 2 orders']);
    const ja = crearTraductor('ja', [{ 'Hay {n} pedido|Hay {n} pedidos': { other: '注文が{n}件あります' } }]);
    expect([1, 5].map((n) => pedidos(ja, n))).toEqual(['注文が1件あります', '注文が5件あります']);
  });

  it('cadena regional: pt-PT usa lo suyo, luego pt-BR y al final español', () => {
    expect(CADENA['pt-PT']).toEqual(['pt-PT', 'pt-BR']);
    const { t } = crearTraductor('pt-PT', [{ Pantalla: 'Ecrã' }, { Pantalla: 'Tela', Guardar: 'Salvar' }]);
    expect([t('Pantalla'), t('Guardar'), t('Cancelar')]).toEqual(['Ecrã', 'Salvar', 'Cancelar']);
  });

  it('un valor vacío no pinta "null" y una variable desconocida se queda como está', () => {
    const { t } = crearTraductor('es-MX', []);
    expect(t('De {a} a {b}', { a: null, b: 0 })).toBe('De  a 0');
    expect(t('Usa {campo}')).toBe('Usa {campo}');
  });

  it('reconoce idiomas escritos de varias formas', () => {
    expect([idiomaValido('es'), idiomaValido('EN'), idiomaValido('pt_br'), idiomaValido('zh'), idiomaValido('fr'), idiomaValido('')])
      .toEqual(['es-MX', 'en', 'pt-BR', 'zh-CN', null, null]);
    expect(IDIOMAS.every((i) => i.codigo in CADENA)).toBe(true);
  });

  it('pseudo alarga el texto y respeta variables y marcas', () => {
    const s = pseudo('Abre <1>Ajustes</1> y toca {boton}');
    expect(s).toContain('<1>');
    expect(s).toContain('{boton}');
    expect(s.length).toBeGreaterThan('Abre <1>Ajustes</1> y toca {boton}'.length * 1.3);
  });

  it('traduce una frase que ya viene armada en español', () => {
    const { t } = crearTraductor('en', [{ 'Falta {que} en {donde}.': '{donde} is missing {que}.', 'el peso': 'the weight' }]);
    expect(traduceArmado(t, 'Falta el peso en A-01.', ['Falta {que} en {donde}.'])).toBe('A-01 is missing the weight.');
    expect(traduceArmado(t, 'Otra cosa.', ['Falta {que} en {donde}.'])).toBe('Otra cosa.');
  });
});
