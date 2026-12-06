export const PETSHOP_PERMISSIONS = [
  'petshop.inventory.read',
  'petshop.product.manage',
  'petshop.receipt.create',
  'petshop.stock.adjust',
  'petshop.sale.create',
  'petshop.sale.read',
  'petshop.sale.cancel',
  'petshop.metrics.read',
] as const;
export type PetshopPermission = (typeof PETSHOP_PERMISSIONS)[number];
