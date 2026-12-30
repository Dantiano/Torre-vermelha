/**
 * Metadados puros dos andares modulares (Etapa C).
 * Sem dependências de DOM ou Three.js para permitir testes unitários rápidos.
 */

export type TemaSala = 'b1' | 'datacenter' | 'arsenal' | 'escritorios';

export interface ConfigTemaSala {
  id: TemaSala;
  nome: string;
  placaSubtitulo: string;
  corPlacaBorda: string;
  corPlacaTexto: string;
  corFundoPlaca: string;
  corFog: number;
  corLuzes: readonly [number, number, number, number];
  corEmissivo: number;
  corEmissivoBase: number;
  corEmissivoSecundario: number;
  corParedeBase: string;
  corParedePainel: string;
  corFaixaAlerta: string;
}

export const TEMAS_SALA: readonly TemaSala[] = ['b1', 'datacenter', 'arsenal', 'escritorios'];

export const CONFIG_TEMAS_SALA: Record<TemaSala, ConfigTemaSala> = {
  b1: {
    id: 'b1',
    nome: 'Setor B1',
    placaSubtitulo: 'SETOR B1',
    corPlacaBorda: '#ff3629',
    corPlacaTexto: '#ff4335',
    corFundoPlaca: '#1d0e10',
    corFog: 0x110c11,
    corLuzes: [0xff1a10, 0xff1c12, 0xff1c12, 0xd11d14],
    corEmissivo: 0xe6120a,
    corEmissivoBase: 0x5c0806,
    corEmissivoSecundario: 0xe0160c,
    corParedeBase: '#25272d',
    corParedePainel: '#2e3038',
    corFaixaAlerta: '#b9261f',
  },
  datacenter: {
    id: 'datacenter',
    nome: 'Data Center',
    placaSubtitulo: 'DATA CENTER',
    corPlacaBorda: '#1ea7ff',
    corPlacaTexto: '#5bc8ff',
    corFundoPlaca: '#0a1420',
    corFog: 0x091019,
    corLuzes: [0x1ea7ff, 0x1486e6, 0x1486e6, 0x105fb3],
    corEmissivo: 0x1a9dff,
    corEmissivoBase: 0x072b4a,
    corEmissivoSecundario: 0x1884e0,
    corParedeBase: '#1b222c',
    corParedePainel: '#222b38',
    corFaixaAlerta: '#1f7ec2',
  },
  arsenal: {
    id: 'arsenal',
    nome: 'Arsenal',
    placaSubtitulo: 'ARSENAL',
    corPlacaBorda: '#ff8a1f',
    corPlacaTexto: '#ffae52',
    corFundoPlaca: '#1f1308',
    corFog: 0x140d09,
    corLuzes: [0xff7b1a, 0xf26410, 0xf26410, 0xc94a0c],
    corEmissivo: 0xf26f10,
    corEmissivoBase: 0x592607,
    corEmissivoSecundario: 0xe05b10,
    corParedeBase: '#27231f',
    corParedePainel: '#332e29',
    corFaixaAlerta: '#c76918',
  },
  escritorios: {
    id: 'escritorios',
    nome: 'Escritórios',
    placaSubtitulo: 'ESCRITÓRIOS',
    corPlacaBorda: '#ff3629',
    corPlacaTexto: '#e8eef5',
    corFundoPlaca: '#141a22',
    corFog: 0x101319,
    corLuzes: [0xff2a20, 0xd8e2ee, 0xd8e2ee, 0xb8c5d4],
    corEmissivo: 0xd9e4f2,
    corEmissivoBase: 0x2f3844,
    corEmissivoSecundario: 0xe0281e,
    corParedeBase: '#262b33',
    corParedePainel: '#303742',
    corFaixaAlerta: '#9b2b25',
  },
};

export function obterConfigTemaSala(tema?: string | null): ConfigTemaSala {
  if (tema === 'datacenter' || tema === 'arsenal' || tema === 'escritorios' || tema === 'b1') {
    return CONFIG_TEMAS_SALA[tema];
  }
  return CONFIG_TEMAS_SALA.b1;
}
