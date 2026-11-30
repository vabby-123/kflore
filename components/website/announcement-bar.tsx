import { AnnouncementCarousel } from "@/components/website/announcement-carousel";
import type { siteSettings } from "@/lib/db/schema";

type Site = typeof siteSettings.$inferSelect;

export function AnnouncementBar({ site }: { site: Site }) {
  if (!site.announcementEnabled || !site.announcementMessage.trim()) return null;

  return (
    <div
      data-announcement
      className="text-center text-[10px] font-medium uppercase tracking-[0.08em] sm:text-[11px] sm:tracking-[0.18em]"
      style={{ backgroundColor: site.announcementBg, color: site.announcementFg }}
    >
      <AnnouncementCarousel message={site.announcementMessage} href={site.announcementHref} />
    </div>
  );
}
