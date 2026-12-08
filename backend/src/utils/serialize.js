// Remove secrets before sending a user object to the client.
function publicUser(user) {
  if (!user) return user;
  // eslint-disable-next-line no-unused-vars
  const { passwordHash, encryptedPrivateKey, ...rest } = user;
  return rest;
}
const fullName = (u) => (u ? `${u.firstName} ${u.lastName}` : null);
module.exports = { publicUser, fullName };
