// One look for everything an athlete taps on the kiosk and phone screens, so
// a tappable element always reads as a button: a firm border and a bottom
// "ledge" shadow that makes it look pressable, and a press-down on touch.

// Large tappable cards (names, exercises)
export const tapCard =
  'rounded-2xl border-2 border-primary/25 bg-card shadow-[0_3px_0_0] shadow-primary/20 ' +
  'transition-all hover:border-primary/50 hover:bg-secondary/60 ' +
  'active:translate-y-[3px] active:shadow-none active:bg-secondary'

// Secondary buttons: back, show all, switch user
export const tapPill =
  'inline-flex items-center gap-1.5 rounded-full border-2 border-primary/25 bg-card px-4 py-2 ' +
  'font-medium text-primary shadow-[0_2px_0_0] shadow-primary/20 transition-all ' +
  'hover:border-primary/50 hover:bg-secondary/60 active:translate-y-[2px] active:shadow-none'

// Small square controls (+/-) and choice chips when not selected
export const tapControl =
  'border-2 border-primary/25 bg-secondary text-primary shadow-[0_2px_0_0] shadow-primary/20 ' +
  'transition-all hover:border-primary/50 active:translate-y-[2px] active:shadow-none'

// A choice chip that is currently selected
export const tapSelected =
  'border-2 border-primary bg-primary text-primary-foreground shadow-[0_2px_0_0] shadow-primary/40'
