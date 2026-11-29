import { ChevronDown } from "lucide-react";

export function MenuDrawerChevron({expanded}:{expanded:boolean}) {
  return <ChevronDown aria-hidden="true" size={21} strokeWidth={1.8} className={`shrink-0 text-[#222] transition-transform duration-200 motion-reduce:transition-none ${expanded?"rotate-180":""}`}/>;
}
