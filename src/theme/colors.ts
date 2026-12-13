export interface ThemeColors {
  background: string;
  backgroundGlowPrimary: string;
  backgroundGlowSecondary: string;
  surface: string;
  surfaceElevated: string;
  surfaceTint: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  gold: string;
  goldBright: string;
  goldDeep: string;
  goldSoft: string;
  ruby: string;
  rubySoft: string;
  emerald: string;
  emeraldSoft: string;
  sapphire: string;
  sapphireSoft: string;
  amber: string;
  amberSoft: string;
  success: string;
  successSoft: string;
  heroStops: readonly [string, string, string, string];
  heroOrbGold: string;
  heroOrbRuby: string;
  heroOrbPlum: string;
  heroBorder: string;
  heroText: string;
  heroSubtext: string;
}

export const lightColors: ThemeColors = {
  background: '#FAF7F2',
  backgroundGlowPrimary: 'rgba(212, 175, 55, 0.14)',
  backgroundGlowSecondary: 'rgba(159, 18, 57, 0.08)',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFDF8',
  surfaceTint: '#F7F1E3',
  border: '#EAE1D0',
  textPrimary: '#1A1215',
  textSecondary: '#584B4E',
  textMuted: '#88797D',
  primary: '#B8860B',
  primarySoft: 'rgba(212, 175, 55, 0.15)',
  primaryText: '#1A1208',
  gold: '#D4AF37',
  goldBright: '#F7D774',
  goldDeep: '#996F11',
  goldSoft: 'rgba(212, 175, 55, 0.14)',
  ruby: '#BE123C',
  rubySoft: 'rgba(190, 18, 60, 0.11)',
  emerald: '#047857',
  emeraldSoft: 'rgba(4, 120, 87, 0.11)',
  sapphire: '#0369A1',
  sapphireSoft: 'rgba(3, 105, 161, 0.11)',
  amber: '#B45309',
  amberSoft: 'rgba(180, 83, 9, 0.12)',
  success: '#059669',
  successSoft: 'rgba(5, 150, 105, 0.12)',
  heroStops: ['#160D12', '#26141D', '#361923', '#231610'],
  heroOrbGold: '#F5C451',
  heroOrbRuby: '#BE123C',
  heroOrbPlum: '#6B2146',
  heroBorder: 'rgba(245, 196, 81, 0.34)',
  heroText: '#FFFDF7',
  heroSubtext: '#E9DCC8',
};

export const darkColors: ThemeColors = {
  background: '#0D080B',
  backgroundGlowPrimary: 'rgba(245, 196, 81, 0.12)',
  backgroundGlowSecondary: 'rgba(190, 18, 60, 0.12)',
  surface: '#171015',
  surfaceElevated: '#21171E',
  surfaceTint: '#251B14',
  border: 'rgba(245, 196, 81, 0.18)',
  textPrimary: '#FDF9F0',
  textSecondary: '#D6C9B8',
  textMuted: '#998B7C',
  primary: '#F5C451',
  primarySoft: 'rgba(245, 196, 81, 0.16)',
  primaryText: '#1A1205',
  gold: '#F5C451',
  goldBright: '#FFE89E',
  goldDeep: '#B8891E',
  goldSoft: 'rgba(245, 196, 81, 0.16)',
  ruby: '#FB7185',
  rubySoft: 'rgba(251, 113, 133, 0.15)',
  emerald: '#34D399',
  emeraldSoft: 'rgba(52, 211, 153, 0.15)',
  sapphire: '#38BDF8',
  sapphireSoft: 'rgba(56, 189, 248, 0.15)',
  amber: '#FBBF24',
  amberSoft: 'rgba(251, 191, 36, 0.15)',
  success: '#34D399',
  successSoft: 'rgba(52, 211, 153, 0.15)',
  heroStops: ['#120A0E', '#221119', '#31161F', '#21150C'],
  heroOrbGold: '#F5C451',
  heroOrbRuby: '#E11D48',
  heroOrbPlum: '#581C3A',
  heroBorder: 'rgba(245, 196, 81, 0.30)',
  heroText: '#FFFDF7',
  heroSubtext: '#E6D8C3',
};
