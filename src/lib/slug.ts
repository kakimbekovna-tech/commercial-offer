import { customAlphabet } from "nanoid";

/** 8-character URL-safe slug for public proposal links */
export const createProposalSlug = customAlphabet(
  "abcdefghijklmnopqrstuvwxyz0123456789",
  8
);
