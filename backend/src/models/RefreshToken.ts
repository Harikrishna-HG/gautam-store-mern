import { Schema, model, type InferSchemaType } from 'mongoose';

const refreshTokenSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Only the SHA-256 of the token is stored, so a database dump cannot be
    // replayed against the API.
    tokenHash: { type: String, required: true, unique: true },
    jti: { type: String, required: true, index: true },
    userAgent: { type: String, default: '' },
    ip: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

// MongoDB removes expired documents on its own, so revocation bookkeeping does
// not need a cleanup job.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const revokeAllForUser = async (userId: string, exceptJti?: string): Promise<number> => {
  const filter: Record<string, unknown> = { user: userId, revokedAt: null };
  if (exceptJti) filter.jti = { $ne: exceptJti };
  const result = await refreshTokenModel.updateMany(filter, { $set: { revokedAt: new Date() } });
  return result.modifiedCount;
};

export type RefreshToken = InferSchemaType<typeof refreshTokenSchema>;

export const refreshTokenModel = model('RefreshToken', refreshTokenSchema);
