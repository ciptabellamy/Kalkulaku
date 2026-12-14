import pagesData from "@/data/pages.json";
import type { CreditType } from "@/lib/tabs";

export interface PageSection {
  heading: string;
  paragraphs: string[];
}

export interface PageInfo {
  id: CreditType;
  path: string; // selalu diawali dan diakhiri "/"
  navLabel: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  sections: PageSection[];
  guides?: { title: string; href: string }[];
}

export const SITE_ORIGIN: string = pagesData.siteUrl;
export const PAGES = pagesData.pages as PageInfo[];

// "/kredit-kpr" dan "/kredit-kpr/" dianggap sama
const normalize = (pathname: string): string => {
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed === "" ? "/" : `${trimmed}/`;
};

export const pageForPath = (pathname: string): PageInfo =>
  PAGES.find((p) => p.path === normalize(pathname)) ?? PAGES[0];

export const pageForTab = (id: CreditType): PageInfo => PAGES.find((p) => p.id === id) ?? PAGES[0];

export const tabFromPath = (pathname: string): CreditType => pageForPath(pathname).id;
