export interface CVSkillGroup {
  title: string;
  items: string[];
}

export interface CVContactEntry {
  label: string;
  value: string;
}

export interface CVCopy {
  heading?: string;
  subheading?: string;
  paragraphs?: string[];
  bullets?: string[];
  skillGroups?: CVSkillGroup[];
  contact?: CVContactEntry[];
}

export interface CVProject {
  title: string;
  description: string;
  using: string[];
  role?: string[];
}

export interface CVLocation {
  id: string;
  label: string;
  accent: string;
  panelTag: string;
  copy: CVCopy;
}

export interface CVCompany {
  id: string;
  label: string;
  accent: string;
  period: string;
  role: string;
  projects: CVProject[];
  highlights: string[];
}

export interface CVHeroCopy {
  title: string;
  subtitle: string;
  intro: string;
  hint: string;
  footer: string;
}

export interface CVLegendItem {
  label: string;
  color: string;
}

export interface CVData {
  heroCopy: CVHeroCopy;
  locations: CVLocation[];
  companies: CVCompany[];
  legend: CVLegendItem[];
}

export type CVArea = CVLocation | CVCompany;
