// Same rules the database enforces in place_order(); checking here only gives the customer instant feedback.
export function validateCheckout(f, needsAddress) {
  const er = {}
  if (f.name.trim().length < 2) er.name = 'Enter your full name'
  if (!/^[6-9]\d{9}$/.test(f.phone)) er.phone = 'Enter a valid 10-digit mobile number'
  if (needsAddress) {
    if (f.address.trim().length < 5) er.address = 'Enter your full address (house no., street, area)'
    if (f.city.trim().length < 2) er.city = 'Enter your city'
    if (!f.state) er.state = 'Select your state'
    if (!/^\d{6}$/.test(f.pincode)) er.pincode = 'Enter a valid 6-digit PIN code'
  }
  return er
}
