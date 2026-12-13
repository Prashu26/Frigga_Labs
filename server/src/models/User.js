import mongoose from 'mongoose';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function removeSensitiveFields(_document, serialized) {
  delete serialized.passwordHash;
  return serialized;
}

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must contain at least 2 characters'],
      maxlength: [80, 'Name must contain at most 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      maxlength: [254, 'Email must contain at most 254 characters'],
      match: [EMAIL_PATTERN, 'Email must be a valid address'],
      unique: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { transform: removeSensitiveFields },
    toObject: { transform: removeSensitiveFields },
  },
);

export const User = mongoose.models.User ?? mongoose.model('User', userSchema);
