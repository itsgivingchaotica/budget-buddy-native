import fs from "fs";
import path from "path";
import { LEGAL_NOTES } from "@/components/welcome/LegalNote";

// IOS1 (iPhone production build): PRIVACY.md is the public privacy policy page
// (its GitHub address goes in TestFlight's Privacy Policy URL). It must say exactly
// what the app's privacy note (PRIV1) says. To regenerate it after changing the note:
//   UPDATE_PRIVACY=1 npx jest __tests__/privacyPage.test.ts
const FILE = path.join(__dirname, "..", "PRIVACY.md");
const UPDATED = "13 December 2026";

const privacyMarkdown = () => {
  const note = LEGAL_NOTES.privacy;
  const out: string[] = [
    `# Budget Buddy: ${note.title.toLowerCase().replace(/^./, (c) => c.toUpperCase())}`,
    "",
    `Last updated: ${UPDATED}. This is the same text as the privacy note in the app (Account → Your privacy, or the link on the sign-in screen).`,
  ];
  for (const s of note.sections) {
    if (s.heading) out.push("", `## ${s.heading}`);
    for (const p of s.paragraphs ?? []) out.push("", p);
    if (s.bullets?.length) {
      out.push("");
      for (const b of s.bullets) out.push(`- **${b.label}** ${b.text}`);
    }
    for (const p of s.after ?? []) out.push("", p);
  }
  return out.join("\n") + "\n";
};

test("PRIVACY.md matches the app's privacy note word for word", () => {
  if (process.env.UPDATE_PRIVACY === "1") fs.writeFileSync(FILE, privacyMarkdown());
  expect(fs.readFileSync(FILE, "utf8")).toBe(privacyMarkdown());
});

test("every heading, paragraph and bullet of the note is on the page", () => {
  const page = fs.readFileSync(FILE, "utf8");
  for (const s of LEGAL_NOTES.privacy.sections) {
    if (s.heading) expect(page).toContain(`## ${s.heading}`);
    for (const p of [...(s.paragraphs ?? []), ...(s.after ?? [])]) expect(page).toContain(p);
    for (const b of s.bullets ?? []) expect(page).toContain(`**${b.label}** ${b.text}`);
  }
  expect(page).toContain("privacy@siobhan-ebert.dev");
});
