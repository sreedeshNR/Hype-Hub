const addressService = require("../../services/user/addressService")
const { validateAddress } = require("../../utils/validate");

// GET /addresses
const getAddresses = async (req, res,next) => {
  try {
    const addresses = await addressService.getAllAddresses( req.session.user._id );
    const success = req.session.success || null;
    req.session.success = null;
    
    res.status(200).render("user/profile/addresses", {
      title: "Addresses",
      user: req.session.user,
      addresses,
      success,
    });
  } catch (error) {
    next(error)
  }
};

const getSafeRedirect = (value) => (value === "/checkout" ? "/checkout" : "/addresses");

// GET /addresses/add
const getAddAddress = (req, res) => {
  res.status(200).render("user/profile/add-address", {
    title: "Add Address",
    user: req.session.user,
    errors: {},
    formData: {},
    redirectTo: getSafeRedirect(req.query.redirect),
  });
};

// POST /addresses/add
const postAddAddress = async (req, res,next) => {
  try {
    const {
      fullName, phone, addressLine,
      landmark, city, state,
      pincode, addressType, isDefault, redirectTo,
    } = req.body;

    const targetRedirect = getSafeRedirect(redirectTo);

    const errors = validateAddress({ fullName, phone, addressLine, city, state, pincode });
    if (Object.keys(errors).length > 0) {
      return res.status(400).render("user/profile/add-address", {
        title: "Add Address",
        user: req.session.user,
        errors,
        formData: req.body,
        redirectTo: targetRedirect,
      });
    }

    await addressService.addAddress(req.session.user._id,{
      fullName,phone,addressLine,
      landmark, city, state, pincode,
      addressType, isDefault: isDefault ? true : false,
    })

    req.session.success = "Address added successfully!";
    res.redirect(targetRedirect);

  } catch (error) {
    next(error)
  }
};


// GET /addresses/edit/:id
const getEditAddress = async (req, res,next) => {
  try {
    const targetRedirect = getSafeRedirect(req.query.redirect);
    const address = await addressService.getAddressById(
      req.params.id,
      req.session.user._id
    );

    if (!address) return res.redirect(targetRedirect);

    res.status(200).render("user/profile/edit-address", {
      title: "Edit Address",
      user: req.session.user,
      address,
      errors: {},
      redirectTo: targetRedirect,
    });
  } catch (error) {
    next(error)

  }
};

// POST /addresses/edit/:id
const postEditAddress = async (req, res,next) => {
  try {
    const {
      fullName, phone, addressLine,
      landmark, city, state,
      pincode, addressType, isDefault, redirectTo,
    } = req.body;

    const targetRedirect = getSafeRedirect(redirectTo);

    const errors = validateAddress({ fullName, phone, addressLine, city, state, pincode });
    if (Object.keys(errors).length > 0) {
      const address = await addressService.getAddressById(req.params.id, req.session.user._id);
      return res.status(400).render("user/profile/edit-address", {
        title: "Edit Address",
        user: req.session.user,
        address,
        errors,
        redirectTo: targetRedirect,
      });
    }



    await addressService.updateAddress(req.params.id, req.session.user._id, {
      fullName, phone, addressLine,
      landmark, city, state,
      pincode, addressType,
      isDefault: isDefault ? true : false,
    });

    req.session.success = "Address Updated successfully!";

    res.redirect(targetRedirect);

  } catch (error) {
    next(error)

  }
};


// POST /addresses/set-default/:id
const setDefaultAddress = async (req, res, next) => {
  try {
    const updated = await addressService.setDefaultAddress(req.params.id, req.session.user._id);
    if (!updated) {
      return res.status(404).json({ success: false, message: "Address not found." });
    }
    return res.status(200).json({ success: true, message: "Default address updated." });
  } catch (error) {
    next(error);
  }
};


// POST /addresses/delete/:id
const deleteAddress = async (req, res,next) => {
  try {
    await addressService.deleteAddress(
      req.params.id,
      req.session.user._id,
    )

    req.session.success = "Address deleted successfully"
    res.redirect("/addresses");
  } catch (error) {
    next(error)
  }
};

module.exports = {
  getAddresses,
  getAddAddress,
  postAddAddress,
  getEditAddress,
  postEditAddress,
  setDefaultAddress,
  deleteAddress,
};