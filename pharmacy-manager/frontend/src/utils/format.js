export const ERR_MAP = {
  name_required: ['নাম লিখুন', 'Enter your full name'],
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
  email_required: ['ইমেইল ঠিকানা লিখুন', 'Enter your email address'],
  invalid_email: ['সঠিক ইমেইল ঠিকানা দিন', 'Enter a valid email address'],
  password_required: ['পাসওয়ার্ড লিখুন', 'Enter your password'],
  password_too_short: ['পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে', 'Password must be at least 6 characters'],
  passwords_mismatch: ['পাসওয়ার্ড দুটি মিলছে না', 'Passwords do not match'],
  email_exists: ['এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট তৈরি করা আছে', 'An account with this email already exists'],
  invalid_credentials: ['ইমেইল বা পাসওয়ার্ড সঠিক নয়', 'Invalid email or password'],
  google_account_only: ['এই অ্যাকাউন্টটি Google দিয়ে তৈরি — Google দিয়ে সাইন ইন করুন', 'This account uses Google Sign-In. Please continue with Google'],
  google_not_configured: ['সার্ভারে GOOGLE_CLIENT_ID কনফিগার করা নেই', 'Google Sign-In is not configured on the server yet (GOOGLE_CLIENT_ID missing)'],
  google_auth_failed: ['Google যাচাইকরণ ব্যর্থ হয়েছে, আবার চেষ্টা করুন', 'Google verification failed, please try again'],
  account_not_found: ['এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি', 'No account found with this email'],
  invalid_reset_code: ['রিসেট কোডটি ভুল অথবা মেয়াদোত্তীর্ণ', 'Invalid or expired reset code'],
  smtp_not_configured: ['ইমেইল সার্ভার (SMTP) কনফিগার করা নেই; অ্যাডমিনের সাথে যোগাযোগ করুন', 'Email service (SMTP) is not configured yet'],
  email_send_failed: ['রিসেট কোড পাঠানো যায়নি, আবার চেষ্টা করুন', 'Failed to send reset code email'],
  unauthorized: ['সেশনের মেয়াদ শেষ হয়েছে, আবার লগইন করুন', 'Session expired, please sign in again'],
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
