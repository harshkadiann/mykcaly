import type { UnitSystem } from '../types';

export const KG_TO_LB = 2.2046226218;
export const CM_TO_IN = 1 / 2.54;

export function kgToLb(kg: number): number {
  return kg * KG_TO_LB;
}

export function lbToKg(lb: number): number {
  return lb / KG_TO_LB;
}

export function cmToInches(cm: number): number {
  return cm * CM_TO_IN;
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalIn = cmToInches(cm);
  let feet = Math.floor(totalIn / 12);
  let inches = Math.round(totalIn - feet * 12);
  if (inches === 12) {
    feet += 1;
    inches = 0;
  }
  return { feet, inches };
}

export function feetInchesToCm(feet: number, inches: number): number {
  return (feet * 12 + inches) * 2.54;
}

export function formatWeight(kg: number, unit: UnitSystem, decimals = 1): string {
  if (unit === 'imperial') {
    return `${kgToLb(kg).toFixed(decimals)} lb`;
  }
  return `${kg.toFixed(decimals)} kg`;
}

export function weightValue(kg: number, unit: UnitSystem, decimals = 1): number {
  const val = unit === 'imperial' ? kgToLb(kg) : kg;
  return Number(val.toFixed(decimals));
}

export function weightUnitLabel(unit: UnitSystem): string {
  return unit === 'imperial' ? 'lb' : 'kg';
}

export function formatHeight(cm: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    const { feet, inches } = cmToFeetInches(cm);
    return `${feet}'${inches}"`;
  }
  return `${Math.round(cm)} cm`;
}

export function formatWeightRate(kgPerWeek: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${kgToLb(kgPerWeek).toFixed(2)} lb/wk`;
  }
  return `${kgPerWeek.toFixed(2)} kg/wk`;
}

export function formatWeightDelta(kgDelta: number, unit: UnitSystem): string {
  const val = unit === 'imperial' ? kgToLb(kgDelta) : kgDelta;
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(1)} ${weightUnitLabel(unit)}`;
}
