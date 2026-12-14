const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
const productNameRegex = /^[A-Za-z0-9\s\-()'.]{3,100}$/;

const validateRegister = (data) => {
  const errors = {};

  if (!data.fullName || data.fullName.trim() === "") {
    errors.fullName = "Full name is required.";
  } else if (!/^[a-zA-Z\s]{3,50}$/.test(data.fullName.trim())) {
    errors.fullName = "Name must be 3-50 letters only.";
  }

  if (!data.email || data.email.trim() === "") {
    errors.email = "Email is required.";
  } else if (!/^[\w.-]+@[\w.-]+\.\w{2,}$/.test(data.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  if (!data.phone || data.phone.trim() === "") {
    errors.phone = "Phone number is required.";
  } else if (!/^[6-9]\d{9}$/.test(data.phone.trim())) {
    errors.phone = "Enter a valid 10-digit phone number.";
  }

  if (!data.password || data.password === "") {
    errors.password = "Password is required.";
  } else if (!strongPassword.test(data.password)) {
    errors.password = "Password must be 8+ chars with uppercase, lowercase, number and special character (@$!%*?&).";
  }

  if (!data.confirmPassword || data.confirmPassword === "") {
    errors.confirmPassword = "Confirm password is required.";
  } else if (data.password !== data.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
};

const validateLogin = (data) => {
  const errors = {};

  if (!data.email || data.email.trim() === "") {
    errors.email = "Email is required.";
  } else if (!/^[\w.-]+@[\w.-]+\.\w{2,}$/.test(data.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  if (!data.password || data.password === "") {
    errors.password = "Password is required.";
  }

  return errors;
};

const validateEditProfile = (data) => {
  const errors = {};

  if (!data.fullName || data.fullName.trim() === "") {
    errors.fullName = "Full name is required.";
  } else if (!/^[a-zA-Z\s]{3,50}$/.test(data.fullName.trim())) {
    errors.fullName = "Name must be 3-50 letters only.";
  }

  if (!data.username || data.username.trim() === "") {
    errors.username = "Username is required.";
  } else if (!/^[a-zA-Z0-9_]{3,20}$/.test(data.username.trim())) {
    errors.username = "Username must be 3-20 chars, letters/numbers/underscore only.";
  }

  if (data.phone && data.phone.trim() !== "") {
    if (!/^[6-9]\d{9}$/.test(data.phone.trim())) {
      errors.phone = "Enter a valid 10-digit phone number.";
    }
  }

  return errors;
};

const validateAddress = (data)=>{
  const errors = {};

  if(!data.fullName || data.fullName.trim() === ""){
    errors.fullName = "Full Name is required."

  }else if(!/^[a-zA-Z\s]{3,50}$/.test(data.fullName.trim())){
    errors.fullName = "Name must be 3-50 letters only."
  }

  if(!data.phone || data.phone.trim() === ""){
    errors.phone = "Phone number is required."
  }else if(!/^[6-9]\d{9}$/.test(data.phone.trim())){
    errors.phone = "Enter a vaild 10-digit mobile number."
  }

  if(!data.addressLine || data.addressLine.trim() === ""){
    errors.addressLine = "Address line is required."
  }else if(data.addressLine.trim().length < 10){
    errors.addressLine = "Address must be at least 10 characters."
  }

  if(!data.city || data.city.trim() === ""){
    errors.city = "City is required."
  }else if(!/^[a-zA-Z\s]{2,50}$/.test(data.city.trim())){
    errors.city = "Enter a vaild city name."
  }

  if(!data.state || data.state.trim() === ""){
    errors.state = "State is required."
  }else if(!/^[a-zA-Z\s]{2,50}$/.test(data.state.trim())){
    errors.state = "Enter a vaild state name."
  }

  if(!data.pincode || data.pincode.trim() === ""){
    errors.pincode = "Pincode is required.";
  }else if(!/^[1-9][0-9]{5}$/.test(data.pincode.toString().trim())){
    errors.pincode = "Enter a vaild 6-digit pincode"
  }

  return errors
}

const validateChangePassword = (data) => {
  const errors = {};

  if (!data.currentPassword || data.currentPassword === "") {
    errors.currentPassword = "Current password is required.";
  }

  if (!data.newPassword || data.newPassword === "") {
    errors.newPassword = "New password is required.";
  } else if (!strongPassword.test(data.newPassword)) {
    errors.newPassword = "Password must be 8+ chars with uppercase, lowercase, number and special character.";
  }

  if (!data.confirmPassword || data.confirmPassword === "") {
    errors.confirmPassword = "Confirm password is required.";
  } else if (data.newPassword !== data.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
};

const validateResetPassword = (data) => {
  const errors = {};

  if (!data.newPassword || data.newPassword === "") {
    errors.newPassword = "Password is required.";
  } else if (!strongPassword.test(data.newPassword)) {
    errors.newPassword = "Password must be 8+ chars with uppercase, lowercase, number and special character.";
  }

  if (!data.confirmPassword || data.confirmPassword === "") {
    errors.confirmPassword = "Confirm password is required.";
  } else if (data.newPassword !== data.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
};

const validateCategory = (data)=>{
  const errors = {};

  if(!data.name || data.name.trim() === ""){
    errors.name = "Category name is required.";
  }else if(!/^[A-Za-z\s]{3,50}$/.test(data.name.trim())){
    errors.name = "Category name must be 3-50 characters and contain only letters and space.";
  }


  if(data.description && data.description.trim().length > 200){
    errors.description = "Description cannot exceed 200 characters."
  }

  return errors;
}


const validateBrand = (data)=>{

  const errors = {};

  if(!data.name || data.name.trim() === ""){
    errors.name = "Brand name is required.";
  }else if(!/^[A-Za-z0-9\s\-&']{2,50}$/.test(data.name.trim())){
    errors.name = "Brand name must be 2-50 characters and contain only valid characters.";
  }

  if(data.description && data.description.trim().length > 200){
    errors.description = "Description cannot exceed 200 characters.";
  }

  return errors;
}


const validateProduct = (data)=>{
  const errors = {}
  const productNameRegex = /^[A-Za-z0-9\s\-()'.]{3,100}$/;  

  if(!data.productName || data.productName.trim() === ""){
    errors.productName = "Product name is required."
  }else if(!productNameRegex.test(data.productName.trim())){
    errors.productName = "Product name can only contains letters, numbers, spaces, hyphens, apostrophes,and parentheses."
  }

  if(!data.categoryId || data.categoryId.trim() === ""){
    errors.categoryId = "Category is required.";
  }

  if(!data.brandId || data.brandId.trim() === ""){
    errors.brandId = "Brand is required."
  }

  if(!data.gender || data.gender.trim() === ""){
    errors.gender = "Gender is required."
  }else if(!["MEN", "WOMEN", "UNISEX"].includes(data.gender.toUpperCase())){
    errors.gender = "Invaild gender selected."
  }

  if(!data.description || data.description.trim() === ""){
    errors.description = "Description is required."
  }else if(data.description.trim().length > 500){
    errors.description = "Description cannot exceed 500 characters."
  }

  if (data.taxRate === undefined || data.taxRate === null || String(data.taxRate).trim() === "") {
    errors.taxRate = "Tax percentage is required.";
  } else {
    const taxNum = Number(data.taxRate);
    if (isNaN(taxNum) || taxNum < 0 || taxNum > 100) {
      errors.taxRate = "Tax percentage must be between 0 and 100.";
    }
  }

  return errors;
}


const validateVariant = (data) => {
  const errors = {};

  if(!data.color || data.color.trim() === ""){
    errors.color = "Color is required.";
  }

  if(data.regularPrice === undefined || data.regularPrice === "" || Number(data.regularPrice) <= 0){
      errors.regularPrice = "Regular price must be greater than 0.";
  }

  if(data.salePrice === undefined || data.salePrice === "" || Number(data.salePrice) <= 0){
    errors.salePrice = "Sale price must be greater than 0.";
  }

  if(Number(data.salePrice) > Number(data.regularPrice)){
    errors.salePrice = "Sale price cannot be greater than regular price.";
  }

  if(!Array.isArray(data.sizes) || data.sizes.length === 0){
    errors.sizes = "Add at least one size.";
  } else {
    // Check for empty, NaN, out-of-bounds sizes (30-50), and negative quantities
    const invalidSize = data.sizes.some(s =>
      s.size === "" || 
      isNaN(s.size) || 
      Number(s.size) < 30 ||  // Stops sizes like 1 or -5
      Number(s.size) > 50 ||  // Stops sizes like 99
      s.quantity === "" || 
      isNaN(s.quantity) || 
      Number(s.quantity) < 0  // Stops negative stock
    );

    const seenSizes = new Set();
    const duplicateSizes = new Set();
    for (const s of data.sizes) {
      if (s.size !== "" && !isNaN(s.size)) {
        const sizeNum = Number(s.size);
        if (seenSizes.has(sizeNum)) {
          duplicateSizes.add(sizeNum);
        } else {
          seenSizes.add(sizeNum);
        }
      }
    }

    if (invalidSize && duplicateSizes.size > 0) {
      errors.sizes = `Sizes must be valid EU sizes (30-50), quantity cannot be negative, and duplicate sizes (${[...duplicateSizes].join(", ")}) are not allowed.`;
    } else if (invalidSize) {
      // Fixed the typo: 'errors.size' is now 'errors.sizes' to match your EJS perfectly!
      errors.sizes = "Sizes must be valid EU sizes (30-50) and quantity cannot be negative.";
    } else if (duplicateSizes.size > 0) {
      errors.sizes = `Duplicate size(s) are not allowed (${[...duplicateSizes].join(", ")}). Each size can only be added once.`;
    }
  }

  if(!data.images || !Array.isArray(data.images) || data.images.length < 3){
    errors.images = "You must upload a minimum of 3 images.";
  }

  return errors;
}

const validateOrderReason = (reason, { required = true, label = "Reason" } = {}) => {
  const cleanReason = typeof reason === "string" ? reason.trim().replace(/\s+/g, " ") : "";

  if (!cleanReason) {
    if (required) {
      return { valid: false, cleanReason, message: `${label} is required.` };
    }
    return { valid: true, cleanReason: "", message: "" };
  }

  if (cleanReason.length < 10) {
    return {
      valid: false,
      cleanReason,
      message: `${label} must be at least 10 characters long.`,
    };
  }

  if (cleanReason.length > 300) {
    return {
      valid: false,
      cleanReason,
      message: `${label} cannot exceed 300 characters.`,
    };
  }

  if (/(.)\1{4,}/i.test(cleanReason)) {
    return {
      valid: false,
      cleanReason,
      message: `Please enter a genuine ${label.toLowerCase()} without repeated characters.`,
    };
  }

  const realWords = cleanReason.split(" ").filter((word) => /[a-zA-Z]{2,}/.test(word));
  if (realWords.length < 2) {
    return {
      valid: false,
      cleanReason,
      message: `Please enter a clear ${label.toLowerCase()} with at least 2 words.`,
    };
  }

  return { valid: true, cleanReason, message: "" };
};

const validateReturnReason = (reason) =>
  validateOrderReason(reason, { required: true, label: "Return reason" });

const validateCancelReason = (reason) =>
  validateOrderReason(reason, { required: false, label: "Cancellation reason" });

const validateCoupon = (data) => {
  const errors = {};
  const code = typeof data.code === "string" ? data.code.trim().toUpperCase() : "";

  if (!code) {
    errors.code = "Coupon code is required.";
  } else if (!/^[A-Z0-9_-]{3,20}$/.test(code)) {
    errors.code = "Code must be 3-20 uppercase letters, numbers, hyphens, or underscores.";
  }

  const discountType = data.discountType;
  if (!["PERCENTAGE", "FLAT"].includes(discountType)) {
    errors.discountType = "Select a valid discount type.";
  }

  const discountValue = Number(data.discountValue);
  if (isNaN(discountValue) || discountValue <= 0) {
    errors.discountValue = "Discount value must be greater than 0.";
  } else if (discountType === "PERCENTAGE" && discountValue > 90) {
    errors.discountValue = "Percentage discount cannot exceed 90%.";
  }

  const maxDiscount = Number(data.maxDiscount || 0);
  if (isNaN(maxDiscount) || maxDiscount < 0) {
    errors.maxDiscount = "Max discount cannot be negative.";
  }

  const minPurchase = Number(data.minPurchase || 0);
  if (isNaN(minPurchase) || minPurchase < 0) {
    errors.minPurchase = "Minimum purchase cannot be negative.";
  }

  const usageLimit = Number(data.usageLimit || 0);
  if (isNaN(usageLimit) || usageLimit < 0) {
    errors.usageLimit = "Usage limit cannot be negative.";
  }

  if (minPurchase > 0 && discountType === "FLAT" && discountValue >= minPurchase) {
    errors.discountValue = "Flat discount must be less than minimum purchase amount.";
  }

  if (!data.expiryDate) {
    errors.expiryDate = "Expiry date is required.";
  } else {
    const exp = new Date(data.expiryDate + "T23:59:59");
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    if (isNaN(exp.getTime())) {
      errors.expiryDate = "Enter a valid expiry date.";
    } else if (exp < todayStart) {
      errors.expiryDate = "Expiry date cannot be in the past.";
    }
  }

  return errors;
};

const validateOffer = (data) => {
  const errors = {};
  const title = typeof data.title === "string" ? data.title.trim() : "";

  if (!title || title.length < 3 || title.length > 80) {
    errors.title = "Offer title must be between 3 and 80 characters.";
  }

  if (!["PRODUCT", "CATEGORY"].includes(data.offerType)) {
    errors.offerType = "Select Product or Category offer type.";
  }

  if (data.offerType === "PRODUCT" && (!data.productId || !/^[a-fA-F0-9]{24}$/.test(String(data.productId)))) {
    errors.productId = "Please select a valid product.";
  }

  if (data.offerType === "CATEGORY" && (!data.categoryId || !/^[a-fA-F0-9]{24}$/.test(String(data.categoryId)))) {
    errors.categoryId = "Please select a valid category.";
  }

  const pct = Number(data.discountPercentage);
  if (isNaN(pct) || pct < 1 || pct > 90) {
    errors.discountPercentage = "Discount percentage must be between 1% and 90%.";
  }

  if (!data.startDate) {
    errors.startDate = "Start date is required.";
  }

  if (!data.expiryDate) {
    errors.expiryDate = "Expiry date is required.";
  } else if (data.startDate) {
    const start = new Date(data.startDate + "T00:00:00");
    const exp = new Date(data.expiryDate + "T23:59:59");
    if (isNaN(start.getTime()) || isNaN(exp.getTime())) {
      errors.expiryDate = "Enter valid start and expiry dates.";
    } else if (exp < start) {
      errors.expiryDate = "Expiry date must be on or after start date.";
    }
  }

  return errors;
};

module.exports = {
  validateRegister,
  validateLogin,
  validateEditProfile,
  validateAddress,
  validateChangePassword,
  validateResetPassword,
  validateCategory,
  validateBrand,
  validateProduct,
  validateVariant,
  validateReturnReason,
  validateCancelReason,
  validateCoupon,
  validateOffer,
};