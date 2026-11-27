import {
  BatteryCharging,
  Brain,
  CalendarCheck,
  ClipboardList,
  Clock,
  Compass,
  HeartHandshake,
  Leaf,
  LineChart,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Utensils,
} from 'lucide-react';
import type {
  BenefitItem,
  FeatureItem,
  NavLinkItem,
  WorkflowStep,
} from '../types/landing';

export const NAV_LINKS: NavLinkItem[] = [
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Benefits', href: '#benefits' },
];

export const FEATURES: FeatureItem[] = [
  {
    id: 'meal-guidance',
    title: 'Personalized Meal Guidance',
    description:
      'Receive structured meal ideas shaped around your dietary preferences, cooking time, and everyday routine.',
    tag: 'Tailored Planning',
    icon: Utensils,
  },
  {
    id: 'ai-insights',
    title: 'Clear Nutrient Breakdown',
    description:
      'Understand protein, fiber, carbohydrates, and healthy fats in plain language without overwhelming spreadsheets.',
    tag: 'Smart Clarity',
    icon: Brain,
  },
  {
    id: 'adaptive-preferences',
    title: 'Dietary Flexibility',
    description:
      'Adjust seamlessly for vegetarian, high-protein, gluten-free, or budget-conscious preferences whenever life shifts.',
    tag: 'Adaptable',
    icon: SlidersHorizontal,
  },
  {
    id: 'balance-tracking',
    title: 'Balanced Habit Focus',
    description:
      'Spot patterns in energy, hydration, and meal timing so your daily nutrition supports long-term consistency.',
    tag: 'Consistency',
    icon: LineChart,
  },
  {
    id: 'practical-prep',
    title: 'Time-Aware Suggestions',
    description:
      'Choose quick weekday breakfasts and simple prep-friendly dinners designed for real schedules.',
    tag: 'Practical',
    icon: Clock,
  },
  {
    id: 'grounded-approach',
    title: 'Thoughtful Guardrails',
    description:
      'Built around balanced whole-food principles and transparent recommendations rather than extreme restrictions.',
    tag: 'Sustainable',
    icon: ShieldCheck,
  },
];

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    number: '01',
    id: 'share-preferences',
    title: 'Share Your Goals & Preferences',
    summary:
      'Outline your dietary needs, favorite ingredients, allergies, and daily schedule in a calm, guided flow.',
    detail:
      'Start with what matters to you—whether that is steady afternoon energy, higher plant fiber, or simpler weeknight dinners. No rigid calorie obsession required.',
    highlights: [
      'Select dietary styles and foods you avoid',
      'Set realistic cooking time and meal frequency',
      'Define your primary wellness focus',
    ],
    icon: ClipboardList,
  },
  {
    number: '02',
    id: 'tailored-guidance',
    title: 'Receive Tailored Nutrition Guidance',
    summary:
      'NutriMate AI organizes balanced meal structures and clear nutrient insights tailored to your profile.',
    detail:
      'Each suggestion pairs practical ingredients with transparent reasoning—showing how meals balance protein, complex carbs, fats, and micronutrients.',
    highlights: [
      'Balanced breakfast, lunch, dinner, and snack ideas',
      'Easy ingredient swaps when your pantry changes',
      'Plain-language explanation of nutrient balance',
    ],
    icon: Sparkles,
  },
  {
    number: '03',
    id: 'build-routines',
    title: 'Build Sustainable Daily Routines',
    summary:
      'Refine your weekly rhythm over time with flexible adjustments that grow with your habits.',
    detail:
      'Nutrition works best when it fits your real life. Adapt portions, rotate favorites, and keep steady momentum without starting over every Monday.',
    highlights: [
      'Flexible daily adjustments for busy days',
      'Focus on repeatable, stress-free habits',
      'Clear next steps without guilt or clutter',
    ],
    icon: CalendarCheck,
  },
];

export const BENEFITS: BenefitItem[] = [
  {
    id: 'less-guesswork',
    title: 'Less Decision Fatigue',
    description:
      'Replace daily "what should I eat?" stress with calm, structured options aligned to your goals.',
    icon: Compass,
  },
  {
    id: 'sustainable-habits',
    title: 'Built for Real Life, Not Crash Diets',
    description:
      'Encourage steady, enjoyable eating patterns you can maintain across busy workweeks and weekends.',
    icon: Leaf,
  },
  {
    id: 'steady-energy',
    title: 'Balanced Energy Through the Day',
    description:
      'Combine protein, fiber, and wholesome fats thoughtfully to help avoid mid-afternoon energy crashes.',
    icon: BatteryCharging,
  },
  {
    id: 'supportive-tone',
    title: 'Supportive, Judgment-Free Guidance',
    description:
      'Designed as a calm companion that helps you make informed choices—never strict or punitive.',
    icon: HeartHandshake,
  },
];
