import React, { useState, useEffect, useMemo } from "react";
import { View, Image as RNImage } from "react-native";
import { Image } from "expo-image";
import type { ImageCropData } from "@repo/shared";

interface CroppedImageProps {
  url: string;
  cropData?: ImageCropData | null;
  width: number;
  height: number;
  borderRadius?: number;
  className?: string;
}

/**
 * Renders an image with optional crop framing.
 *
 * When `cropData` is provided (normalized 0-1 values), the component
 * uses a clipping View + scaled/positioned Image to show only the
 * cropped region. When no cropData is provided, renders the full image.
 */
export function CroppedImage({
  url,
  cropData,
  width,
  height,
  borderRadius = 0,
  className,
}: CroppedImageProps) {
  const [origSize, setOrigSize] = useState<{ w: number; h: number } | null>(null);

  // Fetch the true dimensions of the image so we can accurately crop without stretching
  useEffect(() => {
    if (cropData && cropData.width > 0 && cropData.height > 0) {
      RNImage.getSize(
        url,
        (w, h) => setOrigSize({ w, h }),
        (e) => console.warn("Failed to fetch image sizes for accurate crop:", e)
      );
    }
  }, [url, cropData]);

  const style = useMemo(() => {
    if (!cropData || cropData.width === 0 || cropData.height === 0) {
      return null;
    }

    // Clamp crop values to valid 0-1 range (guards against legacy bad data)
    const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));
    const cx = clamp(cropData.x, 1);
    const cy = clamp(cropData.y, 1);
    const cw = clamp(cropData.width, 1 - cx);
    const ch = clamp(cropData.height, 1 - cy);

    // If clamped crop is effectively the full image or invalid, skip
    if (cw <= 0 || ch <= 0) return null;

    if (origSize) {
      // mathematically perfect aspect-ratio preserving 'cover' mapping
      const pixelCropW = cw * origSize.w;
      const pixelCropH = ch * origSize.h;
      const pixelCropX = cx * origSize.w;
      const pixelCropY = cy * origSize.h;

      // Scale factor to make the crop 'cover' the target target container
      const S = Math.max(width / pixelCropW, height / pixelCropH);

      const imgWidth = origSize.w * S;
      const imgHeight = origSize.h * S;
      const renderedCropW = pixelCropW * S;
      const renderedCropH = pixelCropH * S;

      // Center the crop inside the container
      const ofX = (width - renderedCropW) / 2;
      const ofY = (height - renderedCropH) / 2;

      const left = ofX - pixelCropX * S;
      const top = ofY - pixelCropY * S;

      return { imgWidth, imgHeight, left, top };
    }

    // Fallback mapping while size loads (may stretch)
    const scaleX = 1 / cw;
    const scaleY = 1 / ch;

    // The full image rendered dimensions
    const imgWidth = width * scaleX;
    const imgHeight = height * scaleY;

    // Offset so the crop region aligns with the container origin
    const left = -cx * imgWidth;
    const top = -cy * imgHeight;

    return {
      imgWidth,
      imgHeight,
      left,
      top,
    };
  }, [cropData, width, height, origSize]);

  // No crop — render simple image
  if (!style) {
    return (
      <View
        className={className}
        style={{ width, height, borderRadius, overflow: "hidden" }}
      >
        <Image
          source={{ uri: url }}
          style={{ width, height }}
          contentFit="cover"
          transition={200}
        />
      </View>
    );
  }

  // With crop — render scaled/positioned image inside a clipping container
  return (
    <View
      className={className}
      style={{
        width,
        height,
        borderRadius,
        overflow: "hidden",
      }}
    >
      <Image
        source={{ uri: url }}
        style={{
          position: "absolute",
          width: style.imgWidth,
          height: style.imgHeight,
          left: style.left,
          top: style.top,
        }}
        contentFit="fill"
        transition={200}
      />
    </View>
  );
}
