/**
 * Calc Beer — regras de cálculo (funções puras, sem DOM).
 * Testes: node --test tests/
 */

/**
 * Converte texto digitado no padrão brasileiro em número.
 * Aceita "3,49", "3.49", "R$ 1.234,56", "1.000" (mil) e "1,5".
 * Retorna NaN quando não há número válido.
 */
export function parseNumber(input) {
  if (typeof input === 'number') return Number.isFinite(input) ? input : NaN;
  if (input == null) return NaN;
  let s = String(input).trim().replace(/[^\d.,-]/g, '');
  if (!s || !/\d/.test(s)) return NaN;

  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');

  if (lastComma > -1 && lastDot > -1) {
    // O último separador é o decimal; o outro é milhar.
    const dec = lastComma > lastDot ? ',' : '.';
    const thou = dec === ',' ? '.' : ',';
    s = s.split(thou).join('').replace(dec, '.');
  } else if (lastComma > -1) {
    s = s.split('.').join('').replace(/,(?=.*,)/g, '').replace(',', '.');
  } else if (lastDot > -1) {
    // "1.000" ou "12.500.000" → milhar; "1.5" ou "3.49" → decimal.
    if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.split('.').join('');
    else s = s.replace(/\.(?=.*\.)/g, '');
  }

  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

/**
 * Calcula os números de uma cerveja.
 * @param {{name?:string, volume:any, units?:any, price:any}} entry
 *   volume: ml de cada unidade; units: quantas unidades o preço cobre; price: R$ total.
 */
export function computeEntry(entry) {
  const volumeMl = parseNumber(entry.volume);
  const unitsRaw = parseNumber(entry.units ?? 1);
  const units = Number.isFinite(unitsRaw) && unitsRaw >= 1 ? Math.floor(unitsRaw) : 1;
  const price = parseNumber(entry.price);

  const missing = [];
  if (!(volumeMl > 0)) missing.push('volume');
  if (!(price > 0)) missing.push('price');
  if (missing.length) return { valid: false, missing, volumeMl, units, price };

  const liters = (volumeMl * units) / 1000;
  return {
    valid: true,
    missing,
    volumeMl,
    units,
    price,
    liters,
    pricePerLiter: price / liters,
    pricePerUnit: price / units,
  };
}

/**
 * Ordena as opções válidas do litro mais barato ao mais caro e calcula
 * quanto cada uma custa a mais que a vencedora.
 * @param {Array<{id:string,name?:string,volume:any,units?:any,price:any}>} entries
 */
export function rank(entries) {
  const valid = entries
    .map((e, i) => ({ id: e.id, label: displayName(e.name, i), ...computeEntry(e) }))
    .filter((e) => e.valid)
    .sort((a, b) => a.pricePerLiter - b.pricePerLiter);

  if (!valid.length) return [];
  const best = valid[0].pricePerLiter;

  return valid.map((e, position) => {
    // Quanto a opção mais barata custaria para o mesmo volume desta embalagem.
    const bestCostSameVolume = best * e.liters;
    const extra = e.price - bestCostSameVolume;
    const tie = Math.abs(e.pricePerLiter - best) < 0.005;
    return {
      ...e,
      position: position + 1,
      isBest: tie,
      percentMore: tie ? 0 : e.pricePerLiter / best - 1,
      extraPerLiter: tie ? 0 : e.pricePerLiter - best,
      bestCostSameVolume,
      extraSameVolume: tie ? 0 : extra,
    };
  });
}

export function displayName(name, index) {
  const n = (name ?? '').trim();
  return n || `Cerveja ${index + 1}`;
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const num = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 });

/** "R$ 9,97" (com espaço normal, para leitura e compartilhamento). */
export const formatBRL = (v) => brl.format(v).replace(/ /g, ' ');
export const formatNumber = (v) => num.format(v);
export const formatPercent = (v) => pct.format(v);

/** "4,2 L" ou "350 ml" */
export function formatVolume(liters) {
  return liters >= 1 ? `${formatNumber(liters)} L` : `${formatNumber(liters * 1000)} ml`;
}

/** Separa "R$ 12,97" em partes para o visual de etiqueta: { int: "12", cents: "97" }. */
export function priceParts(v) {
  const fixed = (Math.round(v * 100) / 100).toFixed(2);
  const [i, c] = fixed.split('.');
  return { int: Number(i).toLocaleString('pt-BR'), cents: c };
}

/** Texto para compartilhar (WhatsApp etc.). */
export function shareText(ranking) {
  if (!ranking.length) return '';
  const lines = ['🍺 Comparação no Calc Beer (preço do litro):', ''];
  ranking.forEach((r) => {
    const detail = `${r.units > 1 ? `${r.units} × ` : ''}${formatNumber(r.volumeMl)} ml por ${formatBRL(r.price)}`;
    const tag = r.isBest ? ' ✅ mais barata' : ` (+${formatPercent(r.percentMore)})`;
    lines.push(`${r.position}º ${r.label}: ${formatBRL(r.pricePerLiter)}/L${tag}`);
    lines.push(`   ${detail}`);
  });
  lines.push('', 'Compare você também: https://calcbeer.com.br');
  return lines.join('\n');
}
