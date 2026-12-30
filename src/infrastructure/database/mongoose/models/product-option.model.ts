import { Schema, model } from 'mongoose';

const productOptionSchema = new Schema(
  {
    name: { type: String, required: true },
    nameKey: { type: String, required: true, unique: true, index: true },
    sortOrder: { type: Number, required: true, default: 0, index: true },
  },
  { timestamps: true },
);

export const ProductAudienceModel = model(
  'ProductAudience',
  productOptionSchema.clone().set('collection', 'product_audiences'),
);

export const ProductThemeModel = model(
  'ProductTheme',
  productOptionSchema.clone().set('collection', 'product_themes'),
);
