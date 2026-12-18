import { useEffect, useRef } from 'react';
import { drawAvatarAt } from '../game/renderer';
import type { AvatarAppearance, AvatarPose, Direction, FishingRodId } from '../types/game';

interface AvatarPreviewCanvasProps {
  avatar: AvatarAppearance;
  pose?: AvatarPose;
  direction?: Direction;
  size?: number;
  animate?: boolean;
  showPedestal?: boolean;
  holdingRod?: FishingRodId;
}

export function AvatarPreviewCanvas({
  avatar,
  pose = 'wave',
  direction = 'SE',
  size = 180,
  animate = true,
  showPedestal = true,
  holdingRod = 'none',
}: AvatarPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    const scaleFactor = (size / 180) * 1.36;

    const drawFrame = (time: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      if (animate && showPedestal) {
        ctx.beginPath();
        ctx.ellipse(size / 2, size * 0.89, size * 0.22, size * 0.07, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(217, 119, 6, 0.16)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      drawAvatarAt(
        ctx,
        size / 2,
        size * 0.88,
        avatar,
        pose,
        direction,
        time,
        scaleFactor,
        holdingRod
      );
    };

    if (!animate) {
      drawFrame(0);
      return;
    }

    let rafId = 0;
    const render = (time: number) => {
      drawFrame(time);
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [avatar, pose, direction, size, animate, showPedestal, holdingRod]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="block mx-auto shrink-0"
    />
  );
}
