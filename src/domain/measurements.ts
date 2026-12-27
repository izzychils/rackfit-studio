/**
 * Every length in the domain layer is in centimetres unless a name says
 * otherwise. "Circumference" always means the full way around, never a garment
 * laid flat: subtracting a flat width from a body circumference is the classic
 * sizing bug, so the types below spell out which is which.
 */

/** Points where a body can be compared with a garment. */
export const FIT_POINTS = ['shoulder', 'chest', 'waist', 'hip', 'thigh', 'inseam'] as const;
export type FitPoint = (typeof FIT_POINTS)[number];

export const FIT_POINT_INFO: Record<FitPoint, { label: string; kind: 'circumference' | 'length'; where: string }> = {
  shoulder: { label: 'Shoulder', kind: 'length', where: 'Straight across the back, shoulder point to shoulder point' },
  chest: { label: 'Chest', kind: 'circumference', where: 'Around the fullest part, under the arms' },
  waist: { label: 'Waist', kind: 'circumference', where: 'Around the narrowest part of the torso' },
  hip: { label: 'Hip', kind: 'circumference', where: 'Around the fullest part of the seat' },
  thigh: { label: 'Thigh', kind: 'circumference', where: 'Around the top of one leg' },
  inseam: { label: 'Inseam', kind: 'length', where: 'Inside leg, crotch to floor' },
};

export type BodyMeasurements = Partial<Record<FitPoint, number>>;

export const UNITS = ['cm', 'in'] as const;
export type Unit = (typeof UNITS)[number];
export const CM_PER_INCH = 2.54;

/** Inches go to the nearest half, which is as fine as a tape measure is read. */
export const inUnit = (cm: number, unit: Unit): number =>
  unit === 'cm' ? Math.round(cm * 10) / 10 : Math.round((cm / CM_PER_INCH) * 2) / 2;

export const formatLength = (cm: number, unit: Unit): string => `${inUnit(cm, unit)} ${unit}`;

export const formatCm = (cm: number): string => formatLength(cm, 'cm');
