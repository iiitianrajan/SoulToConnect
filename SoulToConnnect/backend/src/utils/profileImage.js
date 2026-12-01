const LEGACY_PLACEHOLDERS = [
  'https://i.pravatar.cc/',
  'https://randomuser.me/',
  'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRTlVstOoQ_Q0dS2DfmLIQphbogEeKyqwELf88wG38CZg&s',
];

const sanitizeProfileImage = (value) => {
  const image = typeof value === 'string' ? value.trim() : '';
  if (!image || LEGACY_PLACEHOLDERS.some((placeholder) => image.startsWith(placeholder))) return '';
  return image;
};

module.exports = { sanitizeProfileImage };
