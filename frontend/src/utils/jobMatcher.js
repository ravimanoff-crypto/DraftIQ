const CURATED_TERMS = [
  { key: 'javascript', label: 'JavaScript', aliases: ['javascript', 'js'] },
  { key: 'typescript', label: 'TypeScript', aliases: ['typescript', 'ts'] },
  { key: 'react', label: 'React', aliases: ['react', 'react.js', 'reactjs'] },
  { key: 'nextjs', label: 'Next.js', aliases: ['next.js', 'nextjs'] },
  { key: 'vue', label: 'Vue.js', aliases: ['vue', 'vue.js', 'vuejs'] },
  { key: 'angular', label: 'Angular', aliases: ['angular'] },
  { key: 'svelte', label: 'Svelte', aliases: ['svelte'] },
  { key: 'html', label: 'HTML', aliases: ['html', 'html5'] },
  { key: 'css', label: 'CSS', aliases: ['css', 'css3'] },
  { key: 'tailwind', label: 'Tailwind CSS', aliases: ['tailwind', 'tailwind css'] },
  { key: 'sass', label: 'Sass', aliases: ['sass', 'scss'] },
  { key: 'redux', label: 'Redux', aliases: ['redux'] },
  { key: 'vite', label: 'Vite', aliases: ['vite'] },
  { key: 'webpack', label: 'Webpack', aliases: ['webpack'] },
  { key: 'nodejs', label: 'Node.js', aliases: ['node.js', 'nodejs'] },
  { key: 'express', label: 'Express', aliases: ['express', 'express.js'] },
  { key: 'python', label: 'Python', aliases: ['python'] },
  { key: 'fastapi', label: 'FastAPI', aliases: ['fastapi'] },
  { key: 'django', label: 'Django', aliases: ['django'] },
  { key: 'flask', label: 'Flask', aliases: ['flask'] },
  { key: 'java', label: 'Java', aliases: ['java'] },
  { key: 'spring', label: 'Spring Boot', aliases: ['spring boot', 'spring'] },
  { key: 'csharp', label: 'C#', aliases: ['c#', 'csharp'] },
  { key: 'dotnet', label: '.NET', aliases: ['.net', 'asp.net'] },
  { key: 'cpp', label: 'C++', aliases: ['c++'] },
  { key: 'golang', label: 'Go', aliases: ['golang'] },
  { key: 'rust', label: 'Rust', aliases: ['rust'] },
  { key: 'ruby', label: 'Ruby', aliases: ['ruby', 'rails', 'ruby on rails'] },
  { key: 'php', label: 'PHP', aliases: ['php', 'laravel'] },
  { key: 'kotlin', label: 'Kotlin', aliases: ['kotlin'] },
  { key: 'swift', label: 'Swift', aliases: ['swift', 'swiftui'] },
  { key: 'sql', label: 'SQL', aliases: ['sql'] },
  { key: 'postgresql', label: 'PostgreSQL', aliases: ['postgresql', 'postgres'] },
  { key: 'mysql', label: 'MySQL', aliases: ['mysql'] },
  { key: 'mongodb', label: 'MongoDB', aliases: ['mongodb', 'mongo'] },
  { key: 'redis', label: 'Redis', aliases: ['redis'] },
  { key: 'sqlite', label: 'SQLite', aliases: ['sqlite'] },
  { key: 'prisma', label: 'Prisma', aliases: ['prisma'] },
  { key: 'supabase', label: 'Supabase', aliases: ['supabase'] },
  { key: 'firebase', label: 'Firebase', aliases: ['firebase'] },
  { key: 'graphql', label: 'GraphQL', aliases: ['graphql'] },
  { key: 'rest_api', label: 'REST APIs', aliases: ['rest api', 'rest apis', 'restful'] },
  { key: 'microservices', label: 'Microservices', aliases: ['microservices'] },
  { key: 'system_design', label: 'System Design', aliases: ['system design'] },
  { key: 'docker', label: 'Docker', aliases: ['docker'] },
  { key: 'kubernetes', label: 'Kubernetes', aliases: ['kubernetes', 'k8s'] },
  { key: 'aws', label: 'AWS', aliases: ['aws', 'amazon web services'] },
  { key: 'azure', label: 'Azure', aliases: ['azure'] },
  { key: 'gcp', label: 'GCP', aliases: ['gcp', 'google cloud'] },
  { key: 'terraform', label: 'Terraform', aliases: ['terraform'] },
  { key: 'cicd', label: 'CI/CD', aliases: ['ci/cd', 'cicd', 'continuous integration'] },
  { key: 'github_actions', label: 'GitHub Actions', aliases: ['github actions'] },
  { key: 'linux', label: 'Linux', aliases: ['linux'] },
  { key: 'vercel', label: 'Vercel', aliases: ['vercel'] },
  { key: 'cloudflare', label: 'Cloudflare', aliases: ['cloudflare'] },
  { key: 'git', label: 'Git', aliases: ['git'] },
  { key: 'testing', label: 'Automated Testing', aliases: ['automated testing', 'unit testing', 'integration testing'] },
  { key: 'jest', label: 'Jest', aliases: ['jest'] },
  { key: 'vitest', label: 'Vitest', aliases: ['vitest'] },
  { key: 'playwright', label: 'Playwright', aliases: ['playwright'] },
  { key: 'cypress', label: 'Cypress', aliases: ['cypress'] },
  { key: 'pytest', label: 'Pytest', aliases: ['pytest'] },
  { key: 'accessibility', label: 'Accessibility', aliases: ['accessibility', 'a11y', 'wcag'] },
  { key: 'responsive', label: 'Responsive Design', aliases: ['responsive design', 'responsive ui', 'mobile-first'] },
  { key: 'figma', label: 'Figma', aliases: ['figma'] },
  { key: 'ux', label: 'UX/UI Design', aliases: ['ux', 'ui/ux', 'user experience'] },
  { key: 'design_systems', label: 'Design Systems', aliases: ['design system', 'design systems', 'component library'] },
  { key: 'security', label: 'Security', aliases: ['security', 'owasp', 'oauth', 'jwt'] },
  { key: 'performance', label: 'Performance Optimization', aliases: ['performance optimization', 'web performance', 'core web vitals'] },
  { key: 'machine_learning', label: 'Machine Learning', aliases: ['machine learning', 'ml'] },
  { key: 'nlp', label: 'NLP', aliases: ['nlp', 'natural language processing'] },
  { key: 'llm', label: 'LLMs', aliases: ['llm', 'llms', 'generative ai', 'gemini', 'openai'] },
  { key: 'rag', label: 'RAG', aliases: ['rag', 'retrieval augmented generation'] },
  { key: 'pytorch', label: 'PyTorch', aliases: ['pytorch'] },
  { key: 'tensorflow', label: 'TensorFlow', aliases: ['tensorflow'] },
  { key: 'pandas', label: 'Pandas', aliases: ['pandas'] },
  { key: 'numpy', label: 'NumPy', aliases: ['numpy'] },
  { key: 'tableau', label: 'Tableau', aliases: ['tableau'] },
  { key: 'power_bi', label: 'Power BI', aliases: ['power bi'] },
  { key: 'excel', label: 'Excel', aliases: ['excel', 'spreadsheets'] },
  { key: 'analytics', label: 'Analytics', aliases: ['analytics', 'google analytics', 'mixpanel', 'posthog'] },
  { key: 'seo', label: 'SEO', aliases: ['seo', 'search engine optimization'] },
  { key: 'agile', label: 'Agile', aliases: ['agile', 'scrum', 'kanban'] },
  { key: 'jira', label: 'Jira', aliases: ['jira'] },
  { key: 'product_management', label: 'Product Management', aliases: ['product management', 'roadmap', 'stakeholder'] },
  { key: 'communication', label: 'Communication', aliases: ['communication', 'cross-functional'] },
  { key: 'mentoring', label: 'Mentoring', aliases: ['mentoring', 'mentorship', 'code review', 'code reviews'] },
  { key: 'documentation', label: 'Documentation', aliases: ['documentation', 'technical writing'] },
];

const STOPWORDS = new Set([
  'about', 'above', 'across', 'after', 'again', 'against', 'along', 'already', 'always',
  'among', 'another', 'apply', 'around', 'because', 'before', 'being', 'between', 'build',
  'building', 'business', 'candidate', 'company', 'could', 'daily', 'degree', 'demonstrate',
  'design', 'develop', 'developer', 'driven', 'during', 'engineer', 'engineering', 'ensure',
  'equal', 'every', 'experience', 'familiar', 'first', 'follow', 'found', 'great', 'growth',
  'have', 'having', 'helping', 'hiring', 'including', 'inside', 'intern', 'internal', 'issues',
  'large', 'learn', 'learning', 'level', 'looking', 'maintain', 'manage', 'member', 'modern',
  'months', 'must', 'needs', 'office', 'opportunity', 'other', 'our', 'people', 'platform',
  'plus', 'position', 'preferred', 'problem', 'product', 'products', 'project', 'projects',
  'proven', 'qualify', 'quality', 'ready', 'related', 'remote', 'required', 'requirements',
  'responsibilities', 'responsible', 'review', 'right', 'role', 'roles', 'salary', 'scale',
  'senior', 'service', 'services', 'share', 'should', 'similar', 'skills', 'small', 'software',
  'solutions', 'solve', 'solving', 'source', 'strong', 'support', 'system', 'systems', 'team',
  'teams', 'technical', 'technologies', 'technology', 'testing', 'their', 'there', 'these',
  'things', 'think', 'those', 'through', 'tools', 'together', 'understanding', 'using', 'value',
  'values', 'various', 'where', 'which', 'while', 'within', 'without', 'work', 'working',
  'world', 'would', 'write', 'years', 'yours',
]);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsAlias(textLower, alias) {
  const escaped = escapeRegExp(alias.toLowerCase());
  const re = new RegExp(`(^|[^a-z0-9+#.])${escaped}(?=$|[^a-z0-9+#.])`, 'i');
  return re.test(textLower);
}

function extractFallbackKeywords(jdLower) {
  const counts = new Map();
  const tokens = jdLower.match(/[a-z][a-z0-9-]{3,}/g) || [];
  for (const token of tokens) {
    if (STOPWORDS.has(token)) continue;
    counts.set(token, (counts.get(token) || 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 12)
    .map(([word]) => ({
      key: `kw_${word}`,
      label: word.charAt(0).toUpperCase() + word.slice(1),
      aliases: [word],
    }));
}

/**
 * Deterministic keyword matcher comparing a pasted job description against resume text.
 * Never asks AI for the numeric match percentage.
 */
export function matchResumeToJob(resumeText = '', jobDescription = '') {
  const safeResume = String(resumeText || '').toLowerCase();
  const safeJd = String(jobDescription || '').toLowerCase();

  if (!safeJd.trim()) {
    return {
      matchPercent: 0,
      totalKeywords: 0,
      matchedKeywords: [],
      missingKeywords: [],
      tips: [],
    };
  }

  let requiredTerms = CURATED_TERMS.filter((term) =>
    term.aliases.some((alias) => containsAlias(safeJd, alias))
  );

  // If few curated technical terms appear (e.g., non-tech role), supplement with repeated domain words.
  if (requiredTerms.length < 3) {
    const existingKeys = new Set(requiredTerms.map((t) => t.label.toLowerCase()));
    const fallback = extractFallbackKeywords(safeJd).filter(
      (f) => !existingKeys.has(f.label.toLowerCase())
    );
    requiredTerms = [...requiredTerms, ...fallback];
  }

  const matchedKeywords = [];
  const missingKeywords = [];

  for (const term of requiredTerms) {
    const foundInResume = safeResume.trim()
      ? term.aliases.some((alias) => containsAlias(safeResume, alias))
      : false;
    if (foundInResume) {
      matchedKeywords.push(term.label);
    } else {
      missingKeywords.push(term.label);
    }
  }

  const totalKeywords = requiredTerms.length;
  const matchPercent =
    totalKeywords > 0 ? Math.round((matchedKeywords.length / totalKeywords) * 100) : 0;

  const tips = [];
  if (!safeResume.trim()) {
    tips.push(
      'Upload your PDF resume on My Resume to calculate your real matched and missing keywords.'
    );
  } else if (totalKeywords === 0) {
    tips.push(
      'Paste a fuller job description (including responsibilities and required skills) so keywords can be extracted.'
    );
  } else {
    if (missingKeywords.length > 0) {
      const sampleMissing = missingKeywords.slice(0, 5).join(', ');
      tips.push(
        `Only if you genuinely have experience with them, mention these job terms clearly in your Skills or Experience bullets: ${sampleMissing}.`
      );
    }
    if (matchedKeywords.length > 0) {
      const sampleMatched = matchedKeywords.slice(0, 4).join(', ');
      tips.push(
        `Lead your summary or top bullets with your proven overlap: ${sampleMatched}.`
      );
    }
    if (missingKeywords.length > 4) {
      tips.push(
        'Do not copy missing keywords blindly — pick the core skills you can speak about honestly in an interview, and save remaining gaps for your learning roadmap.'
      );
    }
    if (matchPercent >= 75 && missingKeywords.length <= 2) {
      tips.push(
        'Strong keyword overlap detected. Focus next on adding real measurable outcomes ([X%], [N]) to your most relevant bullets.'
      );
    }
  }

  return {
    matchPercent,
    totalKeywords,
    matchedKeywords,
    missingKeywords,
    tips,
  };
}
