// Le réglage utilisateur reste un multiplicateur du rythme de base.
export function combatSpeed(settings) {
  return 0.60 * Math.max(0.5, Math.min(2, Number(settings.animSpeed) || 1));
}
