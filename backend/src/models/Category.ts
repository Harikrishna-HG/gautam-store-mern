import { Schema, model, type InferSchemaType } from 'mongoose';

const categorySchema = new Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers and dashes'],
    },
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      maxlength: 60,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    image: {
      type: String,
      trim: true,
      default: '',
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_d, ret: Record<string, unknown>) => {
        delete ret._id;
        return ret;
      },
    },
  },
);

categorySchema.index({ displayOrder: 1, name: 1 });

export type Category = InferSchemaType<typeof categorySchema>;

export const CategoryModel = model('Category', categorySchema);
