const EXACT_OVERRIDES = {
  'c++': 'cpp',
  'c#': 'csharp',
  'f#': 'fsharp',
  '.net': 'dotnet',
  'ci/cd': 'cicd',
  'node.js': 'nodejs',
  'next.js': 'nextjs',
  'vue.js': 'vuejs',
  'react.js': 'react',
  'express.js': 'express',
  'asp.net': 'aspnet',
};

export function slugifySkill(value) {
  const cleaned = String(value || '').trim().toLowerCase();
  if (EXACT_OVERRIDES[cleaned]) {
    return EXACT_OVERRIDES[cleaned];
  }
  const normalized = cleaned
    .replace(/\+\+/g, 'pp')
    .replace(/#/g, 'sharp')
    .replace(/ci\/cd/g, 'cicd')
    .replace(/\.net/g, 'dotnet');
  const slug = normalized.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return slug.slice(0, 100) || 'custom-skill';
}
