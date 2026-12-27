const reach = 0.4;
const dash = 10;

export const minimap = ({ area, sea, roads, objects }) => {
  const edge = area * reach;
  const marks = objects.map(({ x, z, turn }) => `M${x} ${z}l${(Math.cos(turn) * dash).toFixed(1)} ${(-Math.sin(turn) * dash).toFixed(1)}`);
  return `
    <svg viewBox="${-edge} ${-edge} ${edge * 2} ${edge * 2}">
      ${sea ? `<polygon points="${sea.points}"/>` : ''}
      ${Object.values(roads).map(({ points }) => `<polyline points="${points}"/>`).join('')}
      <path d="${marks.join('')}"/>
    </svg>
  `;
};
