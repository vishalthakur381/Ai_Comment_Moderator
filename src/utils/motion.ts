export const EASE_LUXE = [0.22, 1, 0.36, 1] as const;

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const SPRING_METER = {
  type: 'spring' as const,
  stiffness: 180,
  damping: 26,
};

export const VIEWPORT_REVEAL = {
  once: true,
  amount: 0.2,
} as const;

