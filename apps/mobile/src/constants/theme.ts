import { useColorScheme } from 'react-native';

export const Colors = {
  light: {
    text: '#111418',
    textSecondary: '#5F6670',
    background: '#FFFFFF',
    backgroundElement: '#F2F3F5',
    backgroundSelected: '#E1E4E8',
    border: '#E3E5E8',
    tint: '#1F6FEB',
    tintText: '#FFFFFF',
    danger: '#D93025',
    success: '#188038',
    warning: '#B06000',
  },
  dark: {
    text: '#F2F4F7',
    textSecondary: '#A9B0BA',
    background: '#0E1013',
    backgroundElement: '#1B1E23',
    backgroundSelected: '#2A2E35',
    border: '#2A2E35',
    tint: '#5A9BFF',
    tintText: '#0E1013',
    danger: '#FF6B5E',
    success: '#5CC97B',
    warning: '#F0A848',
  },
} as const;

export type Palette = { [K in keyof typeof Colors.light]: string };

export function useColors(): Palette {
  return Colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 24,
  six: 32,
} as const;

export const Radius = {
  small: 6,
  medium: 10,
  large: 16,
  pill: 999,
} as const;
