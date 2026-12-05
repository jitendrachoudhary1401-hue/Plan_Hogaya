export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export const fadeUpVariant = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: MOTION_EASE },
  },
};

export const staggerContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.06,
    },
  },
};

export const modalSpring = {
  initial: { opacity: 0, scale: 0.97, y: 8 },
  animate: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.22, ease: MOTION_EASE } },
  exit: { opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.16, ease: MOTION_EASE } },
};
