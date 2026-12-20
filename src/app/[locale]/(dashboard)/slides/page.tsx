import { DragAndDrop } from "@/src/shared/components";
import { getSlides } from "@/src/shared/server-lib/get-slides";
import { VideoDeviceSettings } from "@/src/shared/components/shared/create-video-slide-form";
import { UBUNTU_VIDEO_ASSET, UBUNTU_VIDEO_SLOT } from "@/src/shared/lib/slide-video";
import { Slide, SlideImage } from "@prisma/client";

export default async function Slides() {
  const slides = await getSlides();
  const all=slides as (Slide & { images: SlideImage[] })[];
  const ubuntu=all.find(slide=>slide.name===UBUNTU_VIDEO_SLOT && slide.location===1);
  return (
    <div className="space-y-5">
      <section className="border rounded p-4">
        <h2 className="mb-3 text-lg font-bold">Ubuntu · Video</h2>
        <VideoDeviceSettings target="ubuntu" desktop={ubuntu?.images[0]?.desctopImg ?? ""}
          mobile={ubuntu ? ubuntu.images[0]?.mobileImg ?? "" : UBUNTU_VIDEO_ASSET} />
      </section>
      <DragAndDrop slides={all.filter(slide=>slide.name!==UBUNTU_VIDEO_SLOT)} />
    </div>
  );
}
