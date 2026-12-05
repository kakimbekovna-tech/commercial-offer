SELECT COUNT(*) AS proposals FROM "Proposal";
SELECT slug, title, status FROM "Proposal" ORDER BY "createdAt" DESC;
SELECT COUNT(*) AS views FROM "ProposalView";