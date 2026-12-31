export const sum = (r) => r.map((x) => `${x.dead ? 'DIED' : 'WON'} t=${(x.t || 200).toFixed(0)}s hits=${x.hits} left=${x.left} heart=${x.heart} peace=${x.peace} w=${x.waiting} :: ${x.who}`);
