import type { LucideIcon } from 'lucide-react';

export interface NavLinkItem {
  label: string;
  href: string;
}

export interface FeatureItem {
  id: string;
  title: string;
  description: string;
  tag: string;
  icon: LucideIcon;
}

export interface WorkflowStep {
  number: string;
  id: string;
  title: string;
  summary: string;
  detail: string;
  highlights: string[];
  icon: LucideIcon;
}

export interface BenefitItem {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
}
