import { useEffect } from "react";
import { SITE_ORIGIN, type PageInfo } from "@/lib/routes";

const setAttr = (selector: string, attr: string, value: string) => {
  document.head.querySelector(selector)?.setAttribute(attr, value);
};

// Menyelaraskan title dan meta dengan halaman yang sedang aktif saat pengguna berpindah tab.
export const usePageMeta = (page: PageInfo): void => {
  useEffect(() => {
    const url = SITE_ORIGIN + page.path;
    document.title = page.title;
    setAttr('meta[name="description"]', "content", page.description);
    setAttr('link[rel="canonical"]', "href", url);
    setAttr('meta[property="og:title"]', "content", page.title);
    setAttr('meta[property="og:description"]', "content", page.description);
    setAttr('meta[property="og:url"]', "content", url);
    setAttr('meta[name="twitter:title"]', "content", page.title);
    setAttr('meta[name="twitter:description"]', "content", page.description);
  }, [page]);
};
