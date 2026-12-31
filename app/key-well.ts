type Contour = {
  halfWidth: number;
  halfDepth: number;
  radius: number;
  y: number;
};
const CORNER_SEGMENTS = 16;

export function roundedContour({
  halfWidth,
  halfDepth,
  radius,
  y,
}: Contour): number[] {
  const positions: number[] = [];
  for (let corner = 0; corner < 4; corner++) {
    const angle = (corner * Math.PI) / 2;
    const cx = (corner === 0 || corner === 3 ? 1 : -1) * (halfWidth - radius);
    const cz = (corner < 2 ? 1 : -1) * (halfDepth - radius);
    for (let step = 0; step <= CORNER_SEGMENTS; step++) {
      const theta = angle + ((step / CORNER_SEGMENTS) * Math.PI) / 2;
      positions.push(
        cx + Math.cos(theta) * radius,
        y,
        cz + Math.sin(theta) * radius,
      );
    }
  }
  return positions;
}
