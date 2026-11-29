export const ERR_MAP = {
  name_required: ['ওষুধের নাম লিখুন', 'Enter the medicine name'],
  expiry_required: ['মেয়াদের তারিখ দিন', 'Enter the expiry date'],
  qty_invalid: ['সংখ্যা লিখুন', 'Enter the quantity'],
  price_invalid: ['বিক্রির দাম লিখুন', 'Enter the sell price'],
  expired: ['এই ওষুধের মেয়াদ শেষ হয়ে গেছে', 'This date is already past'],
  stock_low: ['স্টকে এর বেশি নেই', 'Not enough in stock'],
  empty_cart: ['আগে ওষুধ যোগ করুন', 'Add a medicine first'],
  name_exists: ['এই নামে আরেকটি ওষুধ আছে', 'Another medicine has this name'],
  supplier_name_required: ['সরবরাহকারীর নাম লিখুন', 'Enter the supplier name'],
  supplier_exists: ['এই নামে আরেকজন সরবরাহকারী আছে', 'A supplier with this name already exists'],
  supplier_not_found: ['সরবরাহকারী পাওয়া যায়নি', 'Supplier not found'],
  not_found: ['তথ্য পাওয়া যায়নি', 'Record not found'],
};

export const money = (n) => {
  const num = Math.round((Number(n) || 0) * 100) / 100;
  return '৳' + num.toLocaleString();
};

export const compactMoney = (n) => {
  const val = Number(n) || 0;
  if (val >= 100000) return `৳${(val / 100000).toFixed(2)}L`;
  if (val >= 1000) return `৳${(val / 1000).toFixed(1)}K`;
  return money(val);
};

export const isoDate = (d = new Date()) => d.toISOString().slice(0, 10);

export const offsetIsoDate = (daysDelta) => {
  const d = new Date();
  d.setDate(d.getDate() + daysDelta);
  return isoDate(d);
};

export const getGreeting = (t) => {
  const hour = new Date().getHours();
  if (hour < 12) return t('শুভ সকাল, স্বাগতম', 'Good Morning, Welcome Back');
  if (hour < 17) return t('শুভ অপরাহ্ণ, স্বাগতম', 'Good Afternoon, Welcome Back');
  return t('শুভ সন্ধ্যা, স্বাগতম', 'Good Evening, Welcome Back');
};
