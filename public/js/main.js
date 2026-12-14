// Password Toggle
function togglePassword(id) {
  const input = document.getElementById(id);
  const icon = document.getElementById(id + "-icon");

  if (!input || !icon) return;

  if (input.type === "password") {
    input.type = "text";
    icon.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"
        fill="none" viewBox="0 0 24 24" stroke="currentColor"
        style="pointer-events:none;">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M13.875 18.825A10.05 10.05 0 0112 19c-4.477 0-8.268-2.943-9.542-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"/>
      </svg>
    `;
  } else {
    input.type = "password";
    icon.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"
        fill="none" viewBox="0 0 24 24" stroke="currentColor"
        style="pointer-events:none;">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.477 0 8.268 2.943 9.542 7-1.274 4.057-5.065 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
      </svg>
    `;
  }
}


// Custom Alert Box
const CustomAlert = {
  init() {
    const overlay = document.createElement("div");
    overlay.id = "alert-overlay";

    overlay.style.cssText = `
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.7);
      z-index: 99998;
      align-items: center;
      justify-content: center;
    `;

    const box = document.createElement("div");
    box.id = "alert-box";

    box.style.cssText = `
      background: #1a1a1a;
      border: 1px solid #333;
      border-radius: 12px;
      padding: 30px;
      width: 360px;
      text-align: center;
    `;

    box.innerHTML = `
      <div id="alert-icon"
        style="font-size: 36px; margin-bottom: 12px;"></div>

      <h3 id="alert-title"
        style="font-size: 18px; font-weight: 900;
        margin-bottom: 8px; color: #ffffff;"></h3>

      <p id="alert-message"
        style="font-size: 13px; color: #aaaaaa;
        margin-bottom: 24px; line-height: 1.6;"></p>

      <div id="alert-buttons"
        style="display: flex; gap: 10px;
        justify-content: center;"></div>
    `;

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    this.overlay = overlay;
  },

  show({
    icon = "⚠️",
    title = "Alert",
    message = "",
    type = "info",
    onConfirm = null,
    onCancel = null,
    confirmText = "OK",
    cancelText = "Cancel"
  }) {
    if (!this.overlay) this.init();

    document.getElementById("alert-icon").textContent = icon;
    document.getElementById("alert-title").textContent = title;
    document.getElementById("alert-message").textContent = message;

    const buttons = document.getElementById("alert-buttons");
    buttons.innerHTML = "";

    const confirmBtn = document.createElement("button");

    confirmBtn.textContent = confirmText;

    confirmBtn.style.cssText = `
      padding: 10px 24px;
      background: #ff6b35;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      letter-spacing: 1px;
    `;

    confirmBtn.onclick = () => {
      this.hide();

      if (onConfirm) {
        onConfirm();
      }
    };

    buttons.appendChild(confirmBtn);

    if (onCancel !== null) {
      const cancelBtn = document.createElement("button");

      cancelBtn.textContent = cancelText;

      cancelBtn.style.cssText = `
        padding: 10px 24px;
        background: #1a1a1a;
        color: #aaaaaa;
        border: 1px solid #333;
        border-radius: 8px;
        font-size: 13px;
        cursor: pointer;
      `;

      cancelBtn.onclick = () => {
        this.hide();

        if (onCancel) {
          onCancel();
        }
      };

      buttons.appendChild(cancelBtn);
    }

    this.overlay.style.display = "flex";
  },

  hide() {
    if (this.overlay) {
      this.overlay.style.display = "none";
    }
  },

  confirm({
    icon,
    title,
    message,
    confirmText,
    cancelText,
    onConfirm,
    onCancel
  }) {
    this.show({
      icon,
      title,
      message,
      confirmText,
      cancelText,
      onConfirm,
      onCancel
    });
  }
};


document.addEventListener("DOMContentLoaded", () => {
  CustomAlert.init();
});


document.addEventListener("DOMContentLoaded", () => {
  const messages = document.querySelectorAll(
    ".success-msg, .error-msg, .alert-success, .field-error:not(#sizeError):not(#imageError):not(#brandImageError):not(#categoryImageError)"
  );

  messages.forEach((msg) => {
    if (msg.closest(".cart-item") || ["cart-error", "checkoutError"].includes(msg.id)) {
      return;
    }

    if (!msg.textContent || !msg.textContent.trim()) {
      msg.remove();
      return;
    }

    if (msg.dataset.autoHideBound) return;
    msg.dataset.autoHideBound = "1";

    setTimeout(() => {
      msg.style.transition = "opacity 0.5s";
      msg.style.opacity = "0";

      setTimeout(() => {
        msg.remove();
      }, 500);
    }, 4000);
  });
});


// Frontend Form Validation
document.addEventListener("DOMContentLoaded", () => {

  const registerForm = document.getElementById("registerForm");

  if (registerForm) {

    registerForm.addEventListener("submit", (e) => {

      let valid = true;

      clearErrors();

      const fullName =
        document.getElementById("fullname").value.trim();

      const username =
        document.getElementById("username").value.trim();

      const email =
        document.getElementById("email").value.trim();

      const phone =
        document.getElementById("phone").value.trim();

      const password =
        document.getElementById("password").value;


      if (!fullName) {

        showError(
          "fullName",
          "Full name is required."
        );

        valid = false;

      } else if (!/^[a-zA-Z\s]{3,50}$/.test(fullName)) {

        showError(
          "fullName",
          "Name must be 3-50 letters only."
        );

        valid = false;
      }


      if (!username) {

        showError(
          "username",
          "username is required."
        );

        valid = false;

      } else if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {

        showError(
          "username",
          "Username must be 3-20 chars, letters/numbers/underscore only."
        );

        valid = false;
      }


      if (!email) {

        showError(
          "email",
          "Email is required."
        );

        valid = false;

      } else if (!/^[\w.-]+@[\w.-]+\.\w{2,}$/.test(email)) {

        showError(
          "email",
          "Enter a valid email address."
        );

        valid = false;
      }


      if (!phone) {

        showError(
          "phone",
          "Phone number is required"
        );

        valid = false;

      } else if (!/^\d{10}$/.test(phone)) {

        showError(
          "phone",
          "Enter a valid 10-digit phone number."
        );

        valid = false;
      }


      const strongPassword =
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;


      if (!password) {

        showError(
          "password",
          "Password is required."
        );

        valid = false;

      } else if (!strongPassword.test(password)) {

        showError(
          "password",
          "Password must be 8+ chars with uppercase, lowercase, number and special character"
        );

        valid = false;
      }


      if (!valid) {
        e.preventDefault();
      }

    });

  }


  // Login Form
  const loginForm = document.getElementById("loginForm");

  if (loginForm) {

    loginForm.addEventListener("submit", (e) => {

      let valid = true;

      clearErrors();


      const email =
        document.getElementById("email").value.trim();

      const password =
        document.getElementById("password").value;


      if (!email) {

        showError(
          "email",
          "Email is required"
        );

        valid = false;

      } else if (!/^[\w.-]+@[\w.-]+\.\w{2,}$/.test(email)) {

        showError(
          "email",
          "Enter a valid email address"
        );

        valid = false;
      }


      if (!password) {

        showError(
          "password",
          "Password is required"
        );

        valid = false;
      }


      if (!valid) {

        e.preventDefault();

        Loader.finish();
      }

    });

  }

});


function showError(fieldId, message) {

  const field =
    document.getElementById(fieldId);

  if (!field) return;


  const group =
    field.closest(".form-group") ||
    field.parentElement;


  let error =
    group.querySelector(".fe-error");


  if (!error) {

    error =
      document.createElement("span");

    error.className =
      "fe-error field-error";

    group.appendChild(error);
  }


  error.textContent = message;
  error.style.opacity = "1";

  field.style.borderColor = "#ff4444";


  setTimeout(() => {

    if (error && error.parentElement) {

      error.style.transition =
        "opacity 0.5s ease";

      error.style.opacity = "0";


      setTimeout(() => {

        if (error && error.parentElement) {
          error.remove();
        }

        field.style.borderColor = "";

      }, 500);

    }

  }, 4000);


  field.addEventListener(
    "input",
    function clearOnType() {

      if (error && error.parentElement) {
        error.remove();
      }

      field.style.borderColor = "";

      field.removeEventListener(
        "input",
        clearOnType
      );

    }
  );
}


function clearErrors() {

  document
    .querySelectorAll(".fe-error")
    .forEach(e => e.remove());

  document
    .querySelectorAll("input")
    .forEach(i => {
      i.style.borderColor = "";
    });
}


document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("loginForm");
  if (!loginForm) return;

  setTimeout(() => {
    const emailField = loginForm.querySelector("#email");
    const passwordField = loginForm.querySelector("#password");

    if (emailField && emailField.value) {
      emailField.value = "";
    }

    if (passwordField && passwordField.value) {
      passwordField.value = "";
    }
  }, 100);
});


// ======================================================
// PRODUCT PAGE LOGIC
// ======================================================


// Generate Slug
function generateSlug(name) {

  const slug =
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-");


  const slugInput =
    document.getElementById("productSlug");


  if (slugInput) {
    slugInput.value = slug;
  }

}


// Add Size Row
function addSizeRow() {

  const container =
    document.getElementById("sizeContainer");


  if (!container) return;


  const row =
    document.createElement("div");


  row.className = "size-row";


  row.style =
    "display: flex; gap: 15px; margin-bottom: 10px; align-items: center;";


  row.innerHTML = `
    <input
      type="number"
      name="size"
      placeholder="Size (EU)"
      style="width: 120px;"
      min="30"
      max="50"
    >

    <input
      type="number"
      name="quantity"
      placeholder="Qty"
      style="width: 120px;"
      min="0"
    >

    <button
      type="button"
      class="btn-cancel"
      onclick="removeSizeRow(this)"
      style="padding: 8px 12px;"
    >
      ✕
    </button>
  `;


  container.appendChild(row);
}


// Validate duplicate EU sizes across rows
function validateDuplicateSizes() {
  const sizeInputs = document.querySelectorAll('#sizeContainer input[name="size"]');
  const sizeError = document.getElementById("sizeError");
  const sizeMap = new Map();
  const duplicateValues = new Set();

  sizeInputs.forEach((input) => {
    if (input.dataset.duplicateError === "true") {
      input.style.borderColor = "";
      delete input.dataset.duplicateError;
    }

    const raw = input.value.trim();
    if (raw === "") return;

    const num = Number(raw);
    if (isNaN(num)) return;

    if (!sizeMap.has(num)) {
      sizeMap.set(num, [input]);
    } else {
      sizeMap.get(num).push(input);
      duplicateValues.add(num);
    }
  });

  duplicateValues.forEach((num) => {
    sizeMap.get(num).forEach((input) => {
      input.style.borderColor = "#ff4444";
      input.dataset.duplicateError = "true";
    });
  });

  if (sizeError) {
    if (duplicateValues.size > 0) {
      sizeError.textContent = `Duplicate size(s) are not allowed (${[...duplicateValues].join(", ")}). Each size can only be added once.`;
      sizeError.dataset.duplicateError = "true";
    } else if (sizeError.dataset.duplicateError === "true") {
      sizeError.textContent = "";
      delete sizeError.dataset.duplicateError;
    }
  }

  return [...duplicateValues];
}


document.addEventListener("DOMContentLoaded", () => {
  const sizeContainer = document.getElementById("sizeContainer");
  if (sizeContainer) {
    sizeContainer.addEventListener("input", (e) => {
      if (e.target && e.target.name === "size") {
        validateDuplicateSizes();
      }
    });
  }
});


// Remove Size Row
function removeSizeRow(btn) {

  const row =
    btn.parentElement;


  const sizeError =
    document.getElementById("sizeError");


  if (
    document.querySelectorAll(".size-row").length > 1
  ) {

    row.remove();

    if (sizeError) {
      sizeError.textContent = "";
      delete sizeError.dataset.duplicateError;
    }

    validateDuplicateSizes();

  } else {

    if (sizeError) {
      sizeError.textContent =
        "You must have at least one size row.";
      delete sizeError.dataset.duplicateError;
    }

  }

}


// ======================================================
// IMAGE CROPPER
// ======================================================

let cropper = null;

let currentUploadBox = null;

let croppedFiles = new Map();


function triggerFileInput(boxId) {

  const fileInput =
    document.getElementById(
      `rawFile-${boxId}`
    );


  if (fileInput) {
    fileInput.click();
  }

}


function openCropper(event, boxId) {

  const file =
    event.target.files[0];


  if (!file) return;


  currentUploadBox = boxId;


  const reader =
    new FileReader();


  reader.onload = function (e) {

    const cropperImage =
      document.getElementById(
        "cropperImage"
      );


    const cropperModal =
      document.getElementById(
        "cropperModal"
      );


    cropperImage.src =
      e.target.result;


    cropperModal.style.display =
      "flex";


    if (cropper) {
      cropper.destroy();
    }


    cropper =
      new Cropper(
        cropperImage,
        {
          aspectRatio: 1,
          viewMode: 2,
          background: false
        }
      );

  };


  reader.readAsDataURL(file);


  // Clear input so the same image
  // can be selected again later.
  event.target.value = "";

}


function closeCropperModal() {

  const modal =
    document.getElementById(
      "cropperModal"
    );


  if (modal) {
    modal.style.display = "none";
  }


  if (cropper) {

    cropper.destroy();

    cropper = null;
  }

}


function confirmCrop() {

  if (!cropper) return;


  cropper
    .getCroppedCanvas({
      width: 800,
      height: 800
    })
    .toBlob((blob) => {

      if (!blob) {
        console.error(
          "Could not create cropped image."
        );

        return;
      }


      const fileName =
        `cropped-img-${currentUploadBox}-${Date.now()}.png`;


      const file =
        new File(
          [blob],
          fileName,
          {
            type: "image/png"
          }
        );


      // Store cropped file
      // against its image box.
      croppedFiles.set(
        currentUploadBox,
        file
      );


      const preview =
        document.getElementById(
          `preview-${currentUploadBox}`
        );


      const plus =
        document.getElementById(
          `plus-${currentUploadBox}`
        );


      const box =
        document.getElementById(
          `box-${currentUploadBox}`
        );


      const previewUrl =
        URL.createObjectURL(blob);


      if (preview) {

        preview.src =
          previewUrl;

        preview.style.display =
          "block";
      }


      if (plus) {
        plus.style.display =
          "none";
      }


      if (box) {
        box.classList.add(
          "has-image"
        );
      }


      closeCropperModal();

    }, "image/png");

}


// ======================================================
// SUBMIT PRODUCT
// ======================================================

let isProductSubmitting = false;

function submitForm() {
  if (isProductSubmitting) return;

  let valid = true;


  // ------------------------------------------
  // 1. Clear previous errors
  // ------------------------------------------

  clearErrors();


  const imageError =
    document.getElementById(
      "imageError"
    );


  if (imageError) {
    imageError.textContent = "";
    imageError.style.display = "block";
  }


  const sizeError =
    document.getElementById(
      "sizeError"
    );


  if (sizeError) {
    sizeError.textContent = "";
    delete sizeError.dataset.duplicateError;
  }


  // ------------------------------------------
  // 2. Get form
  // ------------------------------------------

  const addForm =
    document.getElementById(
      "addProductForm"
    );


  const editForm =
    document.getElementById(
      "editProductForm"
    );


  /*
   * IMPORTANT:
   *
   * Your edit EJS uses:
   *
   * id="editProductForm"
   *
   * Your add product page uses:
   *
   * id="addProductForm"
   *
   * So we detect which page we are on.
   */

  const form =
    editForm || addForm;


  if (!form) {

    console.error(
      "Product form not found. Expected #addProductForm or #editProductForm."
    );

    return;
  }


  // ------------------------------------------
  // 3. Get normal product fields
  // ------------------------------------------

  const productName =
    document.getElementById(
      "productName"
    );


  const categoryId =
    document.getElementById(
      "categoryId"
    );


  const regularPrice =
    document.getElementById(
      "regularPrice"
    );


  const brandId =
    document.getElementById(
      "brandId"
    );


  const color =
    document.getElementById(
      "color"
    );


  const salePrice =
    document.getElementById(
      "salePrice"
    );

  const taxRate =
    document.getElementById(
      "taxRate"
    );


  const name =
    productName
      ? productName.value.trim()
      : "";


  const category =
    categoryId
      ? categoryId.value
      : "";


  const price =
    regularPrice
      ? regularPrice.value
      : "";


  const brand =
    brandId
      ? brandId.value
      : "";


  const colorValue =
    color
      ? color.value.trim()
      : "";


  const salePriceValue =
    salePrice
      ? salePrice.value
      : "";

  const taxRateValue =
    taxRate
      ? taxRate.value.trim()
      : "";


  // ------------------------------------------
  // 4. Product field validation
  // ------------------------------------------

  if (!name) {

    showError(
      "productName",
      "Product name is required."
    );

    valid = false;
  }


  if (!category) {

    showError(
      "categoryId",
      "Please select a category."
    );

    valid = false;
  }


  if (!brand) {

    showError(
      "brandId",
      "Please select a brand."
    );

    valid = false;
  }


  if (taxRate) {
    const taxNum = Number(taxRateValue);
    if (taxRateValue === "" || isNaN(taxNum) || taxNum < 0 || taxNum > 100) {
      showError(
        "taxRate",
        "Tax percentage must be between 0 and 100."
      );
      valid = false;
    }
  }


  if (!price) {

    showError(
      "regularPrice",
      "Regular price is required."
    );

    valid = false;

  } else if (Number(price) <= 0) {

    showError(
      "regularPrice",
      "Price must be greater than zero."
    );

    valid = false;
  }


  if (!colorValue) {

    showError(
      "color",
      "Color is required."
    );

    valid = false;
  }


  if (!salePriceValue) {

    showError(
      "salePrice",
      "Sale price is required."
    );

    valid = false;

  } else if (
    Number(salePriceValue) >
    Number(price)
  ) {

    showError(
      "salePrice",
      "Sale price cannot be greater than regular price."
    );

    valid = false;
  }


  // ------------------------------------------
  // 5. Size & Quantity validation
  // ------------------------------------------

  const sizeInputs =
    document.querySelectorAll(
      'input[name="size"]'
    );


  const qtyInputs =
    document.querySelectorAll(
      'input[name="quantity"]'
    );


  let sizesFilled = true;


  for (
    let i = 0;
    i < sizeInputs.length;
    i++
  ) {

    const sizeVal =
      Number(
        sizeInputs[i].value
      );


    const qtyVal =
      Number(
        qtyInputs[i].value
      );


    if (
      !sizeInputs[i].value ||
      !qtyInputs[i].value ||
      sizeVal < 30 ||
      sizeVal > 50 ||
      qtyVal < 0
    ) {

      sizesFilled = false;


      sizeInputs[i]
        .style
        .borderColor =
        "#ff4444";


      qtyInputs[i]
        .style
        .borderColor =
        "#ff4444";

    } else {

      sizeInputs[i]
        .style
        .borderColor =
        "";


      qtyInputs[i]
        .style
        .borderColor =
        "";
    }

  }


  const duplicateSizes = validateDuplicateSizes();

  if (!sizesFilled || duplicateSizes.length > 0) {

    if (sizeError) {
      if (!sizesFilled && duplicateSizes.length > 0) {
        sizeError.textContent =
          `Enter valid EU sizes (30-50), stock cannot be negative, and duplicate sizes (${duplicateSizes.join(", ")}) are not allowed.`;
        sizeError.dataset.duplicateError = "true";
      } else if (!sizesFilled) {
        sizeError.textContent =
          "Enter valid EU sizes (30-50) and stock cannot be negative.";
        delete sizeError.dataset.duplicateError;
      } else {
        sizeError.textContent =
          `Duplicate size(s) are not allowed (${duplicateSizes.join(", ")}). Each size can only be added once.`;
        sizeError.dataset.duplicateError = "true";
      }
    }

    valid = false;
  }


  // ------------------------------------------
  // 6. IMAGE VALIDATION
  // ------------------------------------------

  /*
   * ADD PRODUCT:
   *
   * Requires 3 NEW cropped images.
   *
   *
   * EDIT PRODUCT:
   *
   * Existing images + new cropped images
   * must total at least 3.
   */


  if (editForm) {

    const existingImagesInput =
      document.getElementById(
        "existingImages"
      );


    let existingImageCount = 0;


    if (
      existingImagesInput &&
      existingImagesInput.value
    ) {

      existingImageCount =
        existingImagesInput.value
          .split(",")
          .filter(
            url => url.trim() !== ""
          )
          .length;
    }


    const totalImages =
      existingImageCount +
      croppedFiles.size;


    if (totalImages < 3) {

      if (imageError) {

        imageError.textContent =
          "Product must have at least 3 images.";

        imageError.style.display =
          "block";
      }

      valid = false;
    }

  } else {

    /*
     * Add Product
     */

    if (croppedFiles.size < 3) {

      if (imageError) {

        imageError.textContent =
          "Please upload and crop at least 3 images.";

        imageError.style.display =
          "block";
      }

      valid = false;
    }

  }


  // ------------------------------------------
  // 7. Stop if validation failed
  // ------------------------------------------

  if (!valid) {
    isProductSubmitting = false;
    console.warn("Product form validation failed.");
    const firstError = form.querySelector(".field-error:not(:empty)");
    if (firstError) {
      firstError.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return;
  }


  // ------------------------------------------
  // 8. Put cropped images into finalImages
  // ------------------------------------------

  const finalImages =
    document.getElementById(
      "finalImages"
    );


  if (finalImages) {

    const dataTransfer =
      new DataTransfer();


    croppedFiles.forEach(
      (file) => {

        dataTransfer.items.add(
          file
        );

      }
    );


    finalImages.files =
      dataTransfer.files;


    console.log(
      "Cropped files added:",
      finalImages.files
    );

  }


  // ------------------------------------------
  // 9. Debug before submit
  // ------------------------------------------

  console.log(
    "Submitting product form:"
  );

  console.log(
    "Form ID:",
    form.id
  );


  console.log(
    "Form action:",
    form.action
  );


  console.log(
    "Cropped files:",
    croppedFiles
  );


  console.log(
    "Existing images:",
    document.getElementById(
      "existingImages"
    )?.value
  );


  // ------------------------------------------
  // 10. Submit
  // ------------------------------------------

  isProductSubmitting = true;

  const submitBtn =
    form.querySelector('.form-actions button.btn-primary') ||
    form.querySelector('button[type="button"], button[type="submit"]');

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerText = "Saving...";
  }

  if (typeof Loader !== "undefined" && Loader.start) {
    Loader.start();
  }

  form.submit();

}


// ======================================================
// SUBMIT BRAND
// ======================================================

let isBrandSubmitting = false;

function submitBrandForm() {

  if (isBrandSubmitting) return;

  let valid = true;

  // 1. Clear previous errors
  clearErrors();

  const imageError = document.getElementById("brandImageError");
  if (imageError) {
    imageError.textContent = "";
  }

  // 2. Identify form
  const addForm = document.getElementById("addBrandForm");
  const editForm = document.getElementById("editBrandForm");
  const form = editForm || addForm;

  if (!form) {
    console.error("Brand form not found. Expected #addBrandForm or #editBrandForm.");
    return;
  }

  // 3. Field values
  const nameInput = document.getElementById("brandName");
  const descInput = document.getElementById("brandDescription");
  const fileInput = document.getElementById("brandLogo");

  const name = nameInput ? nameInput.value.trim() : "";
  const desc = descInput ? descInput.value.trim() : "";

  // 4. Validate Brand Name
  if (!name) {
    showError("brandName", "Brand name is required.");
    valid = false;
  } else if (!/^[A-Za-z0-9\s\-&']{2,50}$/.test(name)) {
    showError("brandName", "Brand name must be 2-50 characters and contain only valid characters.");
    valid = false;
  }

  // 5. Validate Description (optional, max 200)
  if (desc && desc.length > 200) {
    showError("brandDescription", "Description cannot exceed 200 characters.");
    valid = false;
  }

  // 6. Validate Image
  const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  const maxFileSize = 2 * 1024 * 1024; // 2MB

  if (!editForm) {
    // Add Brand: image is required
    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
      if (imageError) {
        imageError.textContent = "Brand logo is required.";
      }
      valid = false;
    }
  }

  if (fileInput && fileInput.files && fileInput.files.length > 0) {
    const file = fileInput.files[0];
    if (!allowedTypes.includes(file.type)) {
      if (imageError) {
        imageError.textContent = "Only JPG, PNG and WEBP images are allowed.";
      }
      valid = false;
    } else if (file.size > maxFileSize) {
      if (imageError) {
        imageError.textContent = "Image size cannot exceed 2MB.";
      }
      valid = false;
    }
  }

  // 7. Stop on error
  if (!valid) {
    console.log("Brand form validation failed.");
    return;
  }

  // 8. Prevent duplicate submissions
  isBrandSubmitting = true;

  const brandBtn =
    document.getElementById("brandSubmitBtn") ||
    form.querySelector('button[type="button"], button[type="submit"]');

  if (brandBtn) {
    brandBtn.disabled = true;
    brandBtn.innerText = "Submitting...";
  }

  if (typeof Loader !== "undefined" && Loader.start) {
    Loader.start();
  }

  form.submit();
}


// ======================================================
// SINGLE IMAGE CROPPER (CATEGORY & BRAND)
// ======================================================

let singleCropper = null;
let singleCropperConfig = null;

function openSingleImageCropper(input, config) {
  const err = document.getElementById(config.errorId);
  if (err) err.textContent = "";

  const file = input.files && input.files[0];
  if (!file) return;

  const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    if (err) {
      err.textContent = "Only JPG, PNG and WEBP images are allowed.";
    }
    input.value = "";
    return;
  }

  singleCropperConfig = config;

  const reader = new FileReader();
  reader.onload = function (e) {
    const cropperImage = document.getElementById("cropperImage");
    const cropperModal = document.getElementById("cropperModal");

    if (!cropperImage || !cropperModal) return;

    cropperImage.src = e.target.result;
    cropperModal.style.display = "flex";

    if (singleCropper) {
      singleCropper.destroy();
    }

    singleCropper = new Cropper(cropperImage, {
      aspectRatio: 1,
      viewMode: 2,
      background: false
    });
  };

  reader.readAsDataURL(file);
  input.value = "";
}

function closeSingleImageCropperModal() {
  const modal = document.getElementById("cropperModal");
  if (modal) {
    modal.style.display = "none";
  }

  if (singleCropper) {
    singleCropper.destroy();
    singleCropper = null;
  }
}

function setCroppedSingleImageFile(blob, ext, mimeType) {
  if (!singleCropperConfig) return;

  const fileInput = document.getElementById(singleCropperConfig.fileInputId);
  if (!fileInput) return;

  const fileName = `${singleCropperConfig.filePrefix}-${Date.now()}.${ext}`;
  const file = new File([blob], fileName, { type: mimeType });

  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(file);
  fileInput.files = dataTransfer.files;

  const preview = document.getElementById("imagePreview");
  const icon = document.getElementById("uploadIcon");
  const err = document.getElementById(singleCropperConfig.errorId);

  if (preview) {
    preview.src = URL.createObjectURL(blob);
    preview.style.display = "block";
  }
  if (icon) {
    icon.style.display = "none";
  }
  if (err) {
    err.textContent = "";
  }

  closeSingleImageCropperModal();
}

function confirmSingleImageCrop() {
  if (!singleCropper) return;

  const canvas = singleCropper.getCroppedCanvas({
    width: 600,
    height: 600
  });

  if (!canvas) return;

  const maxFileSize = 2 * 1024 * 1024; // 2MB

  canvas.toBlob((blob) => {
    if (!blob) {
      console.error("Could not create cropped image.");
      return;
    }

    if (blob.size <= maxFileSize) {
      setCroppedSingleImageFile(blob, "png", "image/png");
      return;
    }

    canvas.toBlob((jpegBlob) => {
      if (!jpegBlob) {
        console.error("Could not compress cropped image.");
        return;
      }
      setCroppedSingleImageFile(jpegBlob, "jpg", "image/jpeg");
    }, "image/jpeg", 0.9);
  }, "image/png");
}

function openCategoryCropper(input) {
  openSingleImageCropper(input, {
    fileInputId: "categoryImage",
    errorId: "categoryImageError",
    filePrefix: "cropped-category"
  });
}

function closeCategoryCropperModal() {
  closeSingleImageCropperModal();
}

function confirmCategoryCrop() {
  confirmSingleImageCrop();
}

function openBrandCropper(input) {
  openSingleImageCropper(input, {
    fileInputId: "brandLogo",
    errorId: "brandImageError",
    filePrefix: "cropped-brand"
  });
}

function closeBrandCropperModal() {
  closeSingleImageCropperModal();
}

function confirmBrandCrop() {
  confirmSingleImageCrop();
}


// ======================================================
// SUBMIT CATEGORY
// ======================================================

let isCategorySubmitting = false;

function submitCategoryForm() {

  if (isCategorySubmitting) return;

  let valid = true;

  // 1. Clear previous errors
  clearErrors();

  const imageError = document.getElementById("categoryImageError");
  if (imageError) {
    imageError.textContent = "";
  }

  // 2. Identify form
  const addForm = document.getElementById("addCategoryForm") || document.getElementById("categoryForm");
  const editForm = document.getElementById("editCategoryForm");
  const form = editForm || addForm;

  if (!form) {
    console.error("Category form not found. Expected #addCategoryForm or #editCategoryForm.");
    return;
  }

  // 3. Field values
  const nameInput = document.getElementById("categoryName");
  const descInput = document.getElementById("categoryDescription");
  const fileInput = document.getElementById("categoryImage");

  const name = nameInput ? nameInput.value.trim() : "";
  const desc = descInput ? descInput.value.trim() : "";

  // 4. Validate Category Name
  if (!name) {
    showError("categoryName", "Category name is required.");
    valid = false;
  } else if (!/^[A-Za-z\s]{3,50}$/.test(name)) {
    showError("categoryName", "Category name must be 3-50 characters and contain only letters and space.");
    valid = false;
  }

  // 5. Validate Description (optional, max 200)
  if (desc && desc.length > 200) {
    showError("categoryDescription", "Description cannot exceed 200 characters.");
    valid = false;
  }

  // 6. Validate Image
  const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  const maxFileSize = 2 * 1024 * 1024; // 2MB

  if (!editForm) {
    // Add Category: image is required
    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
      if (imageError) {
        imageError.textContent = "Category image is required.";
      }
      valid = false;
    }
  }

  if (fileInput && fileInput.files && fileInput.files.length > 0) {
    const file = fileInput.files[0];
    if (!allowedTypes.includes(file.type)) {
      if (imageError) {
        imageError.textContent = "Only JPG, PNG and WEBP images are allowed.";
      }
      valid = false;
    } else if (file.size > maxFileSize) {
      if (imageError) {
        imageError.textContent = "Image size cannot exceed 2MB.";
      }
      valid = false;
    }
  }

  // 7. Stop on error
  if (!valid) {
    console.log("Category form validation failed.");
    return;
  }

  // 8. Prevent duplicate submissions
  isCategorySubmitting = true;

  const catBtn =
    document.getElementById("categorySubmitBtn") ||
    form.querySelector('button[type="button"], button[type="submit"]');

  if (catBtn) {
    catBtn.disabled = true;
    catBtn.innerText = "Submitting...";
  }

  if (typeof Loader !== "undefined" && Loader.start) {
    Loader.start();
  }

  form.submit();
}