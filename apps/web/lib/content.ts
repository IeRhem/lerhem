import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  createApiClient,
  type CaseStudyPublicOut,
  type JournalEntryPublicOut,
} from "@lerhem/api-client";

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
