import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  createApiClient,
  type CaseStudyPublicOut,
  type JournalEntryPublicOut,
  type SiteSettingsOut,
  type TestimonialPublicOut,
} from "@lerhem/api-client";

const defaultSiteSettings: SiteSettingsOut = {
  contact_email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "rhema.lemua@gmail.com",
  whatsapp_number: "",
  whatsapp_url: "",
  location: "Taraba, Nigeria",
  prefer_whatsapp_on_contact: true,
  availability_status: "AVAILABLE",
  availability_note: "",
};

export async function getPublicSiteSettings(): Promise<SiteSettingsOut> {
  "use cache";
  cacheLife("hours");
  cacheTag("site-settings");

  try {
    return await createApiClient().getSiteSettings();
  } catch {
    return defaultSiteSettings;
  }
}

export async function getPublishedCaseStudies(): Promise<CaseStudyPublicOut[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("case-studies");

  try {
    return await createApiClient().listPublishedCaseStudies();
  } catch {
    return [];
  }
}

export async function getPublishedCaseStudy(
  slug: string,
): Promise<CaseStudyPublicOut | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("case-studies", `case-study:${slug}`);

  try {
    return await createApiClient().getPublishedCaseStudy(slug);
  } catch {
    return null;
  }
}

export async function getPublishedJournalEntries(): Promise<
  JournalEntryPublicOut[]
> {
  "use cache";
  cacheLife("hours");
  cacheTag("journal");

  try {
    return await createApiClient().listPublishedJournalEntries();
  } catch {
    return [];
  }
}

export async function getPublishedJournalEntry(
  slug: string,
): Promise<JournalEntryPublicOut | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("journal", `journal:${slug}`);

  try {
    return await createApiClient().getPublishedJournalEntry(slug);
  } catch {
    return null;
  }
}

export async function getPublishedTestimonials(): Promise<
  TestimonialPublicOut[]
> {
  "use cache";
  cacheLife("hours");
  cacheTag("testimonials");

  try {
    return await createApiClient().listPublishedTestimonials();
  } catch {
    return [];
  }
}
