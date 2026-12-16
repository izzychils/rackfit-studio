/** One place on a shelf, in metres. */
export const CELL = { width: 0.43, height: 0.335 };
export const BOARD = 0.02;
const DEPTH = 0.3;

/** Long open boards on the wall. Nothing stands between the shopper and the shoes. */
export function Shelves({ columns, rows }: { columns: number; rows: number }) {
  const width = columns * CELL.width + 0.12;
  return Array.from({ length: rows }, (_, r) => {
    const y = ((rows - 1) / 2 - r) * CELL.height - CELL.height / 2;
    return (
      <group key={r} position={[0, y, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[width, BOARD, DEPTH]} />
          <meshStandardMaterial color="#f6f1ee" roughness={0.6} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * (width / 2 - 0.16), -0.032, -0.06]}>
            <boxGeometry args={[0.008, 0.05, 0.17]} />
            <meshStandardMaterial color="#3a3442" roughness={0.4} metalness={0.4} />
          </mesh>
        ))}
      </group>
    );
  });
}
