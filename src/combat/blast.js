const edgeLoss = 0.7;

export const blastDamage = (gap, { blast, damage }) => gap < blast ? damage * (1 - gap / blast * edgeLoss) : 0;
