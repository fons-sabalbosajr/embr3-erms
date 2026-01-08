import bcrypt from "bcrypt";

/**
 * Hash a plain password.
 * @param {string} password Plain password
 * @returns {Promise<string>} Hashed password
 */
export const hashPassword = async (password) => {
  if (!password) return null;
  const saltRounds = 10;
  return await bcrypt.hash(password, saltRounds);
};
