import { useDroppable } from "@dnd-kit/core";
import { DraggablePiece } from "./DraggablePiece";
import { JigsawPiece } from "../types";

export function PuzzleSlot({ slotId, placedPiece, pieceSize }: { slotId: number; placedPiece: JigsawPiece | null; pieceSize: number; }) {
  const { setNodeRef, isOver } = useDroppable({
    id: slotId,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        width: `${pieceSize}px`,
        height: `${pieceSize}px`,
      }}
      className={`relative border border-dashed border-gray-500/50 ${isOver ? 'bg-green-900/50' : ''}`}
    >
      {placedPiece && <DraggablePiece piece={placedPiece} />}
    </div>
  );
}