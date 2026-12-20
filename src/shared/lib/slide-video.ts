export const SLIDE_VIDEO_CHUNK_BYTES = 1024 * 1024;
export const MAX_SLIDE_VIDEO_BYTES = 20 * 1024 * 1024;
export const slideVideoAssetPath = (id: string) => `/api/slide-video/${id}.mp4`;
export const isSlideVideoAssetId = (id: unknown): id is string => typeof id === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id);

// Existing image rows remain untouched. Only send explicit MP4 paths to video.
export function isSlideVideo(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value, "https://local.invalid");
    return (url.protocol === "https:" || url.protocol === "http:") && /\.mp4$/i.test(url.pathname);
  } catch {
    return false;
  }
}

// Reserved homepage slot: updating it replaces the pinned Ubuntu video rather than adding a second video.
export const UBUNTU_VIDEO_SLOT = "[storefront-ubuntu-video]";

export const UBUNTU_VIDEO_ASSET = "/videos/ubuntu-unboxing.mp4";
export const VIDEO_SLIDE_PREFIX = "[storefront-video] ";
export const isManagedVideoSlide = (name: string) => name.startsWith(VIDEO_SLIDE_PREFIX);

type DeviceClip = {desctopImg:string; mobileImg:string};
type DeviceViewport = "unknown" | "mobile" | "desktop";
export function slideVideoForDevice(viewport:DeviceViewport, images?:DeviceClip) {
  const path=viewport==="mobile" ? images?.mobileImg : viewport==="desktop" ? images?.desctopImg : undefined;
  return isSlideVideo(path) ? path : undefined;
}
export function ubuntuVideoForDevice(viewport:DeviceViewport, saved:DeviceClip|null|undefined) {
  // undefined is a missing settings row; null denotes an explicit row without an image.
  if(saved===undefined) return viewport==="mobile" ? UBUNTU_VIDEO_ASSET : undefined;
  return slideVideoForDevice(viewport,saved ?? undefined);
}
