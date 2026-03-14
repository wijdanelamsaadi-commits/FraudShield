import React, { createContext, useContext, useState } from 'react';

const DARK = {
  mode: 'dark',
  bg: '#000000',
  bgCard: '#111111',
  bgCardLight: '#1A1A1A',
  bgInput: '#161616',
  gold: '#D4AF37',
  goldLight: '#E8C84A',
  goldDark: '#B8962E',
  goldGlow: 'rgba(212,175,55,0.15)',
  goldBorder: 'rgba(212,175,55,0.35)',
  goldText: '#E8C84A',
  text: '#FFFFFF',
  textSecondary: '#999999',
  textMuted: '#555555',
  border: '#222222',
  danger: '#FF3B3B',
  success: '#34C759',
  warning: '#FFD60A',
  tabBar: '#0A0A0A',
  tabBorder: '#1A1A1A',
  switchTrack: '#333',
  gradientBtn: ['#E8C84A', '#D4AF37'],
  gradientCard: ['#1A1A1A', '#111111', '#0A0A0A'],
};

const LIGHT = {
  mode: 'light',
  bg: '#F5F5F0',
  bgCard: '#FFFFFF',
  bgCardLight: '#FAFAFA',
  bgInput: '#F0F0F0',
  gold: '#B8962E',
  goldLight: '#D4AF37',
  goldDark: '#8B7332',
  goldGlow: 'rgba(184,150,46,0.12)',
  goldBorder: 'rgba(184,150,46,0.3)',
  goldText: '#8B7332',
  text: '#1A1A1A',
  textSecondary: '#666666',
  textMuted: '#AAAAAA',
  border: '#E0E0E0',
  danger: '#DC2626',
  success: '#16A34A',
  warning: '#CA8A04',
  tabBar: '#FFFFFF',
  tabBorder: '#EEEEEE',
  switchTrack: '#CCC',
  gradientBtn: ['#D4AF37', '#B8962E'],
  gradientCard: ['#FFFFFF', '#FAFAFA', '#F5F5F0'],
};

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const [isDark, setIsDark] = useState(true);
  const theme = isDark ? DARK : LIGHT;

  const toggleTheme = () => setIsDark(!isDark);

  return (
    <ThemeContext.Provider value={{ theme, isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);

export { DARK, LIGHT };
