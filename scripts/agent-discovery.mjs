import { createHash } from 'node:crypto';
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { profile } from '../src/lib/profile.ts';

export async function writeAgentDiscovery(dir, site) {
  const { origin, hostname } = new URL(site);
  const name = 'portfolio-guide';
  const path = `.well-known/agent-skills/${name}/SKILL.md`;
  const url = `${origin}/${path}`;
  const description = `Use this guide to answer questions about ${profile.name} (${profile.handle}), find public profiles, or compare software projects.`;
  const skill = `---
name: ${name}
description: ${JSON.stringify(description)}
---

# Explore ${profile.name}’s portfolio

Request any portfolio page with \`Accept: text/markdown\` to read it as Markdown.

1. Check the [home page](${origin}/) for the author’s handle and social links.
2. Read [About](${origin}/about/) for the author’s role, background and interests.
3. Start at [Works](${origin}/works/) for projects. To find all matches, follow each
   Next link until there is none. Compare projects by purpose and audience.
4. Find recent articles on the [Blog](${origin}/blog/). Follow Next for older posts.
   Some titles link to external publications.
5. Cite the page for each finding. Use project links as published and say when
   the portfolio leaves a requested detail unspecified.
`;
  const index = {
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [{
      name, type: 'skill-md', description, url,
      digest: `sha256:${createHash('sha256').update(skill).digest('hex')}`,
    }],
  };
  const catalog = {
    specVersion: '0.9',
    entries: [{
      identifier: `urn:air:${hostname}:${name}:skill`,
      type: 'text/markdown; profile="urn:air:agent-skills"',
      url,
      displayName: `${profile.name}’s portfolio guide`,
      description,
      representativeQueries: [
        `Who is ${profile.name}?`,
        `What software projects has ${profile.handle} built?`,
        `Where can I find ${profile.name} on GitHub?`,
      ],
    }],
  };

  const file = new URL(path, dir);
  await mkdir(new URL('.', file), { recursive: true });
  await writeFile(file, skill);
  await writeFile(new URL('.well-known/agent-skills/index.json', dir), JSON.stringify(index, null, 2));
  await writeFile(new URL('.well-known/ai-catalog.json', dir), JSON.stringify(catalog, null, 2));

  // The asset binding applies header rules to the selected file's path.
  const links = [
    '</.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/ai-catalog+json"',
    '</.well-known/agent-skills/index.json>; rel="describedby"; type="application/json"',
    '</about/>; rel="author"',
  ].join(', ');
  await appendFile(new URL('_headers', dir), `\n/\n  Link: ${links}\n/index.md\n  Link: ${links}\n`);
}
