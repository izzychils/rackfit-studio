import { wardrobe } from '@/content';

/** Whether this site has a 3D shape for a product. */
export const hasShape = (id: string): boolean => wardrobe.find(id) !== undefined;
