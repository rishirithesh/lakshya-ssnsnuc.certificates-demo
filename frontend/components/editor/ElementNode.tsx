"use client";

import { useRef, useEffect } from "react";
import { Group, Text, Rect, Image as KonvaImage } from "react-konva";
import Konva from "konva";
import useImage from "use-image";
import type { CanvasElement } from "@/lib/types";

interface ElementNodeProps {
  element: CanvasElement;
  isSelected: boolean;
  displayContent: string;
  onSelect: () => void;
  onChangeLive: (patch: Partial<CanvasElement>) => void;
  onChangeCommit: (patch: Partial<CanvasElement>) => void;
  registerNode: (node: Konva.Group | null) => void;
  assetBaseUrl: string;
}

export function ElementNode({
  element,
  isSelected,
  displayContent,
  onSelect,
  onChangeLive,
  onChangeCommit,
  registerNode,
  assetBaseUrl,
}: ElementNodeProps) {
  const groupRef = useRef<Konva.Group>(null);

  useEffect(() => {
    registerNode(groupRef.current);
    return () => registerNode(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cx = element.x + element.width / 2;
  const cy = element.y + element.height / 2;

  const isImageType = element.type !== "text";
  const [img] = useImage(
    isImageType && element.asset_path ? `${assetBaseUrl}/${element.asset_path}` : "",
    "anonymous"
  );

  const handleDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
    const node = e.target;
    onChangeCommit({
      x: node.x() - element.width / 2,
      y: node.y() - element.height / 2,
    });
  };

  const handleDragMove = (e: Konva.KonvaEventObject<DragEvent>) => {
    const node = e.target;
    onChangeLive({
      x: node.x() - element.width / 2,
      y: node.y() - element.height / 2,
    });
  };

  const handleTransformEnd = () => {
    const node = groupRef.current;
    if (!node) return;
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();
    node.scaleX(1);
    node.scaleY(1);
    const newWidth = Math.max(16, element.width * scaleX);
    const newHeight = Math.max(16, element.height * scaleY);
    onChangeCommit({
      x: node.x() - newWidth / 2,
      y: node.y() - newHeight / 2,
      width: newWidth,
      height: newHeight,
      rotation: node.rotation(),
    });
  };

  return (
    <Group
      ref={groupRef}
      x={cx}
      y={cy}
      offsetX={element.width / 2}
      offsetY={element.height / 2}
      rotation={element.rotation}
      draggable
      onClick={onSelect}
      onTap={onSelect}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onTransformEnd={handleTransformEnd}
      opacity={element.opacity}
    >
      {element.type === "text" ? (
        <Text
          width={element.width}
          height={element.height}
          text={displayContent}
          fontSize={element.font_size}
          fontFamily={element.font_family === "DejaVuSerif" ? "Georgia, serif" : "Arial, sans-serif"}
          fontStyle={
            element.font_weight === "bold" && element.font_style === "italic"
              ? "bold italic"
              : element.font_weight === "bold"
              ? "bold"
              : element.font_style === "italic"
              ? "italic"
              : "normal"
          }
          fill={element.color}
          align={element.align}
          verticalAlign="middle"
          letterSpacing={element.letter_spacing}
          lineHeight={element.line_height}
          wrap="word"
          perfectDrawEnabled={false}
        />
      ) : img ? (
        <KonvaImage image={img} width={element.width} height={element.height} />
      ) : (
        <>
          <Rect
            width={element.width}
            height={element.height}
            fill="#F4F2EC"
            stroke="#9CA3AF"
            strokeWidth={1.5}
            dash={[6, 4]}
          />
          <Text
            width={element.width}
            height={element.height}
            text={
              element.content
                ? element.content
                : element.type === "signature"
                ? "Upload\nSignature"
                : element.type === "logo"
                ? "Pick / Upload\nLogo"
                : "Upload\nImage"
            }
            fontSize={Math.max(12, Math.min(18, element.width / 8))}
            fontFamily="monospace"
            fill="#4B5163"
            align="center"
            verticalAlign="middle"
            listening={false}
          />
        </>
      )}

      {isSelected && (
        <Rect
          width={element.width}
          height={element.height}
          stroke="#3557E8"
          strokeWidth={1.5}
          listening={false}
        />
      )}
    </Group>
  );
}
