import { WebGLRenderer } from "three";
import { UnsignedByteType, WebGPURenderer } from "three/webgpu";
import { isTV } from "@/tv";

// Native WebGL uses hardware instance attributes instead of passing every
// model matrix through the WebGPU compatibility backend's uniform buffers.
export function gameRenderer(transparent = false) {
  if (isTV) {
    return new WebGLRenderer({
      antialias: false,
      alpha: transparent,
      powerPreference: "high-performance",
    });
  }
  return new WebGPURenderer({
    antialias: true,
    alpha: transparent,
    outputBufferType: UnsignedByteType,
    forceWebGL: !navigator.gpu,
  });
}
