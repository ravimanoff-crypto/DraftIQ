import { describe, expect, it } from 'vitest';
import { parseJobDescriptionPreview } from '../utils/jobParserPreview';

describe('Job description parser preview (varied JDs)', () => {
  it('separates mandatory vs preferred skills and extracts edu/exp/resp/certs/keywords', () => {
    const parsed = parseJobDescriptionPreview({
      title: 'Backend Engineer',
      company: 'Acme Sample',
      rawDescription: [
        'Responsibilities:',
        '- Design and build scalable FastAPI services and PostgreSQL schemas.',
        '- Automate testing pipelines with Pytest.',
        'Requirements:',
        '- 3-5 years of experience with Python, FastAPI, PostgreSQL, and Docker.',
        '- B.S. in Computer Science.',
        'Preferred:',
        '- Kubernetes (k8s) and Redis are a plus.',
        '- AWS Certified Developer preferred.',
      ].join('\n'),
    });

    expect(parsed.mandatorySkills).toEqual(
      expect.arrayContaining(['Python', 'FastAPI', 'PostgreSQL', 'Docker', 'Pytest'])
    );
    expect(parsed.preferredSkills).toEqual(expect.arrayContaining(['Kubernetes', 'Redis', 'AWS']));
    expect(parsed.experienceLevel).toMatch(/3-5 years/i);
    expect(parsed.education.length).toBeGreaterThanOrEqual(1);
    expect(parsed.responsibilities.length).toBe(2);
    expect(parsed.certifications.some((c) => /AWS Certified/i.test(c))).toBe(true);
    expect(parsed.keywords.length).toBeGreaterThan(0);
  });

  it('maps JS synonym to JavaScript without matching Java, and distinguishes C/C++/C#/R', () => {
    const fe = parseJobDescriptionPreview({
      title: 'Frontend Dev',
      rawDescription: 'Requirements:\n- JS, TS, React.js, Tailwind CSS, Vitest',
    });
    expect(fe.mandatorySkills).toContain('JavaScript');
    expect(fe.mandatorySkills).not.toContain('Java');

    const sys = parseJobDescriptionPreview({
      title: 'Systems Engineer',
      rawDescription: 'Requirements:\n- C, C++, C#, Git\nPreferred:\n- R for statistical reporting',
    });
    expect(sys.mandatorySkills).toEqual(expect.arrayContaining(['C', 'C++', 'C#', 'Git']));
    expect(sys.preferredSkills).toContain('R');
  });

  it('ignores decoy R. Patel and R&D prose outside skill lists', () => {
    const parsed = parseJobDescriptionPreview({
      title: 'Operations Coordinator',
      rawDescription: 'Reporting to R. Patel in our R&D office with strong communication skills.',
    });
    expect(parsed.mandatorySkills).not.toContain('R');
    expect(parsed.mandatorySkills).not.toContain('C');
    expect(parsed.mandatorySkills).toContain('Communication');
  });
});
